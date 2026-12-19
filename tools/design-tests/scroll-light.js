const {chromium}=require('playwright');const {db}=require('./seed.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d])=>{localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};},[JSON.stringify(db)]);
const p=await ctx.newPage();await p.goto('file://'+process.argv[2]);await p.waitForTimeout(5000);
await p.waitForTimeout(1500);
const st=()=>p.evaluate(()=>{const a=document.getAnimations().filter(x=>x.animationName==='bzSpin');return {total:a.length,running:a.filter(x=>x.playState==='running').length,paused:a.filter(x=>x.playState==='paused').length};});
console.log('top',JSON.stringify(await st()));
await p.evaluate(()=>{window.__c=0;document.addEventListener('animationstart',e=>{if(e.animationName==='bzSpin')window.__c++;},true);document.addEventListener('animationcancel',e=>{if(e.animationName==='bzSpin')window.__c++;},true);});
for(let y=0;y<2400;y+=200){await p.mouse.wheel(0,200);await p.waitForTimeout(120);}
await p.waitForTimeout(500);console.log('bottom',JSON.stringify(await st()),'spin starts/cancels while scrolling',await p.evaluate(()=>window.__c));
await p.screenshot({path:process.argv[3]+'/sc.png'});
await b.close();})();
