import Face from "./holographic-face"
import * as Popover from '@radix-ui/react-popover'
import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import * as Slider from '@radix-ui/react-slider'
import * as Select from '@radix-ui/react-select'
import {animate} from './motion'
import './style.css'

import {palette2026} from './palette2026'
import fonts from './fonts.json'
import FontPicker,{family} from './FontPicker'
const phrases={
 Poetic:'Everything moves even when nothing seems to change',
 Reflective:'We spend our lives going in circles looking for something new',
 Playful:'Please keep your eyes inside the moving letters at all times',
 Literal:'These words will keep going around until you tell them to stop'
}
const paper={'Warm paper':'#f5f0e6',Ivory:'#faf7ef',Sand:'#e8dfce','Grainy paper':'#f3ebda'}
const ink={Black:'#000000','Soft black':'#222220',Chocolate:'#49291f','Electric blue':'#183cff',Vermilion:'#ed411f',Forest:'#006144',Cobalt:'#12319e',Plum:'#622045',Orchid:'#a638dc',Rose:'#ed2360',Ochre:'#bc7506',Teal:'#00797d',Olive:'#64752a',Navy:'#112441',Coral:'#ff7156',Lilac:'#ac91f3',White:'#ffffff',...palette2026}

const families=[
 ['Black','Soft black','Graphite Cocoa','Warm Pewter','Olive Taupe','Universal Khaki inspired','Champagne Sand','White'],
 ['Espresso Veil','Chocolate','Burnt Umber','Cacao Dust','Redwood','Brick Sienna','Clay Rouge'],
 ['Oxblood Silk','Cherry Lacquer','Vermilion','Persimmon','Coral','Apricot Flame'],
 ['Ochre','Saffron Gold','Honey Wheat','Butter Glow','Lemon Chiffon Mist'],
 ['Moss Velvet','Olive Stone','Olive','Tarragon Mist','Chartreuse Dust','Fern Ash','Sage Frost'],
 ['Pine Ink','Forest','Jade Shadow','Eucalyptus Smoke','Watery Jade'],
 ['Petrol Glass','Transformative Teal inspired','Teal','Deep Lagoon','Sea Mineral','Glacier Blue'],
 ['Navy','Cobalt','Electric blue','Storm Denim','Slate Tide','Degas Mist','Periwinkle Haze'],
 ['Aubergine Noir','Ultraviolet Silk','Electric Iris','Orchid','Lilac','Digital Lilac','Orchid Milk'],
 ['Roasted Fig','Mulberry Ink','Plum','Damson','Mauve Smoke','Dusty Peony','Rose','Flamingo Clay','Guava Pop']
]
function ColorPicker({label,items,value,set}){
 const [preview,show]=useState(null)
 const rows=items===ink?families:[['Sand','Grainy paper','Warm paper','Ivory']]
 return <Popover.Root onOpenChange={()=>show(null)}>
  <Popover.Trigger className="glass swatch" aria-label={label+' — '+value} title={label+' — '+value}><i style={{background:items[value]}}/></Popover.Trigger>
  <Popover.Portal><Popover.Content className="glass menu palette" aria-label={label} collisionPadding={8} sideOffset={8}
   onOpenAutoFocus={e=>{e.preventDefault();e.currentTarget.querySelector('[aria-pressed=true]').focus()}}>
   <header>{label}<Popover.Close>Done</Popover.Close></header>
   <div className="colors" onPointerLeave={()=>show(null)}>
    {rows.map(row=><div key={row[0]}>{row.map(name=>
     <button key={name} aria-label={name} aria-pressed={name===value}
      onPointerEnter={e=>{if(e.pointerType==='mouse')show(name)}} onFocus={()=>show(name)} onBlur={()=>show(null)}
      onClick={()=>{set(name);show(name)}}><i style={{background:items[name]}}/></button>
    )}</div>)}
   </div>
   <footer>{preview||value} <small>{items[preview||value]}</small></footer>
  </Popover.Content></Popover.Portal>
 </Popover.Root>
}
function Sentence({layer,change}){
 const [open,toggle]=useState(false)
 const [draft,write]=useState('')
 return <Popover.Root open={open} onOpenChange={next=>{if(next)write(layer.custom||'');toggle(next)}}>
  <Popover.Trigger className="glass" aria-label={'Phrase — '+layer.phrase}><span>{layer.phrase}</span>⌄</Popover.Trigger>
  <Popover.Portal><Popover.Content className="glass menu sentence" collisionPadding={8} sideOffset={8} aria-label="Layer sentence">
   <form onSubmit={e=>{e.preventDefault();if(draft.trim()){change({phrase:'Custom',custom:draft.trim()});toggle(false)}}}>
    <label>Sentence for {layer.font}
     <input placeholder="Write your own sentence" value={draft} onChange={e=>write(e.target.value)}/>
    </label>
    <button disabled={!draft.trim()}>Apply</button>
   </form>
   {Object.keys(phrases).map(name=><Popover.Close key={name} aria-pressed={name===layer.phrase} onClick={()=>change({phrase:name})}>{name}</Popover.Close>)}
  </Popover.Content></Popover.Portal>
 </Popover.Root>
}
function Picker({label,items,value,set}){
 return <Select.Root value={value} onValueChange={set}>
 <Select.Trigger className="glass" aria-label={label+' — '+value}><span>{value}</span><Select.Icon>⌄</Select.Icon></Select.Trigger>
 <Select.Portal><Select.Content className="menu glass" position="popper" sideOffset={9} collisionPadding={8}>
 <Select.Viewport>{Object.keys(items).map(k=><Select.Item key={k} value={k} className="option">
 <Select.ItemText>{k}</Select.ItemText><Select.ItemIndicator>✓</Select.ItemIndicator>
 </Select.Item>)}</Select.Viewport></Select.Content></Select.Portal></Select.Root>
}
function Control({label,name=label,min,max,step=1,value,change,unit=''}) {
 const display=(step===.1?value.toFixed(1):value)+unit
 const signed=min===-max
 const direction=value<0?'counterclockwise':value>0?'clockwise':'paused'
 const range=signed?{left:Math.min(50,50+value/max*50)+'%',right:Math.min(50,50-value/max*50)+'%'}:undefined
 return <div className="glass speed" title={signed?'Negative rolls counterclockwise · 0 pauses · Positive rolls clockwise':undefined}><span className="control-label">{label}</span>
  <Slider.Root className="slider" min={min} max={max} step={step} value={[value]} onValueChange={([v])=>change(v)}>
   <Slider.Track className={signed?'centered':undefined}><Slider.Range style={range}/></Slider.Track><Slider.Thumb aria-label={name} aria-valuetext={signed?display+' '+direction:display}/>
  </Slider.Root><output>{display}</output>
 </div>
}

