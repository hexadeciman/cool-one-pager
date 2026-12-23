// Lay out all rings at the same instant, resolve contacts, then paint.
export function register(brush,tick){
 const rings=brush.rings??=new Set()
 function frame(now){
  const bodies=[],paint=[]
  for(const layout of rings)layout(now,bodies,paint)
  if(bodies.length)resolve(bodies)
  for(const render of paint)render()
  brush.frame=requestAnimationFrame(frame)
 }
 if(!rings.size)brush.frame=requestAnimationFrame(frame)
 rings.add(tick)
 return ()=>{
  rings.delete(tick)
  if(!rings.size)cancelAnimationFrame(brush.frame)
 }
}

function resolve(bodies){
 // Sweep along x. A short list of nearby pairs is reused for each pass.
 bodies.sort((a,b)=>a.x-b.x)
 let max=0
 for(const b of bodies)max=Math.max(max,b.bound)
 const pairs=[]
 for(let i=0;i<bodies.length;i++){
  const a=bodies[i]
  for(let j=i+1;j<bodies.length;j++){
   const b=bodies[j],dx=b.x-a.x,dy=b.y-a.y
   if(dx>a.bound+max)break
   if(dx*dx+dy*dy>(a.bound+b.bound)**2)continue
   const same=a.ring===b.ring
   if(same&&Math.abs(a.distance-b.distance)>2*(a.rx+b.rx))continue
   // Adjacent letters slide along the track. Separate rings push across it.
   const angle=a.angle+Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))*.5
   const sign=Math.sign(same?b.distance-a.distance:b.ring-a.ring)
   const nx=sign*(same?Math.cos(angle):-Math.sin(angle))
   const ny=sign*(same?Math.sin(angle):Math.cos(angle))
   const gap=same?a.rx+b.rx:a.ry+b.ry
   const side=same?a.ry+b.ry:a.rx+b.rx
   const along=dx*nx+dy*ny
   if(along<-.5*gap||along>1.35*gap||Math.abs(dx*ny-dy*nx)>side*1.25)continue
   // Fade both ends of a contact before either leaves the active region.
   const strength=Math.min(a.influence,b.influence)*Math.min(1,1+2*along/gap)
   const weight=strength*strength*(3-2*strength)
   // Keep the designed spacing, including tight kerning on the inner bends.
   const rest=a.baseAngle+Math.atan2(Math.sin(b.baseAngle-a.baseAngle),Math.cos(b.baseAngle-a.baseAngle))*.5
   const ux=sign*(same?Math.cos(rest):-Math.sin(rest))
   const uy=sign*(same?Math.sin(rest):Math.cos(rest))
   const x=b.baseX-a.baseX,y=b.baseY-a.baseY
   const width=same?a.baseRx+b.baseRx:a.baseRy+b.baseRy
   const lateral=(x*uy-y*ux)/(same?a.baseRy+b.baseRy:a.baseRx+b.baseRx)
   const allowance=Math.max(0,width*Math.sqrt(Math.max(0,1-lateral**4))-Math.max(0,x*ux+y*uy))
   pairs.push({a,b,nx,ny,gap,side,same,weight,allowance})
  }
 }
 for(let pass=0;pass<4;pass++){
  for(const {a,b,nx,ny,gap,side,same,weight,allowance} of pairs){
   const dx=b.x+b.dx-a.x-a.dx,dy=b.y+b.dy-a.y-a.dy
   const across=(dx*ny-dy*nx)/side
   if(Math.abs(across)>=1)continue
   const overlap=gap*Math.sqrt(1-across**4)-(dx*nx+dy*ny)-allowance
   if(overlap<=0)continue
   const push=Math.min(overlap,gap*.55)*.73*weight
   const share=a.mobility/(a.mobility+b.mobility)
   a.dx-=nx*push*share
   a.dy-=ny*push*share
   b.dx+=nx*push*(1-share)
   b.dy+=ny*push*(1-share)
   if(pass===3){
    const axis=same?'sx':'sy'
    const squeeze=Math.min(.08,push/gap*.35)
    a[axis]=Math.max(a[axis],squeeze)
    b[axis]=Math.max(b[axis],squeeze)
   }
  }
  // Let the next pass transfer blocked motion to the other letter.
  for(const b of bodies){
   b.dx=Math.max(b.left,Math.min(b.right,b.dx))
   b.dy=Math.max(b.top,Math.min(b.bottom,b.dy))
  }
 }
}
