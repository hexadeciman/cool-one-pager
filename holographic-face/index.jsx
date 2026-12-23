import React,{useEffect,useRef} from 'react'
import still from './still.png'

import preview from '../portrait-review/Brenda-Meshy.png'

export default function Face({visible,inset,model}){
 const host=useRef(null)
 useEffect(()=>{
  const el=host.current, controller=new AbortController()
  const fallback=model==='Brenda'?preview:still
  import('./scene').then(({mount})=>mount(el,controller.signal,model))
   .catch(error=>{if(!controller.signal.aborted){
    el.style.backgroundImage=`url("${fallback}")`
    console.warn('Using still portrait',error)
   }})
  return ()=>controller.abort()
 },[model])
 const gap=200*inset
 return <div ref={host} aria-hidden="true" data-visible={visible}
  style={{position:'absolute',pointerEvents:'none',zIndex:-1,
   aspectRatio:'1',
   width:`min(calc(149vw - ${gap*1.49}vmin), calc(96dvh - ${gap}vmin))`,
   backgroundSize:'contain',backgroundRepeat:'no-repeat',opacity:visible?1:0,
   transition:matchMedia('(prefers-reduced-motion: reduce)').matches?'none':visible?'opacity .4s':'opacity .2s'}}/>
}
