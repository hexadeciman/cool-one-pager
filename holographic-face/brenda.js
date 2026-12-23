import url from './brenda.glb?url'
import gaze from '../portrait-review/Brenda-Gaze.png'
import {TextureLoader,Box3,Vector3,ShaderMaterial,Bone,Skeleton,SkinnedMesh,BufferAttribute,MathUtils} from 'three'

export async function loadBrenda(signal){
 const [{GLTFLoader},response]=await Promise.all([
  import('three/addons/loaders/GLTFLoader.js'),fetch(url,{signal})
 ])
 if(!response.ok)throw new Error('Could not load Brenda')
 const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'')
 scene.updateMatrixWorld()
 let geo
 scene.traverse(obj=>{
  if(!obj.isMesh)return
  obj.material.dispose()
  // Meshy exports a single untextured bust.
  geo=obj.geometry.applyMatrix4(obj.matrixWorld)
 })
 if(!geo)throw new Error('No portrait mesh in Brenda GLB')
 const bounds=new Box3().setFromBufferAttribute(geo.attributes.position)
 const center=bounds.getCenter(new Vector3())
 const scale=3.1/(bounds.max.y-bounds.min.y)
 geo.translate(-center.x,-bounds.max.y,-center.z)
 geo.scale(scale,scale,scale)
 geo.translate(0,1.16,0)
 if(!geo.attributes.normal)geo.computeVertexNormals()
 const portrait=await new TextureLoader().loadAsync(gaze)
 portrait.flipY=false
 return {geo,portrait}
}

export function rigBrenda(geo,material){
 // A fixed bust and three neck joints share the twist with the skull.
 const mesh=new SkinnedMesh(geo,material)
 const bones=['Bust','Lower neck','Mid neck','Upper neck','Head'].map(name=>{
  const bone=new Bone()
  bone.name=name
  return bone
 })
 mesh.add(bones[0])
 const heights=[0,-1.12,-.94,-.74,-.46]
 for(let i=1;i<bones.length;i++){
  bones[i-1].add(bones[i])
  bones[i].position.y=heights[i]-heights[i-1]
 }

 const {position}=geo.attributes
 const indices=new Uint8Array(position.count*4)
 const weights=new Float32Array(position.count*4)
 for(let i=0;i<position.count;i++){
  // Follow the underside of the jaw so the chin turns rigidly with the face.
  const jaw=MathUtils.smoothstep(position.getZ(i),.46,.8)
  const t=4*MathUtils.smoothstep(position.getY(i)+.27*jaw,-1.23,-.39)
  const j=Math.min(3,Math.floor(t))
  indices[4*i]=j
  indices[4*i+1]=j+1
  weights[4*i]=1-(t-j)
  weights[4*i+1]=t-j
 }
 geo.setAttribute('skinIndex',new BufferAttribute(indices,4))
 geo.setAttribute('skinWeight',new BufferAttribute(weights,4))
 mesh.bind(new Skeleton(bones))

 function pose(turn,lift,roll){
  // The scan already looks up 19 degrees. Limit flexion before the jaw hits the throat.
  const angle=MathUtils.degToRad(19)-lift
  const nod=angle>0?.65*angle:angle
  for(let i=1;i<=3;i++)bones[i].rotation.set(.10*nod,.25*turn,0,'YXZ')
  bones[4].rotation.set(.70*nod,.25*turn,roll,'YXZ')
 }
 let opening=0,attention=0
 function blink(open,dt,still){
  const step=dt/(open ? .28 : .16)
  opening=still?Number(open):MathUtils.clamp(opening+(open?step:-step),0,1)
  material.uniforms.opening.value=MathUtils.smoothstep(opening,0,1)
  attention=still?Number(open):MathUtils.clamp(attention+(open?dt:-dt)/.55,0,1)
  return MathUtils.smoothstep(attention,0,1)
 }
 function dispose(){
  mesh.skeleton.dispose()
 }
 return {mesh,pose,blink,dispose}
}

export function brendaMaterial(uniforms){
 uniforms.opening={value:0}
 return new ShaderMaterial({uniforms,transparent:true,vertexShader:`
 #include <skinning_pars_vertex>
 varying vec3 N;
 varying float height;
 varying vec3 lid;
 uniform float opening;
 void main(){
  vec3 transformed=position;
  vec3 objectNormal=normal;
  // Work in a level frame so the lashes lift along the curvature of each eye.
  mat2 level=mat2(.94604,.32404,-.32404,.94604);
  vec2 yz=level*position.yz;
  float x=abs(position.x);
  float u=(x-.332)/.177;
  float seam=.145+.016*u*u;
  float arch=max(0.,1.-u*u);
  float upper=smoothstep(seam-.038,seam-.011,yz.x)*(1.-smoothstep(.18,.37,yz.x));
  float lift=opening*arch*upper*smoothstep(.46,.56,yz.y);
  // Pull the raised lash ridge back toward the lid as it rolls upward.
  vec2 shift=vec2(.069,-.034)*lift;
  yz+=shift;
  transformed.yz+=transpose(level)*shift;
  lid=vec3(position.x,yz);
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  N=normalMatrix*objectNormal;
  height=position.y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
 }`,fragmentShader:`
 varying vec3 N;
 varying float height;
 varying vec3 lid;
 uniform float opening;
 uniform sampler2D portrait;
 uniform float time;
 uniform vec2 cursor;
 uniform float strength;
 void main(){

  vec3 n=normalize(N);
  vec3 key=normalize(vec3(-.53,.58,.81)+vec3(cursor*.08*strength,0.));
  float light=dot(n,key);
  vec3 c=vec3(.026,.041,.065)+vec3(.012,.055,.11)*max(0.,n.z);
  c=mix(c,vec3(.05,.38,.96),smoothstep(.36,.61,light));
  c=mix(c,vec3(1.,.045,.45),smoothstep(.56,.76,light));
  c=mix(c,vec3(1.,.72,.075),smoothstep(.73,.93,light));
  c+=vec3(.08,.24,.38)*pow(max(light,0.),28.);
  float edge=pow(1.-clamp(n.z,0.,1.),2.);
  c+=vec3(.08,.82,1.)*edge*(.92+.08*sin(time*.69+6.*height));
  c+=vec3(.09,.32,.85)*pow(max(0.,dot(n,normalize(vec3(.86,.41,.24)))),10.);
  // Register the reference to the inner corners and lash lines in head space.
  float u=(abs(lid.x)-.332)/.177;
  float h=lid.y-.145-.016*u*u;
  float mask=(1.-smoothstep(.93,1.44,abs(u)))*smoothstep(.46,.56,lid.z);
  mask*=smoothstep(-.096,-.015,h)*(1.-smoothstep(.09,.175,h));
  vec2 pixel=vec2(629.+lid.x*422.,442.-h*375.);
  float value=texture2D(portrait,pixel/1254.,-.65).r;
  float detail=smoothstep(.04,.66,value);
  vec3 eye=mix(vec3(.014,.012,.045),.43*c+vec3(.38,.51,.6),detail);
  eye+=vec3(.8,.94,1.)*smoothstep(.68,.94,value);
  float reveal=1.-smoothstep(.067*opening,.067*opening+.043,h);
  c=mix(c,eye,mask*reveal*smoothstep(0.,.42,opening));
  float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(26.7,43.1)))*1488.52)-.5;
  gl_FragColor=vec4(c+.024*grain,smoothstep(-1.28,-.89,height+.31*grain));
 }`})
}
