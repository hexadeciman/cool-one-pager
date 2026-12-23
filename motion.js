import {register} from './contacts'
// Allocate less virtual length to bends so the inside edges of letters have room.
function perimeter(w,h,size,scale){
 const inset=size*(.01+.083*scale),r=size*.22,x=inset+r,y=inset+r
 const a=w-2*x,b=h-2*y,arc=(r-size*.048*scale)*Math.PI/2
 const half=a+b+2*arc,length=2*half
 function point(distance){
  // Extend both ends straight past the bottom midpoint for clipping.
  if(distance<0||distance>length){
   const excess=distance<0?distance:distance-length
   return [w/2-excess,h-inset,Math.PI]
  }
  let d=(distance+half+a/2)%length
  const reverse=d>=half
  if(reverse)d-=half
  let X,Y,t
  if(d<a){X=x+d;Y=inset;t=0}
  else if(d<a+arc){t=(d-a)/arc*Math.PI/2;X=w-x+r*Math.sin(t);Y=y-r*Math.cos(t)}
  else if(d<a+arc+b){X=w-inset;Y=y+d-a-arc;t=Math.PI/2}
  else{t=(d-a-b-arc)/arc*Math.PI/2+Math.PI/2;X=w-x+r*Math.sin(t);Y=h-y-r*Math.cos(t)}
  return reverse?[w-X,h-Y,t+Math.PI]:[X,Y,t]
 }
 return {length,point}
}

// Trace the half-opacity contour once per glyph. Interpolating crossings
// keeps subpixel edge positions, including counters and disconnected dots.
function traceGlyph(group,c){
 const mask=document.createElement('canvas')
 const n=300
 mask.width=mask.height=n
 const ink=mask.getContext('2d',{willReadFrequently:true})
 ink.setTransform(2,0,0,2,n/2,n/2)
 ink.font=group.weight+' 100px '+group.font
 ink.textAlign='center'
 ink.lineJoin='round'
 if(group.weight>400){
  ink.lineWidth=1.2*(group.weight-400)/500
  ink.strokeText(c,0,group.cap/2)
 }
 ink.fillText(c,0,group.cap/2)
 const pixels=ink.getImageData(0,0,n,n).data
 const alpha=i=>pixels[4*i+3]-127.5
 // Even IDs are horizontal edges, odd IDs vertical.
 const links=new Map()
 function join(a,b){
  if(!links.has(a))links.set(a,[])
  if(!links.has(b))links.set(b,[])
  links.get(a).push(b)
  links.get(b).push(a)
 }
 for(let y=0;y<n-1;y++){
  for(let i=y*n;i<(y+1)*n-1;i++){
   const a=alpha(i)>0,b=alpha(i+1)>0,d=alpha(i+n)>0,e=alpha(i+n+1)>0
   if(a===b&&a===d&&a===e)continue
   const top=i*2,left=top+1,right=top+3,bottom=top+2*n
   if(a!==b){
    if(a!==d){
     join(top,left)
     if(d!==e)join(bottom,right)
    }else join(top,b!==e?right:bottom)
   }else join(a!==d?left:right,d!==e?bottom:right)
  }
 }
 const contours=[]
 for(const start of links.keys()){
  const points=[]
  let id=start
  do{
   const i=id>>1,vertical=id&1
   const v=alpha(i),t=v/(v-alpha(i+(vertical?n:1)))
   points.push((i%n+.5+(vertical?0:t)-n/2)/2,
    (Math.floor(i/n)+.5+(vertical?t:0)-n/2)/2)
   const [first,second]=links.get(id)
   links.delete(id)
   id=links.has(first)?first:second
  }while(links.has(id))
  contours.push(points)
 }
 return contours
}

