const fs=require('fs'),{chromium}=require('playwright-core')
process.chdir(__dirname)
const source=fs.readFileSync('../main.js','utf8')
const extract=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))
const code=extract('let seed','V = (...a)').trim().slice(0,-1)+';'+extract('function china','let glaze')+
`function canvas(w,h,draw){let c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d"),w,h);return c.toDataURL().split(",")[1]}
for(let i=0;i<1024*1024;i++)rand();
let vase=canvas(4096,2048,china);`+extract('let citrus =','let half =')+extract('let A = [','flowerData.forEach')+'return {vase,citrus,flowerData}'
;(async()=>{let b=await chromium.launch({channel:'chrome'})
try{let p=await b.newPage();let data=await p.evaluate(new Function(code))
for(let k of ['vase','citrus'])fs.writeFileSync(k+'.png',Buffer.from(data[k],'base64'))
fs.writeFileSync('ramures.json',JSON.stringify(data.flowerData))}finally{await b.close()}})()
