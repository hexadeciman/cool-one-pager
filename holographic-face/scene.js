import {loadBrenda,brendaMaterial,rigBrenda} from './brenda.js'
import {sculptAiden,aidenMaterial} from './aiden.js'
import {WebGLRenderer,OrthographicCamera,Scene,Mesh,ShaderMaterial,BufferGeometry,BufferAttribute,Vector2,Vector4,TextureLoader,MathUtils} from 'three'
import mintURL from './mint.bin?url'
import aliceURL from './head.bin?url'
import frontURL from './portrait.png'
import viewsURL from './views.webp'
import fragmentShader from './chrome.frag?raw'

// The five horizontal views share a lifted pose. The lift decreases toward each profile.
const frontLift=.612, quarterTurn=MathUtils.degToRad(39.5), profileTurn=Math.PI/2
const quarterLift=MathUtils.degToRad(29), profileLift=MathUtils.degToRad(22)
const highLift=MathUtils.degToRad(48), lowLift=MathUtils.degToRad(-41)
const projections=['frontUV','leftUV','leftProfileUV','aboveUV','belowUV','rightUV','rightProfileUV']
const overlaps=['leftTurn','leftSide','lookDown','lookUp','rightTurn','rightSide']

function geometry(data){
 const [count,indices]=new Uint32Array(data,0,2)
 const geo=new BufferGeometry()
 geo.setAttribute('position',new BufferAttribute(new Float32Array(data,8,count*3),3))
 geo.setIndex(new BufferAttribute(new Uint16Array(data,8+count*12,indices),1))
 let offset=8+count*12+indices*2
 // Each view stores UV and visibility. The first also carries ambient occlusion.
 for(const name of projections){
  const size=name==='frontUV'?4:3
  geo.setAttribute(name,new BufferAttribute(new Uint16Array(data,offset,size*count),size,true))
  offset+=count*size*2
 }
 // A pair of offsets in fifths of a texel keeps common landmarks registered between views.
 for(const name of overlaps){
  geo.setAttribute(name,new BufferAttribute(new Int8Array(data,offset,4*count),4))
  offset+=count*4
 }
 geo.computeVertexNormals()
 return geo
}

async function loadHead(signal,mint){
 const loader=new TextureLoader()
 const [geo,portrait,views]=await Promise.all([
  fetch(mint?mintURL:aliceURL,{signal}).then(response=>{
   if(!response.ok)throw new Error('Could not load portrait geometry')
   return response.arrayBuffer()
  }).then(geometry),
  loader.loadAsync(frontURL),loader.loadAsync(viewsURL)
 ])

 // Texture coordinates use the top left corner of the supplied artwork.
 portrait.flipY=views.flipY=false
 return {geo,portrait,views}
}