export function animate(canvas,settings,brush){
 const ctx=canvas.getContext('2d')
 let scale,px=Infinity,py=Infinity,last=0,travel=0,pace=1,w,h,offset,size,path,dpr,layer,old,start
 function layout({text,font,max,spacing,weight}){
  ctx.font=weight+' 100px '+font
  const cap=ctx.measureText('H').actualBoundingBoxAscent
  let total=0
  const letters=Array.from(text,c=>{
   const width=c===' '?26:c==='•'?55:ctx.measureText(c).width
   const pos=total+width/2
   total+=Math.max(1,width+(c===' '?0:spacing))
   return {c,width,pos}
  })
  return {text,font,spacing,weight,cap,letters,total,springs:new Map(),visible:[],expanded:[],outlines:new Map()}
 }
 // Keep one atlas per live phrase at its actual display resolution.
 function prepareAtlas(group,unit){
  const density=Math.ceil(unit*dpr*150)/100
  if(group.density===density&&group.color===ctx.fillStyle)return
  group.density=density
  group.color=ctx.fillStyle
  const cells=new Map()
  const side=Math.ceil(150*density)+4
  const atlas=group.atlas??=document.createElement('canvas')
  atlas.width=side*6
  atlas.height=side*Math.ceil(new Set(group.text).size/6)
  const ink=atlas.getContext('2d')
  ink.font=group.weight+' 100px '+group.font
  ink.textAlign='center'
  ink.fillStyle=ink.strokeStyle=group.color
  ink.lineJoin='round'
  ink.lineWidth=1.2*(group.weight-400)/500
  for(const glyph of group.letters){
   const c=glyph.c
   if(!cells.has(c)){
    const x=cells.size%6*side,y=Math.floor(cells.size/6)*side
    cells.set(c,{x,y})
    ink.setTransform(density,0,0,density,x+side/2,y+side/2)
    if(group.weight>400)ink.strokeText(c,0,group.cap/2)
    ink.fillText(c,0,group.cap/2)
   }
   glyph.cell=cells.get(c)
  }
  group.side=side
 }
 let bend,joinX,joinY,elapsed
 // Exact damped spring response for initial displacement and velocity.
 function response(time,frequency,decay){
  const envelope=Math.exp(-decay*time)
  const velocity=envelope*Math.sin(frequency*time)/frequency
  return [envelope*Math.cos(frequency*time)+decay*velocity,velocity]
 }
 // Bend the stationary track so successive letters travel through the pull.
 function pulledPath(g,time){
  const radius=Math.max(brush.radius,size*.095*scale)
  const ox=g.startX-offset,oy=g.startY-offset
  // Lock to the nearest side at press time. The original track tangent
  // turns through each corner, fading the pull before the next straight.
  const horizontal=Math.min(oy,h-oy)<=Math.min(ox,w-ox)
  const side=horizontal?(oy<=h/2?0:2):(ox<=w/2?3:1)
  const angle=side*Math.PI/2
  const dx=g.x-g.startX,dy=g.y-g.startY
  const pull=1/Math.hypot(1,Math.hypot(dx,dy)/(2*radius))
  const gain=.65/Math.hypot(1,Math.hypot(g.vx,g.vy)/(radius*9))
  const [spring,kick]=response(time,20,9.6)
  const ax=pull*(dx*spring+g.vx*gain*kick)
  const ay=pull*(dy*spring+g.vy*gain*kick)
  const distance=Math.hypot(ax,ay)
  if(distance<.05)return null
  // Spread the leading side of the bend to prevent the path folding over.
  const reach=radius+distance*1.85
  function position(d){
   const [x,y,t]=path.point(d)
   const alignment=Math.cos(t-angle)
   if(alignment<1e-8)return [x,y]
   const u=x-ox,v=y-oy
   const ahead=Math.max(0,(u*ax+v*ay)/distance)
   const cross=(u*ay-v*ax)/distance
   const behind=Math.min(0,(u*ax+v*ay)/distance)
   const weight=(alignment*Math.max(0,1-(cross*cross+behind*behind)/(radius*radius)-(ahead/reach)**2))**2
   return [x+ax*weight,y+ay*weight]
  }
  return d=>{
   const [x,y,t]=path.point(d)
   const [X,Y]=position(d)
   if(X===x&&Y===y)return [x,y,t]
   const step=Math.max(1,size*.012*scale)
   const [lx,ly]=position(d-step),[rx,ry]=position(d+step)
   return [X,Y,Math.atan2(ry-ly,rx-lx)]
  }
 }
 let contacts=new Map()
 function draw(group,alpha,dt,bodies,paint){
  const next=new Map()
  const dragging=brush.pinch?.moved
  const focusX=dragging?brush.pinch.startX:brush.x
  const focusY=dragging?brush.pinch.startY:brush.y
  const {letters,total,cap,font,weight}=group
  const {length,point}=path
  const radius=brush.radius
  const unit=size*.095*scale/cap
  prepareAtlas(group,unit)
  const side=group.side,span=side/group.density
  const damping=Math.exp(-36*dt)
  const period=total*unit
  const margin=unit*150
  // Anchor the moving sentence at top center. Repeat shorter phrases and
  // allow longer ones to travel behind the seam before coming back into view.
  const origin=length/2+travel
  const first=Math.floor((-margin-origin)/period)
  const lastCopy=Math.floor((length+margin-origin)/period)
  const {visible,expanded}=group
  expanded.length=0
  let count=0
  const springs=new Map()
  let peak=0
  ctx.globalAlpha=alpha
  for(let copy=first;copy<=lastCopy;copy++){
   for(let index=0;index<letters.length;index++){
    const glyph=letters[index]
    const d=origin+copy*period+glyph.pos*unit
    if(d< -margin||d>length+margin||glyph.c===' ')continue
    const key=copy*letters.length+index
    const l=visible[count]??={}
    count++
    l.c=glyph.c
    l.width=glyph.width
    l.cell=glyph.cell
    l.key=key
    l.d=d
    l.value=0
    const spring=group.springs.get(key)
    if(!spring&&(px< -radius||px>w+radius||py< -radius||py>h+radius||
      Math.min(px,w-px,py,h-py)>size*(.24+.063*scale)+radius))continue
    const [x,y]=point(d)
    const dx=x-px,dy=y-py
    const target=Math.max(0,1-(dx*dx+dy*dy)/(radius*radius))**2
    peak=Math.max(peak,target)
    if(!spring&&!target)continue
    const state=spring??{value:0,v:0}
    state.v=(state.v+(target-state.value)*1800*dt)*damping
    l.value=state.value=Math.max(0,state.value+state.v*dt)
    if(l.value>.001)expanded.push(l)
    if(target||l.value>.0001||Math.abs(state.v)>.001)springs.set(key,state)
   }
  }
  visible.length=count
  group.springs=springs
  ctx.font=weight+' 100px '+font
  // The spacing force is linear on each side of a letter. Track total
  // weight and weighted distance in the window so each neighbor enters
  // and leaves once, even with the widest brush.
  const range=radius*1.42
  let start=0,end=0,middle=0,sum=0,moment=0,signed=0
  for(const l of visible){
   while(end<expanded.length&&expanded[end].d<=l.d+range){
    const e=expanded[end++]
    const weight=e.width*e.value
    sum+=weight
    moment+=weight*e.d
    signed-=weight
   }
   while(middle<end&&expanded[middle].d<l.d){
    const e=expanded[middle++]
    signed+=2*e.width*e.value
   }
   while(start<middle&&expanded[start].d<l.d-range){
    const e=expanded[start++]
    const weight=e.width*e.value
    sum-=weight
    moment-=weight*e.d
    signed-=weight
   }
   const self=l.value>.001?l.width*l.value:0
   const [baseX,baseY,baseAngle]=point(l.d)
   const dist=Math.hypot(baseX+offset-focusX,baseY+offset-focusY)
   const d=l.d+(signed+self+(moment-l.d*sum)/range)*unit*.36
   const [x,y,t]=bend?bend(d):d===l.d?[baseX,baseY,baseAngle]:point(d)
   const growth=1+.52*l.value
   const factor=unit*growth*(.87+.13*alpha)
   l.x=x;l.y=y;l.angle=t;l.factor=factor;l.distance=d
   l.body=null
   if(!bodies||(dragging&&x===baseX&&y===baseY))continue
   const height=cap*factor
   const X=x+offset,Y=y+offset
   const fade=dragging&&brush.pinch.released!=null?Math.exp(-elapsed*7):1
   const influence=fade*Math.min(1,Math.max(0,(radius+height*1.55-dist)/(height*1.55)))
   if(!influence||d<0||d>length)continue
   const rx=l.c==='•'?height*.24:l.width*factor*(.48+.07*l.value)
   const ry=height*(l.c==='•'?.24:.52)
   const cs=Math.abs(Math.cos(t)),sn=Math.abs(Math.sin(t))
   const padX=rx*cs+ry*sn+2,padY=ry*cs+rx*sn+2
   const body={x:X,y:Y,angle:t,distance:l.d,ring:offset,rx,ry,
    baseX:baseX+offset,baseY:baseY+offset,baseAngle,
    baseRx:l.c==='•'?cap*unit*.24:l.width*unit*.48,baseRy:cap*unit*(l.c==='•'?.24:.52),
    bound:Math.max(rx,ry)*1.55,
    left:Math.min(0,padX-X),right:Math.max(0,w+2*offset-X-padX),
    top:Math.min(0,padY-Y),bottom:Math.max(0,h+2*offset-Y-padY),
    influence,mobility:1/(1+3*Math.max(l.value,1-dist/radius)),dx:0,dy:0,sx:0,sy:0}
   l.body=body
   bodies.push(body)
  }
  function render(){
   // Critically damped response preserves velocity across changing contacts.
   const rate=42,decay=Math.exp(-rate*dt)
   for(const l of visible){
    let {x,y,angle:t,factor,distance:d,body}=l
    const state=contacts.get(l.key)
    let sx=0,sy=0
    if(bodies&&(state||body)){
     const c=state??{along:0,normal:0,va:0,vn:0,sx:0,sy:0}
     const cos=Math.cos(t),sin=Math.sin(t)
     const da=c.along-(body?body.dx*cos+body.dy*sin:0)
     const dn=c.normal-(body?body.dy*cos-body.dx*sin:0)
     const a=(c.va+rate*da)*dt,n=(c.vn+rate*dn)*dt
     c.along+=(da+a)*decay-da
     c.normal+=(dn+n)*decay-dn
     c.va=(c.va-rate*a)*decay
     c.vn=(c.vn-rate*n)*decay
     sx=c.sx+=((body?.sx??0)-c.sx)*(1-decay)
     sy=c.sy+=((body?.sy??0)-c.sy)*(1-decay)
     if(Math.abs(c.along)+Math.abs(c.normal)+dt*(Math.abs(c.va)+Math.abs(c.vn))+sx+sy>.01){
      next.set(l.key,c)
      // Follow the tangent around bends instead of drifting off the track.
      if(Math.abs(c.along)>.01){
       const shifted=(bend??point)(d+c.along)
       x=shifted[0];y=shifted[1];t=shifted[2]
      }
      x-=Math.sin(t)*c.normal
      y+=Math.cos(t)*c.normal
     }
    }
    const atStart=d<margin,atEnd=d>length-margin
    if(atStart||atEnd){
     ctx.save()
     ctx.setTransform(dpr,0,0,dpr,0,0)
     ctx.beginPath()
     ctx.rect(atStart?0:joinX,0,atStart?joinX:canvas.clientWidth-joinX,canvas.clientHeight)
     ctx.clip()
    }
    const a=Math.cos(t)*factor*dpr,b=Math.sin(t)*factor*dpr
    ctx.setTransform(a*(1-sx),b*(1-sx),-b*(1-sy),a*(1-sy),(x+offset)*dpr,(y+offset)*dpr)
    if(l.c==='•'){
     ctx.beginPath();ctx.arc(0,0,cap*.23,0,Math.PI*2);ctx.fill()
    }else if(l.value<.06||!Number.isFinite(px)||Math.hypot(px-x,py-y)>cap*factor*2.6){
     ctx.drawImage(group.atlas,l.cell.x,l.cell.y,side,side,-span/2,-span/2,span,span)
    }else{
     // Project the brush onto the rotated letter's own vertical axis.
     // Apply the same continuous deformation to the outer edge and holes.
     const localY=((py-y)*Math.cos(t)-(px-x)*Math.sin(t))/factor
     const localX=((px-x)*Math.cos(t)+(py-y)*Math.sin(t))/factor
     const strength=(l.value-.06)*Math.exp(-.5*(localX/cap)**2)
     const tilt=Math.tanh(localY*2/cap)*strength
     // Keep the atlas fast path for subpixel warps.
     const displacement=strength*cap*factor*dpr
     if(displacement<1){
      ctx.drawImage(group.atlas,l.cell.x,l.cell.y,side,side,-span/2,-span/2,span,span)
      if(atStart||atEnd)ctx.restore()
      continue
     }
     if(!group.outlines.has(l.c))group.outlines.set(l.c,traceGlyph(group,l.c))
     const contours=group.outlines.get(l.c)
     ctx.beginPath()
     for(const points of contours){
      for(let i=0;i<points.length;i+=2){
       const y=points[i+1]
       const near=Math.exp(-2*((y-localY)/cap)**2)
       const stretch=1+.32*strength*near+.15*tilt*Math.tanh(y*3/cap)
       const x=points[i]*stretch+.14*strength*near*localX
       if(i===0)ctx.moveTo(x,y)
       else ctx.lineTo(x,y)
      }
      ctx.closePath()
     }
     ctx.fill('evenodd')
    }
    if(atStart||atEnd)ctx.restore()
   }
   if(bodies)contacts=next
  }
  if(paint)paint.push(render)
  else render()
  return peak
 }
 // Warp only the join. Reuse a small backing canvas and sample each
 // device-pixel column once so the fold stays crisp at high pixel densities.
 const patch=document.createElement('canvas')
 const buffer=patch.getContext('2d')
 function foldJoin(mode){
  const cap=size*.095*scale*dpr
  const mid=Math.round(joinX*dpr)
  const radius=Math.round(Math.min(cap*(mode==='Paper fold'?1.12:1.65),size*dpr*.165))
  const axis=(size*.01+.083*size*.095*scale/.126)*dpr
  const depth=Math.ceil(axis+cap*.94)
  if(radius<2||!depth)return
  if(patch.width!==2*radius||patch.height!==depth){
   patch.width=2*radius
   patch.height=depth
  }
  const top=Math.round(joinY*dpr+axis)-depth
  buffer.globalCompositeOperation='copy'
  buffer.drawImage(canvas,mid-radius,top,2*radius,depth,0,0,2*radius,depth)
  ctx.save()
  ctx.resetTransform()
  ctx.clearRect(mid-radius,top,2*radius,depth)
  const center=top+depth-axis
  ctx.beginPath()
  ctx.rect(mid-radius,top,2*radius,depth)
  ctx.clip()
  ctx.globalAlpha=1
  // Tie the animation to distance travelled so zero speed freezes the effect.
  const phase=travel*dpr/cap
  if(mode==='Zipper'){
   const step=Math.max(2,Math.round(cap/7))
   for(let y=0;y<depth;y+=step){
    const band=Math.min(step,depth-y)
    const shift=Math.round(radius*.38*Math.sin(phase*3+y/step*Math.PI))
    const gap=Math.round(radius*.055)
    const left=radius+shift-gap,right=radius-shift-gap
    ctx.drawImage(patch,0,y,radius,band,mid-radius,top+y,left,band)
    ctx.drawImage(patch,radius,y,radius,band,mid+radius-right,top+y,right,band)
   }
  }else if(mode==='Pixel scatter'){
   // Fixed tile seeds avoid flicker as the type passes through the field.
   const step=Math.max(3,Math.round(cap/7))
   for(let x=0;x<radius;x+=step){
    const width=Math.min(radius-x,step),falloff=(1-x/radius)**2
    for(let y=0;y<depth;y+=step){
     const height=Math.min(step,depth-y)
     const seed=x*12.37+y*4.19
     const drift=falloff*cap*.36*Math.sin(seed+phase*2)
     const shrink=1-falloff*(.85+.15*Math.cos(seed+phase))
     for(let sign=-1;sign<=1;sign+=2){
      const sx=sign<0?radius-x-width:radius+x
      ctx.drawImage(patch,sx,y,width,height,mid-radius+sx+sign*drift,
       top+y+falloff*cap*.4*Math.cos(seed-phase),width*shrink,height*shrink)
     }
    }
   }
  }else if(mode!=='Paper fold'){
   for(let x=0;x<radius;x++){
    const u=(x+.5)/radius,k=1-u
    let source=x,scale=1,shift=0
    if(mode==='Ribbon twist'){
     // Rotate the cross-section through edge-on and onto its reverse.
     const angle=Math.PI*1.5*k*k
     scale=Math.cos(angle)
     shift=.28*cap*Math.sin(angle)*k
    }else if(mode==='Undertow'){
     scale=1-k**3
     shift=cap*.47*k*Math.sin(7*u+phase*2)
     source=radius*(1-k**1.6)
    }else{
     // Cylindrical lenses refract neighboring columns in opposite directions.
     const v=(u*6)%1
     source=x+radius/6*(.5-.5*Math.cos(v*Math.PI)-v)
     scale=(1-.25*k*Math.cos(v*Math.PI*2))*(1-k**6)
     ctx.globalAlpha=1-.32*k*v*v
    }
    if(Math.abs(scale)<.005)continue
    source=Math.max(0,Math.min(radius-1,source))
    ctx.setTransform(1,0,0,scale,mid+x,center+shift)
    ctx.drawImage(patch,radius+source,0,1,depth,0,top-center,1,depth)
    ctx.setTransform(1,0,0,scale,mid-x-1,center-shift)
    ctx.drawImage(patch,radius-source-1,0,1,depth,0,top-center,1,depth)
   }
  }else
  for(let x=0;x<radius;x++){
   const u=x/radius
   const bend=(1-u)**3
   const squeeze=1-.95*bend
   const offset=cap*.25*bend
   // Inverse mapping speeds the type into the crease, easing back to 1:1.
   const from=radius*(u+.66*u*(1-u)**2)
   const du=1+.66*(1-u)*(1-3*u)
   const y=center-(center-top)*squeeze
   ctx.globalAlpha=1-bend**3
   ctx.drawImage(patch,radius+from,0,du,depth,mid+x,y+offset,1,depth*squeeze)
   ctx.drawImage(patch,radius-from-du,0,du,depth,mid-x-1,y-offset,1,depth*squeeze)
  }
  ctx.restore()
 }
 function tick(now,bodies,paint){
  const dt=Math.min(.033,(now-last)/1000)
  last=now
  const s=settings.current
  if(!s)return
  // Keep every ring sharp even when dragging costs a few frames.
  const ratio=Math.min(devicePixelRatio,2)
  // Inset only the track. All rings can paint up to the viewport edges.
  const width=canvas.clientWidth,height=canvas.clientHeight
  const gap=Math.min(width,height)*s.inset
  if(canvas.width!==Math.round(width*ratio))canvas.width=Math.round(width*ratio)
  if(canvas.height!==Math.round(height*ratio))canvas.height=Math.round(height*ratio)
  dpr=ratio
  if(offset!==gap||w!==width-2*gap||h!==height-2*gap){
   offset=gap
   w=width-2*gap
   h=height-2*gap
   size=Math.min(w,h);path=null
  }
  if(!layer||layer.text!==s.text||layer.font!==s.font){
   old=layer;layer=layout(s);start=now
  }
  if(layer.spacing!==s.spacing||layer.weight!==s.weight)layer=layout(s)
  if(!path||scale!==s.scale){
   scale=s.scale
   path=perimeter(w,h,size,.095*scale/.126)
  }
  px=brush.x-offset
  py=brush.y-offset
  bend=null
  const gesture=brush.pinch
  if(gesture){
   gesture.moved||=Math.hypot(gesture.x-gesture.startX,gesture.y-gesture.startY)>2
   elapsed=Math.max(0,now-(gesture.released??now))/1000
   if(elapsed>.72)brush.pinch=null
   else if(gesture.moved){
    px=py=Infinity
    bend=pulledPath(gesture,elapsed)
   }
  }
  const join=(bend??path.point)(0)
  joinX=join[0]+offset
  joinY=join[1]+offset
  const p=Math.min(1,(now-start)/440),mix=p*p*(3-2*p)
  ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle=s.color;ctx.textAlign='center'
  if(p===1)old=null
  if(old)draw(old,1-mix,dt)
  const hover=draw(layer,old?mix:1,dt,bodies,paint)
  paint.push(()=>foldJoin(s.cutout))
  pace+=(1-.32*hover-pace)*(1-Math.exp(-dt*7))
  travel+=dt*pace*s.speed*path.length/30
 }
 return register(brush,tick)
}
