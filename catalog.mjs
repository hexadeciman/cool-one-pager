import fs from 'node:fs'
const ids=JSON.parse(fs.readFileSync('families.json'))
const fonts={}
let css=''
for(const id of ids){
 const dir='@fontsource-variable/'+id
 const file=dir+'/files/'+id+'-latin-wght-normal.woff2'
 if(!fs.existsSync('node_modules/'+file)){console.log(id,'missing');continue}
 const {family,variable:{wght}}=JSON.parse(fs.readFileSync('node_modules/'+dir+'/metadata.json'))
 if(+wght.max<900)throw Error(id)
 fonts[family]={id,max:+wght.max}
 css+='@font-face{font-family:"face-'+id+'";src:url("'+file+'");font-weight:'+wght.min+' '+wght.max+';font-display:swap}\n'
}
console.log(Object.keys(fonts).length)
fs.writeFileSync('fonts.json',JSON.stringify(fonts,null,2))
fs.writeFileSync('fonts.css',css)