const key='rolling-layers-v1'
const defaultFace='Brenda'
function initial(){
 const names=Object.keys(fonts)
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(saved?.layers.length===names.length&&saved.layers.every(l=>names.includes(l.font))){
   if(!saved.face)saved.face=defaultFace
   else if(saved.face==='Original')saved.face='Alice'
   // Older saves identified a layer by its original typeface.
   if(typeof saved.active==='string'){
    saved.active=saved.layers.findIndex(l=>l.font===saved.active)+1
    saved.layers.forEach((l,i)=>{l.id=i+1})
   }
   const ids=new Set(saved.layers.map(l=>l.id))
   if(ids.size===names.length&&ids.has(saved.active)&&saved.layers.every(l=>Number.isInteger(l.id)))return saved
  }
 }catch{}
 const paused=matchMedia('(prefers-reduced-motion: reduce)').matches
 const preset=[
  {font:'Gluten',fg:'Black',speed:.2,spacing:4,scale:100,custom:"Real G's move in silence like lasagna."},
  {font:'Gluten',fg:'Roasted Fig',speed:-.2,spacing:4,scale:70,custom:"No such thing as a life that's better than yours."},
  {font:'Sour Gummy',fg:'Vermilion',speed:.3,spacing:-5,scale:100,custom:'May the best of your todays be the worst of your tomorrows.'},
  {font:'Gluten',fg:'Navy',speed:-.2,spacing:-9,scale:44,custom:"Everything I'm not made me everything I am."},
  {font:'Anybody',fg:'Plum',speed:1,phrase:'Poetic'},
  {font:'Smooch Sans',fg:'Ochre',speed:.7,phrase:'Reflective'},
  {font:'Genos',fg:'Teal',speed:1.2,phrase:'Playful'},
  {font:'Sour Gummy',fg:'Rose',speed:.9,phrase:'Literal'}
 ]
 return {active:4,bg:'Warm paper',radius:18,cutout:'Paper fold',dragging:false,face:defaultFace,
  layers:preset.map((layer,i)=>({
   id:i+1,visible:!!layer.custom,weight:fonts[layer.font].max,spacing:4,scale:70,
   phrase:'Custom',...layer,speed:paused?0:layer.speed
  }))}
}

