uniform sampler2D portrait, views;
uniform vec4 weights;
uniform float time;
uniform bool above;
#ifdef MINT
uniform bool right;
varying vec3 surface;
#endif
varying vec4 front;
varying vec3 quarter,profile,vertical,N,local;

float rangeOf(vec3 c){
 return max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
}

void main(){
 vec2 frontCoord=front.xy,tiltCoord=vertical.xy;
 #ifdef MINT
 float x=abs(surface.x);
 float faceMask=smoothstep(.53,.8,surface.z);
 float nose=(1.-smoothstep(.125,.245,x))*smoothstep(-.29,-.19,surface.y)
            *(1.-smoothstep(.09,.26,surface.y))*faceMask;
 float lips=(1.-smoothstep(.26,.38,x))*smoothstep(-.62,-.5,surface.y)
            *(1.-smoothstep(-.27,-.175,surface.y))*faceMask;
 // Keep the far nostril on the nose, away from the cheek below it.
 float farSide=smoothstep(.055,.174,right?surface.x:-surface.x);
 float cheek=farSide*faceMask*(1.-smoothstep(.025,.09,surface.y))
             *smoothstep(-.24,-.12,surface.y);

 frontCoord.y+=cheek*.009*weights.y;
 float v=above?weights.w:0.;
 float nod=smoothstep(.08,.35,v)*(1.-smoothstep(.57,.93,v));
 // Interpolate through a level projection where neither pitched camera
 // can see the full nose and neither can supply its silhouette alone.
 vec2 level=vec2(170.+surface.x*168.,min(839.,815.-surface.y*135.));
 tiltCoord=mix(tiltCoord,level/vec2(1272.,920.),nod*nose*.95);
 #endif
 vec3 face=texture2D(portrait,frontCoord,-.58).rgb;
 vec3 turned=texture2D(views,quarter.xy,-.46).rgb;
 vec3 side=texture2D(views,profile.xy,-.46).rgb;
 vec3 tilt=texture2D(views,tiltCoord,-.46).rgb;

 // Prefer the camera that could see each part of the surface.
 vec4 confidence=vec4(front.z,quarter.z,profile.z,vertical.z);
 vec4 w=smoothstep(0.,1.,weights)*(confidence+.017);
 #ifdef MINT
 // Use the visible cheek color underneath the occluded edge of the far lash.
 float farEdge=right?924.-quarter.x*1272.:quarter.x*1272.;
 float lash=(1.-smoothstep(24.,32.,farEdge))*smoothstep(137.,152.,quarter.y*920.);
 turned=mix(turned,texture2D(views,vec2((right?908.:16.)/1272.,174./920.)).rgb,cheek*lash);
 float mask=min(1.,nose+lips)*smoothstep(.01,.23,v);
 float top=mix(smoothstep(.54,.69,v),smoothstep(.18,.37,v),nose);
 float lids=faceMask*smoothstep(.12,.24,x)*smoothstep(.03,.13,surface.y)
           *(1.-smoothstep(.21,.36,surface.y));
 w*=mix(vec4(1.),.24+w,lids);
 w=mix(w,vec4(1.-top,0.,0.,top),mask);
 #endif
 float overhead=0.;
 #ifndef MINT
 // The overhead projection spans occlusion boundaries at the brow and nose.
 if(above)overhead=smoothstep(.57,.9,weights.w)*smoothstep(-.9,-.55,local.y);
 w=mix(w,vec4(0.,0.,0.,1.),overhead);
 #endif
 w/=dot(w,vec4(1.));
 vec3 c=w.x*face+w.y*turned+w.z*side+w.w*tilt;
 #ifndef MINT
 // Preserve the cool reflection across the temples in the original lifted pose.
 float temple=smoothstep(.565,.778,abs(local.z))*smoothstep(.005,.19,local.x);
 c=mix(c,vec3(.006,.213,.50)+.4*c,temple*w.x*(1.-smoothstep(.02,.86,front.z)));
 #endif
 // Mixing opposing pigments can turn them gray. Restore some of the original chroma.
 float chroma=dot(w,vec4(rangeOf(face),rangeOf(turned),rangeOf(side),rangeOf(tilt)));
 float loss=max(0.,chroma-rangeOf(c));
 c+=(.105+1.08*loss)*(c-vec3(dot(c,vec3(.299,.587,.114))));

 vec3 n=normalize(N);
 float rim=smoothstep(.68,1.,1.-n.z);
 rim*=1.-overhead;
 c+=vec3(.012,.145,.20)*rim*(.77+.23*sin(time*.69+6.*local.x));
 float shine=pow(max(dot(n,normalize(vec3(-.43,.44,.8))),0.),12.);
 // Bring the crease of the lids, lips and nostrils back through the blended paint.
 float transition=1.-dot(weights,weights);
 c+=vec3(.11,.09,.068)*shine*transition*(1.-overhead);
 c*=1.-smoothstep(.055,.44,front.w)*(.13+1.22*transition)*(1.-overhead);

 #ifdef MINT
 c+=vec3(.016,.05,.075)*shine;
 c*=1.-.08*(1.-max(n.z,0.));
 #endif

 // Fade only the neck. A lowered chin can cross the same screen height.
 float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(26.7,43.1)))*1488.52)-.5;
 float fade=local.x-.33*local.z*local.z+.315*grain;
 float dissolve=smoothstep(-1.348,-.98,fade)*smoothstep(-1.63,-1.39,local.y+.21*grain);
 float sides=1.-smoothstep(.02,.65,n.z);
 dissolve*=smoothstep(-1.337,-1.025,fade-.116*sides-.144*w.x*local.z*local.z);
 float alpha=mix(1.,dissolve,smoothstep(.42,.7,-local.y));
 gl_FragColor=vec4(c+.024*grain,alpha);
}
