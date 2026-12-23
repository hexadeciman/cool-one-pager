import React,{useState,useRef,useEffect} from 'react'
import * as Popover from '@radix-ui/react-popover'
import fonts from './fonts.json'
import './fonts.css'

export const family = name => 'face-'+fonts[name].id

const storageKey='favoriteFonts'
function readFavorites(){
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey)||'[]')
  return new Set(saved.filter(name=>Object.hasOwn(fonts,name)))
 }catch{return new Set()}
}

export default function FontPicker({active,set,layers,ink,reorder,change}){
 const value=layers.find(l=>l.id===active).font
 const label=(font,id)=>layers.some(l=>l.font===font&&l.id!==id)?font+' · '+id:font
 const trigger=useRef(null)
 const [favorites,update]=useState(readFavorites)
 const [drag,dragging]=useState(null)
 const [failed,warn]=useState(false)
 function favorite(name){
  const next=new Set(favorites)
  if(next.has(name))next.delete(name)
  else next.add(name)
  update(next)
  try{localStorage.setItem(storageKey,JSON.stringify([...next]));warn(false)}
  catch{warn(true)}
 }
 const [open,toggle]=useState(false)
 useEffect(()=>{
  function shortcut(event){
   if(open||event.defaultPrevented||event.repeat||event.isComposing||
      event.ctrlKey||event.metaKey||event.altKey||event.key.toLowerCase()!=='l'||
      event.target.isContentEditable||event.target.closest?.('input, textarea, select, [role="combobox"][aria-expanded="true"], [role="listbox"], [role="option"]'))return
   event.preventDefault()
   favorite(value)
  }
  window.addEventListener('keydown',shortcut)
  return ()=>window.removeEventListener('keydown',shortcut)
 })
 const choices=layers.filter(l=>l.visible).map(l=>l.id)
 function move(e,id){
  if(!e.currentTarget.hasPointerCapture(e.pointerId))return
  const list=e.currentTarget.closest('.layers')
  const bounds=list.getBoundingClientRect()
  if(e.clientY<bounds.top+30)list.scrollTop-=14
  if(e.clientY>bounds.bottom-30)list.scrollTop+=14
  const row=document.elementFromPoint(bounds.left+bounds.width/2,e.clientY)?.closest('[data-row]')
  if(row&&layers[row.dataset.row].id!==id)reorder(id,Number(row.dataset.row))
 }
 function browse(event){
  if(open||event.altKey||event.ctrlKey||event.metaKey||!choices.length)return
  if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return
  event.preventDefault()
  const direction=event.key==='ArrowDown'?1:-1
  const index=choices.indexOf(active)
  const start=index<0&&direction<0?0:index
  set(choices[(start+direction+choices.length)%choices.length])
 }
 return <Popover.Root open={open} onOpenChange={toggle}>
  <div className="glass font-control">
   <Popover.Trigger ref={trigger} onKeyDown={browse} aria-keyshortcuts="ArrowUp ArrowDown" aria-label={'Typeface — '+label(value,active)}>
    <span>{label(value,active)}{!choices.includes(active)&&" · Off"}</span><svg width="14" height="10" viewBox="0 0 14 10"><path d="M2 2.5L7 7.5L12 2.5" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>
   </Popover.Trigger>
   <button className="heart" aria-keyshortcuts="L" title="Toggle favorite (L)" aria-label={'Favorite current font — '+value} aria-pressed={favorites.has(value)}
    onClick={()=>{favorite(value);trigger.current?.focus({preventScroll:true})}}>
    <Heart liked={favorites.has(value)}/>
   </button>
  </div>
  <Popover.Portal><Popover.Content className="glass menu layers" collisionPadding={10} sideOffset={8} aria-label="Font layers"
   onPointerMove={e=>{if(drag)move(e,drag)}} onLostPointerCapture={()=>dragging(null)}>
   <header>Layers <small>Outer to inner</small></header>
   {failed&&<small role="alert">Couldn’t save favorites.</small>}
   {layers.map(({id,font,visible,fg},i)=>
    <div key={id} data-row={i} className={'layer'+(active===id?' active':'')+(drag===id?' moving':'')}>
     <button className="grip" aria-label={'Reorder '+label(font,id)} title="Drag or use ↑ ↓"
      onPointerDown={e=>{e.currentTarget.closest(".layers").setPointerCapture(e.pointerId);dragging(id)}}

      onKeyDown={e=>{
       if(!['ArrowUp','ArrowDown'].includes(e.key))return
       e.preventDefault()
       reorder(id,Math.max(0,Math.min(layers.length-1,i+(e.key==='ArrowUp'?-1:1))))
      }}>
      <svg width="14" height="20">{[4,10,16].flatMap(y=>[4,10].map(x=><circle key={x+':'+y} cx={x} cy={y} r="1.45" fill="currentColor"/>))}</svg>
     </button>
     <button className="edit" aria-pressed={active===id} aria-label={'Edit '+label(font,id)}
      onClick={()=>{set(id);toggle(false)}}>
      <small>{id}</small><i style={{background:ink[fg]}}/><span style={{fontFamily:family(font),fontWeight:750}}>{font}</span>
     </button>
     <label className="layer-font" title={'Change font for layer '+id}>
      <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true"><path d="M2 2.5L7 7.5L12 2.5" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>
      <select aria-label={'Font for layer '+id} value={font} onChange={e=>{
       const next=e.target.value
       change(id,{font:next,weight:Math.min(layers[i].weight,fonts[next].max)})
       set(id)
      }}>
       {Object.keys(fonts).map(name=><option key={name}>{name}</option>)}
      </select>
     </label>
     <button className="heart" aria-label={'Favorite '+label(font,id)} aria-pressed={favorites.has(font)} onClick={()=>favorite(font)}><Heart liked={favorites.has(font)}/></button>
     <button aria-label={(visible?'Hide ':'Show ')+label(font,id)} aria-pressed={visible}
      onClick={()=>change(id,{visible:!visible})}>
      <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round">
       <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
       {!visible&&<path d="M3 3L21 21"/>}
      </svg>
     </button>
    </div>)}
  </Popover.Content></Popover.Portal>
 </Popover.Root>
}

function Heart({liked}){
 return <svg width="18" height="18" viewBox="0 0 24 24" fill={liked?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8">
        <path d="M12 21 3.5 12.5C-2 6 6 0 12 6c6-6 14 0 8.5 6.5Z"/>
       </svg>
}
