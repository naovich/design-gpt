const {chromium}=require('playwright-core')
;(async()=>{let b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});try{let p=await b.newPage({viewport:{width:840,height:830}});p.on('pageerror',console.log);await p.goto('file://'+process.cwd()+'/index.html');await p.waitForTimeout(500);await p.click('[data-tab=free]');await p.evaluate(()=>{let i=document.querySelector('input');i.value=0;i.dispatchEvent(new Event('input'))});await p.waitForTimeout(400)
let snap=async n=>{await p.waitForTimeout(280);await p.screenshot({path:'/tmp/v'+n+'.jpg',quality:94})}
let drag=async(x,y,button)=>{await p.mouse.move(400,370);await p.mouse.down({button});await p.mouse.move(x, y,{steps:2});await p.mouse.up({button})}
await drag(400,492,'right');await p.mouse.wheel(0,-920);await snap('head');await drag(320,370,'left');await snap('quarter');await drag(313,370,'left');await snap('side');await drag(243,370,'left');await snap('back')
}finally{await b.close()}})()