export async function mount(el,signal,model){
 const mint=model==='Mint head',aiden=model==='Aiden',brenda=model==='Brenda'
 const {geo,portrait,views}=await (brenda?loadBrenda(signal):loadHead(signal,mint))
 function disposeAssets(){
  geo.dispose()
  portrait?.dispose()
  views?.dispose()
 }
 if(signal.aborted){disposeAssets();return}
 if(aiden)sculptAiden(geo)
 const gpu=new WebGLRenderer({alpha:true,antialias:true})
 const scene=new Scene(), camera=new OrthographicCamera(-1.5,1.5,1.5,-1.5,.1,10)
 camera.position.z=5
 const uniforms={
  portrait:{value:portrait},views:{value:views},weights:{value:new Vector4()},
  right:{value:false},above:{value:false},time:{value:0},cursor:{value:new Vector2(3,3)},strength:{value:0}
 }
 const material=brenda?brendaMaterial(uniforms):aiden?aidenMaterial(uniforms):new ShaderMaterial({defines:mint?{MINT:1}:{},uniforms,transparent:true,fragmentShader,vertexShader:`
 attribute vec4 frontUV;
 attribute vec3 leftUV,leftProfileUV,aboveUV,belowUV,rightUV,rightProfileUV;
 attribute vec4 leftTurn,leftSide,lookDown,lookUp,rightTurn,rightSide;
 uniform vec4 weights;
 uniform bool right,above;
 uniform vec2 cursor;
 uniform float strength,time;
 varying vec4 front;
 varying vec3 quarter,profile,vertical,N;
 varying vec3 local;
 #ifdef MINT
 varying vec3 surface;
 #endif
 void main(){
  #ifdef MINT
  surface=position;
  #endif
  front=frontUV;
  quarter=right?rightUV:leftUV;
  profile=right?rightProfileUV:leftProfileUV;
  vertical=above?aboveUV:belowUV;
  vec4 turn=right?rightTurn:leftTurn;
  vec4 side=right?rightSide:leftSide;
  vec4 nod=above?lookDown:lookUp;
  vec2 atlasStep=.2/vec2(1272.,920.);
  front.xy+=(weights.y*turn.xy+weights.w*nod.xy)*.2/vec2(408.,534.);
  quarter.xy+=(weights.x*turn.zw+weights.z*side.xy)*atlasStep;
  profile.xy+=weights.y*side.zw*atlasStep;
  vertical.xy+=weights.x*nod.zw*atlasStep;
  vec3 posed=position;
  #ifndef MINT
  if(above){
   // Sculpt in the coordinate frame of the overhead painting. Rotate the
   // displacement back into the mesh so it follows yaw and the idle motion.
   mat2 pitch=mat2(.75471,.65606,-.65606,.75471);
   vec2 yz=pitch*position.yz;
   float y=yz.x,z=yz.y;
   float fit=smoothstep(.38,1.,weights.w);
   float crown=smoothstep(-.12,.55,y);
   float ear=smoothstep(.56,.75,abs(position.x))*(1.-smoothstep(-.1,.18,z))
             *smoothstep(-.36,.0,y)*(1.-smoothstep(.49,.86,y));
   float neck=1.-smoothstep(-.85,-.45,z);
   float jaw=smoothstep(.29,.69,-y)*(1.-smoothstep(.8,1.13,-y));
   float cheek=smoothstep(.02,.25,-y)*(1.-smoothstep(.27,.57,-y));
   float width=1.-.058*crown-.046*cheek-.04*jaw-.17*neck;
   width=mix(width,.954-.036*smoothstep(.36,.49,y),ear);
   float drop=.02*smoothstep(.05,.65,y)-.032*smoothstep(.75,1.08,y)
              +.035*smoothstep(.04,.31,-y)*(1.-smoothstep(.55,.87,-y));
   drop=mix(drop,.187+.064*y,ear);
   vec2 target=vec2(position.x*width,y-drop);
   posed.x=mix(position.x,target.x,fit);
   posed.yz-=vec2(pitch[0].x,pitch[1].x)*drop*fit;
   // Register the closed lids, brow arches and mouth to the fitted surface.
   // Sample just inside the painted silhouette at the cheek and ear rims.
   target.x*=1.-.022*smoothstep(.49,.69,abs(target.x))*(1.-smoothstep(.32,.58,y));
   vec2 uv=(vec2(170.,671.)+target*vec2(185.,-185.))/vec2(1272.,920.);
   vertical.xy=mix(vertical.xy,uv,smoothstep(.47,.91,weights.w)*smoothstep(-.65,-.35,z));
  }
  #endif
  vec4 p=modelViewMatrix*vec4(posed,1.);
  vec2 delta=p.xy-cursor;
  float d=length(delta);
  float wave=strength*exp(-7.*d*d);
  p.z+=wave*.016*cos(18.*d-time*4.);
  N=normalMatrix*normal+vec3(delta*wave*.46*sin(18.*d-time*4.),0.);
  local=vec3(p.y,dot(position.yz,vec2(.927184,.374607)),position.x);
  gl_Position=projectionMatrix*p;
 }`})
 const rig=brenda?rigBrenda(geo,material):null
 const head=rig?.mesh??new Mesh(geo,material)
 scene.add(head)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let x=0,y=0,t=0,id,last=0,yaw=0,pitch=0,near=0
 const brendaTurn=MathUtils.degToRad(60),reactionMs=250
 const pending=[]
 let targetX=0,targetY=0
 let eyesOpen=false
 const reset=()=>{
  pending.length=0
  targetX=targetY=x=y=near=0
 }
 function move(e){
  const r=el.getBoundingClientRect()
  x=MathUtils.clamp(e.clientX/innerWidth*2-1,-1,1)
  y=MathUtils.clamp(e.clientY/innerHeight*2-1,-1,1)
  const point=uniforms.cursor.value
  point.set(3*((e.clientX-r.left)/r.width-.5),3*(.5-(e.clientY-r.top)/r.height))
  near=Math.max(0,Math.min(1,(1.25-point.length())*3))
 }
 function draw(now){
  const dt=Math.min(.05,(now-last)/1000)
  last=now
  const still=reduced.matches
  t=still?0:t+dt
  const k=1-Math.exp(-dt*6)
  if(rig&&!still){
   // Delay both axes together, then ease toward the recorded pointer path.
   const lastPoint=pending.at(-1)
   if(x!==(lastPoint?.x??targetX)||y!==(lastPoint?.y??targetY)){
    pending.push({x,y,at:now+reactionMs})
   }
   while(pending.length&&pending[0].at<=now){
    const point=pending.shift()
    targetX=point.x
    targetY=point.y
   }
  }else{
   pending.length=0
   targetX=still?0:x
   targetY=still?0:y
  }
  yaw=still?0:yaw+(targetX-yaw)*k
  pitch=still?0:pitch+(targetY-pitch)*k
  uniforms.time.value=t
  uniforms.strength.value=still?0:uniforms.strength.value+(near-uniforms.strength.value)*k
  const intro=still?0:Math.pow(Math.max(0,1-t/1.6),3)
  const sway=.044*Math.sin(t*.53)*(1-yaw*yaw)
  const turn=(rig?brendaTurn*yaw:profileTurn*yaw*(.51+.49*yaw*yaw))+sway
  const roll=.014*Math.sin(t*.83)-.038*Math.sin(2*turn)
  const idleLift=.023*Math.sin(t*.7)-intro*.14
  if(rig){
   // Keep the full nod range even at the turn limit.
   const attention=rig.blink(eyesOpen,dt,still)
   // Lower the chin toward the viewer when the eyes open.
   const neutral=MathUtils.lerp(frontLift,.16,attention)
   const lift=neutral+pitch*(pitch>0?lowLift-neutral:neutral-highLift)
   rig.pose(turn,MathUtils.clamp(lift+idleLift,lowLift,highLift),roll)
  }else{
   const angle=Math.abs(turn)
   const toQuarter=Math.min(1,angle/quarterTurn)
   const toProfile=Math.max(0,(angle-quarterTurn)/(profileTurn-quarterTurn))
   const lift=frontLift+(quarterLift-frontLift)*toQuarter+(profileLift-quarterLift)*toProfile
   // Taper the nod at the three-quarter view so both profiles keep their fitted lift.
   const nod=pitch>0?pitch*(.21+.79*pitch*pitch):pitch
   const delta=-nod*(pitch>0?frontLift-lowLift:highLift-frontLift)+idleLift
   const vertical=MathUtils.clamp(delta*(1-MathUtils.smoothstep(angle,0,quarterTurn)),lowLift-frontLift,highLift-frontLift)
   const tiltWeight=vertical/(vertical<0?lowLift-frontLift:highLift-frontLift)
   const arcWeight=1-tiltWeight
   uniforms.weights.value.set(
    (1-toQuarter)*arcWeight,(toQuarter-toProfile)*arcWeight,toProfile*arcWeight,tiltWeight
   )
   uniforms.right.value=turn>0
   uniforms.above.value=vertical<0
   head.rotation.set(-lift-vertical,turn,roll,'YXZ')
   head.scale.setScalar(aiden?.966:1-.076*MathUtils.smoothstep(angle,.43,profileTurn))
   if(mint)head.scale.x*=1+.043*(1-toQuarter)+.027*tiltWeight
   head.position.x=.031*Math.sin(2*turn)-.084*toProfile*Math.sign(turn)
   head.position.y=-.01+.031*Math.sin(t*1.2)-intro*.085-.036*toProfile
  }
  gpu.render(scene,camera)
  if(!still)id=requestAnimationFrame(draw)
 }
 function refresh(){
  cancelAnimationFrame(id)
  if(document.hidden||el.dataset.visible==='false'){reset();return}
  const size=Math.min(1100,Math.ceil(el.clientWidth*Math.min(devicePixelRatio,1.6)))
  if(size!==gpu.domElement.width)gpu.setSize(size,size,false)
  draw(performance.now())
 }
 const observer=new MutationObserver(refresh),resize=new ResizeObserver(refresh)
 observer.observe(el,{attributes:true,attributeFilter:['data-visible']})
 resize.observe(el)
 if(rig){
  let press=null
  window.addEventListener('pointerdown',e=>{
   press=e.isPrimary&&e.button===0&&el.dataset.visible==='true'&&e.target.matches('main,canvas')?e:null
  },{signal})
  window.addEventListener('pointermove',e=>{
   if(press&&Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>6)press=null
  },{signal})
  window.addEventListener('pointerup',e=>{
   if(press?.pointerId!==e.pointerId)return
   press=null
   eyesOpen=!eyesOpen
   if(reduced.matches)refresh()
  },{signal})
  window.addEventListener('pointercancel',()=>{press=null},{signal})
 }
 window.addEventListener('pointermove',move,{signal})
 window.addEventListener('pointerdown',move,{signal})
 window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')reset()},{signal})
 window.addEventListener('pointercancel',reset,{signal})
 document.documentElement.addEventListener('pointerleave',reset,{signal})
 document.addEventListener('visibilitychange',refresh,{signal})
 reduced.addEventListener('change',refresh,{signal})
 signal.addEventListener('abort',()=>{
  cancelAnimationFrame(id);observer.disconnect();resize.disconnect()
  rig?.dispose()
  disposeAssets();material.dispose();gpu.dispose();gpu.domElement.remove()
 })
 el.append(gpu.domElement)
 refresh()
 el.style.backgroundImage='none'
 if(!reduced.matches)gpu.domElement.animate([{opacity:0},{opacity:1}],{duration:950})
}