const cutouts={'Paper fold':0,'Ribbon twist':1,'Undertow':2,'Glass flutes':3,'Zipper':4,'Pixel scatter':5}

function Ring({layer,inset,scale,brush,cutout}){
 const sentence=phrases[layer.phrase]||layer.custom||phrases.Poetic
 const canvas=useRef(),settings=useRef()
 const font=family(layer.font)
 const [loaded,ready]=useState(null)
 useEffect(()=>{
  let cancelled=false
  document.fonts.load(layer.weight+' 100px '+font).then(()=>{if(!cancelled)ready(font)})
  return ()=>{cancelled=true}
 },[font])
 settings.current=loaded&&{...layer,font:loaded,inset,scale,cutout,text:sentence.toUpperCase()+' • ',color:ink[layer.fg]}
 useEffect(()=>animate(canvas.current,settings,brush.current),[brush])
 return <canvas ref={canvas}
  aria-label={layer.font+' — '+sentence} role="img"/>
}

function App(){
 const [hidden,setHidden]=useState(true)
 const [model,save]=useState(initial)
 const {layers,active,bg,radius=27,cutout='Paper fold',dragging=true}=model
 const background=paper[bg]
 React.useLayoutEffect(()=>{
  // Match the space Safari exposes outside the canvas and during overscroll.
  document.documentElement.style.backgroundColor=background
  document.body.style.backgroundColor=background
 },[background])
 const brush=useRef({x:Infinity,y:Infinity,radius:1})
 const outline=useRef()
 useEffect(()=>{
  const b=brush.current,el=outline.current
  function resize(){
   b.radius=Math.min(innerWidth,innerHeight)*radius/100
   el.style.width=2*b.radius+'px'
  }
  function hide(){
   b.x=b.y=Infinity
   el.hidden=true
  }
  function move(e){
   if(b.press){
    if(e.pointerId!==b.press.id)return
    // Average recent movement so a flick and a held release feel different.
    const g=b.press
    const dt=Math.max(1,e.timeStamp-g.time)
    const blend=1-Math.exp(-dt/32)
    g.vx+=((e.clientX-g.x)*1000/dt-g.vx)*blend
    g.vy+=((e.clientY-g.y)*1000/dt-g.vy)*blend
    g.time=e.timeStamp
    g.x=e.clientX
    g.y=e.clientY
   }
   if(e.target.tagName!=='CANVAS'&&e.target.tagName!=='MAIN')return hide()
   b.x=e.clientX;b.y=e.clientY
   el.hidden=false
   el.style.transform='translate3d('+b.x+'px,'+b.y+'px,0) translate(-50%,-50%)'
  }
  function press(e){
   if(!e.isPrimary||e.button!==0||!['CANVAS','MAIN'].includes(e.target.tagName))return
   move(e)
   e.target.setPointerCapture(e.pointerId)
   b.press={id:e.pointerId,x:b.x,y:b.y,startX:b.x,startY:b.y,time:e.timeStamp,vx:0,vy:0}
   // Track brush movement even when the path should stay put.
   b.pinch=dragging?b.press:null
  }
  function release(e){
   const pinch=b.press
   if(pinch){
    if(e.pointerId!=null&&pinch.id!==e.pointerId)return
    if(e.type==='pointerup')move(e)
    else pinch.vx=pinch.vy=0
    b.press=null
    pinch.id=null
    pinch.released=performance.now()
   }
   if(e.pointerType!=='mouse'||e.type==='pointercancel')hide()
  }
  if(!dragging)b.pinch=null
  resize()
  // Include menus rendered outside main, but preserve native text editing.
  function preventSelection(e){
   if(!e.target.closest?.('.sentence input'))e.preventDefault()
  }
  const events={resize,pointermove:move,pointerdown:press,pointerup:release,pointercancel:release,blur:release,
   contextmenu:preventSelection,selectstart:preventSelection,dragstart:preventSelection}
  document.documentElement.addEventListener('pointerleave',hide)
  for(const [name,fn] of Object.entries(events))window.addEventListener(name,fn)
  return ()=>{
   document.documentElement.removeEventListener('pointerleave',hide)
   for(const [name,fn] of Object.entries(events))window.removeEventListener(name,fn)
  }
 },[radius,dragging])
 const current=layers.find(l=>l.id===active)
 const {font,speed,spacing,weight,scale,fg}=current
 const maxWeight=fonts[font].max
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(model))}catch{}},[model])
 function change(id,patch){
  save(m=>({...m,layers:m.layers.map(l=>l.id===id?{...l,...patch}:l)}))
 }
 const field=k=>v=>change(active,{[k]:v})
 function reorder(id,to){
  save(m=>{
   const next=m.layers.slice()
   const [item]=next.splice(next.findIndex(l=>l.id===id),1)
   next.splice(to,0,item)
   return {...m,layers:next}
  })
 }
 const visible=layers.filter(l=>l.visible)
 const requested=visible.reduce((sum,l)=>sum+l.scale/100,0)
 const [budget,setBudget]=useState(.24)
 const panel=useRef()
 const gear=useRef()
 function hideControls(event){
  const button=gear.current
  const from=event.currentTarget.getBoundingClientRect()
  const to=button.getBoundingClientRect()
  setHidden(true)
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  // The pill contracts from its right edge as it travels to the corner.
  const dx=from.right-to.right,dy=from.top-to.top
  button.animate([
   {transform:`translate(${dx}px,${dy}px)`,width:from.width+'px',backgroundColor:'#faf7efe6'},
   {transform:`translate(${dx*.4}px,${dy*.65}px)`,width:'48px',offset:.52},
   {transform:'translate(-3px,-4px)',width:'44px',offset:.84},
   {transform:'none',width:'44px'}
  ],{duration:560,easing:'cubic-bezier(.4,0,.18,1)'})
  button.querySelector('svg').animate([
   {opacity:0,transform:'scale(.3) rotate(-135deg)'},
   {opacity:1,transform:'scale(1.14) rotate(8deg)',offset:.76},
   {opacity:1,transform:'none'}
  ],{duration:470,delay:90,fill:'backwards',easing:'ease-out'})
 }
 useEffect(()=>{
  const resize=()=>{
   const shortSide=Math.min(innerWidth,innerHeight)
   // On phones the controls float over the lettering. Leave the center
   // open, but don't squeeze every ring into the narrow panel margins.
   if(shortSide<=560){
    setBudget(.385)
    return
   }
   const {width,height}=panel.current.getBoundingClientRect()
   setBudget(Math.max(.12,Math.min(innerWidth-width,innerHeight-height)/2/shortSide-.006))
  }
  const observer=new ResizeObserver(resize)
  observer.observe(panel.current)
  window.addEventListener('resize',resize)
  return ()=>{observer.disconnect();window.removeEventListener('resize',resize)}
 },[])
 // Fit the visible rows together without changing their relative sizes.
 const fit=visible.length===1?1:Math.min(1,(budget-.012)/(.132*requested))
 let inset=0
 const rings=visible.map(layer=>{
  const height=layer.scale/100*fit
  const ring=<Ring key={layer.id} cutout={cutout} brush={brush} layer={layer} inset={inset} scale={height/(1-2*inset)}/>
  inset+=height*.132
  return ring
 })
 return <main style={{backgroundColor:background}} className={bg==='Grainy paper'?'grain':''}>
 <meta name="theme-color" content={background}/>
 {rings}
 <Face model={model.face} visible={hidden} inset={inset}/>
 <button ref={gear} className="restore glass" aria-label="Show controls" onClick={()=>setHidden(false)}
  style={{visibility:hidden?'visible':'hidden'}}>
  <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none"
   stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
   <path d="M10 2h4l.7 2.7 1.7.7 2.4-1.4 2.8 2.8-1.4 2.4.7 1.7 2.1.6v3l-2.1.6-.7 1.7 1.4 2.4-2.8 2.8-2.4-1.4-1.7.7L14 24h-4l-.7-2.7-1.7-.7L5.2 22l-2.8-2.8 1.4-2.4-.7-1.7L1 14.5v-3l2.1-.6.7-1.7-1.4-2.4L5.2 4l2.4 1.4 1.7-.7Z" transform="translate(0 -1)"/>
   <circle cx="12" cy="12" r="3.5"/>
  </svg>
 </button>
 <div ref={outline} className="brush" hidden aria-hidden="true"/>
 <section ref={panel} inert={hidden} style={{visibility:hidden?'hidden':'visible'}}>
 <div className="panel-actions">
 <button className="glass" onClick={hideControls}>Hide controls</button>
 <button className="glass" role="switch" aria-label="Dragging" aria-checked={dragging}
  onClick={()=>save(m=>({...m,dragging:!dragging}))}>Dragging <i aria-hidden="true"/></button>
 </div>
 <Control label="Speed" name="Rotation speed" min={-2} max={2} step={.1} value={speed} change={field('speed')} unit="×"/>
 <Control label="Spacing" name="Letter spacing" min={-20} max={8} step={.5} value={spacing} change={field('spacing')} unit="%"/>
 <Control label="Boldness" min={400} max={maxWeight} step={10} value={weight} change={field('weight')}/>
 <Control label="Font size" min={20} max={250} value={scale} change={field('scale')} unit="%"/>
 <Control label="Radius" name="Global distortion radius" min={5} max={60} value={radius} change={radius=>save(m=>({...m,radius}))} unit="%"/>
 <div className="cutout"><span>Model</span>
 <Picker label="Model" items={{Brenda:3,Alice:0,Aiden:1,'Mint head':2}} value={model.face} set={face=>save(m=>({...m,face}))}/>
 </div>
 <div className="cutout"><span>Cutout</span>
 <Picker label="Cutout" items={cutouts} value={cutout} set={cutout=>save(m=>({...m,cutout}))}/>
 </div>
 <div className="row">
 <FontPicker active={active} layers={layers} ink={ink} reorder={reorder}
  set={active=>save(m=>({...m,active}))} change={change}/>
 <Sentence key={active} layer={current} change={patch=>change(active,patch)}/>
 <ColorPicker label="Background" items={paper} value={bg} set={bg=>save(m=>({...m,bg}))}/>
 <ColorPicker label="Text color" items={ink} value={fg} set={field('fg')}/>
 </div></section></main>
}
createRoot(document.querySelector('#root')).render(<App/>)
