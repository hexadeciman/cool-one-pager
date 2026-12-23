import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2})
 page.on('pageerror',console.error)
 await page.goto(process.argv[2]||'http://localhost:5173/')
 await page.waitForSelector('canvas')
 await page.evaluate(([radius,cutout])=>{
  const key='rolling-layers-v1',state=JSON.parse(localStorage.getItem(key))
  state.radius=radius
  state.cutout=cutout
  state.layers.forEach(l=>{l.visible=true;l.speed=1})
  localStorage.setItem(key,JSON.stringify(state))
 },[Number(process.argv[3]||27),process.argv[4]])
 await page.reload()
 await page.waitForSelector('canvas:nth-child(8)')
 await page.mouse.move(700,26)
 await page.waitForTimeout(1200)
 console.log(await page.evaluate(async()=>{
  const next=()=>new Promise(requestAnimationFrame)
  const start=await next(),times=[]
  let prev=start
  const canvas=document.querySelector('canvas')
  while(prev-start<3000){
   const t=(prev-start)/1000
   canvas.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',
    clientX:720+620*Math.sin(t*4),clientY:115+92*Math.cos(t*7)}))
   const now=await next()
   times.push(now-prev)
   prev=now
  }
  return {ratio:canvas.width/canvas.clientWidth,fps:1000*times.length/(prev-start),p95:times.sort((a,b)=>a-b)[Math.floor(times.length*.95)]}
 }))
}finally{await browser.close()}
