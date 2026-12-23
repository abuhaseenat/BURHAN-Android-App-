const {chromium}=require('playwright');const {db}=require('/home/user/BURHAN-Android-App-/tools/design-tests/seed.js');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
await p.addInitScript(([d,t])=>{localStorage.setItem('burhanBusinessDB',JSON.stringify(d));localStorage.setItem('burhan_theme',t);},[db,process.argv[3]]);
await p.goto('file://'+process.argv[2]);await p.waitForTimeout(2500);
for(const s of process.argv[5].split('||WAIT||')){await p.evaluate(s);await p.waitForTimeout(700);}
const el=await p.$('#bzRep .bzr-chart');await el.scrollIntoViewIfNeeded();const bb=await el.boundingBox();await p.mouse.click(bb.x+bb.width*0.7,bb.y+bb.height*0.5);await p.waitForTimeout(300);
await p.screenshot({path:process.argv[4]});await b.close();})();
