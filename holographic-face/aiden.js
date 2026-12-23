import {MathUtils,ShaderMaterial} from 'three'

// Aiden starts with a fresh copy of Alice's topology. Fit once, before upload.
export function sculptAiden(geo){
 const {position}=geo.attributes
 const {smoothstep}=MathUtils
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  const skull=smoothstep(y,.28,.98)
  const ear=smoothstep(Math.abs(x),.62,.78)*(1-smoothstep(z,.04,.38))
  const neck=(1-smoothstep(y,-.85,-.44))*(1-smoothstep(z,.22,.57))
  const muzzle=smoothstep(z,.62,1)*(1-smoothstep(y,-.12,.28))
  position.setXYZ(i,x*(1-.044*skull-.034*ear-.11*neck),
   y+.045*skull-.044*ear+.054*ear*(1-smoothstep(y,-.21,-.05)),z-.055*muzzle-.055*skull*(1-smoothstep(z,-.6,.2)))
 }
 // Relax the cranial vault while preserving the detailed facial topology.
 const indices=geo.index.array
 const sum=new Float32Array(position.array.length),count=new Uint16Array(position.count)
 for(const i of indices)count[i]++
 for(let pass=0;pass<12;pass++){
  sum.fill(0)
  for(let k=0;k<indices.length;k++){
   const i=indices[k],j=indices[k%3===2?k-2:k+1]
   for(let a=0;a<3;a++)sum[3*i+a]+=position.array[3*j+a]
  }
  for(let i=0;i<position.count;i++){
   const amount=.55*smoothstep(position.getY(i),.4,.78)
   if(!amount||!count[i])continue
   for(let a=3*i;a<3*i+3;a++)position.array[a]+=amount*(sum[a]/count[i]-position.array[a])
  }
 }
 geo.computeVertexNormals()
}

export function aidenMaterial(uniforms){
 return new ShaderMaterial({uniforms,transparent:true,vertexShader:`
 attribute vec4 frontUV;
 attribute vec3 leftProfileUV,rightProfileUV,aboveUV;
 varying vec4 face;
 varying vec4 sides;
 varying vec2 top;
 varying vec3 surface,N;
 void main(){
  face=frontUV;
  sides=vec4(rightProfileUV.xy,leftProfileUV.xy);
  top=aboveUV.xy;
  surface=position;
  N=normalMatrix*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,fragmentShader:`
 uniform sampler2D portrait,views;
 varying vec4 face;
 varying vec4 sides;
 varying vec2 top;
 varying vec3 surface,N;
 void main(){
  // All paint boundaries are anchored in object space.
  vec3 c=texture2D(portrait,face.xy,-.5).rgb;
  vec3 profile=mix(texture2D(views,sides.xy,-.5).rgb,texture2D(views,sides.zw,-.5).rgb,
                   smoothstep(-.13,.13,surface.x));
  vec3 scalp=texture2D(views,top,-.5).rgb;
  float x=abs(surface.x),y=surface.y,z=surface.z;
  float temple=smoothstep(.42,.73,x)*(1.-smoothstep(.48,.77,z));
  c=mix(c,profile,max(temple,1.-smoothstep(.06,.47,z)));
  float brow=smoothstep(.44,.64,z)*smoothstep(.015,.13,y);
  float bridge=(1.-smoothstep(.13,.23,x))*smoothstep(-.105,.006,y)*smoothstep(.71,.84,z);
  c=mix(c,scalp,max(smoothstep(.53,.88,y)*smoothstep(-.49,.08,z),max(brow,bridge)));
  float lips=(1.-smoothstep(.085,.257,x))*smoothstep(-.55,-.46,y)
            *(1.-smoothstep(-.27,-.19,y))*smoothstep(.76,.91,z);
  vec2 mouth=vec2(face.x,(191.+275.*x*x-(y+.36)*162.)/534.);
  c=mix(c,texture2D(portrait,mix(face.xy,mouth,lips),-.5).rgb,step(.001,lips));
  vec3 n=normalize(N);
  float rim=pow(1.-max(0.,n.z),3.);
  float gleam=pow(max(0.,dot(n,normalize(vec3(-.46,.58,.78)))),14.);
  c+=(c-vec3(dot(c,vec3(.299,.587,.114))))*.16;
  c*=.79+.24*max(0.,n.z)-.24*smoothstep(.04,.46,face.w);
  c+=vec3(.04,.32,.49)*rim+vec3(.23,.18,.24)*gleam;
  float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(26.7,43.1)))*1488.52)-.5;
  float alpha=smoothstep(-1.26,-.82,y+.31*grain-.31*x*x);
  gl_FragColor=vec4(c+.024*grain,alpha);
 }`})
}
