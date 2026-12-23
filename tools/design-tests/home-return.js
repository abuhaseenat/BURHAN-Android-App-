const {chromium}=require('playwright');const {db}=require('./seed.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d])=>{localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};},[JSON.stringify(db)]);
const p=await ctx.newPage();await p.goto('file://'+process.argv[2]);await p.waitForTimeout(5000);
for(const nav of ['stock','money','sell','reports']){
 await p.evaluate(n=>document.querySelector(`[data-nav="${n}"]`).click(),nav);await p.waitForTimeout(1500);
 await p.evaluate(()=>{window.__w=[];window.__mo=new MutationObserver(ms=>ms.forEach(m=>{const el=m.target.nodeType===1?m.target:m.target.parentElement;if(!el?.closest?.('#bzHome'))return;window.__w.push(m.type+':'+(m.attributeName||'')+':'+(el.id||String(el.className).slice(0,25)));}));window.__mo.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
  window.__an=[];document.addEventListener('animationstart',e=>{if(e.target.closest?.('#bzHome')||e.target.closest?.('section.view'))window.__an.push(e.animationName+'@'+(e.target.id||String(e.target.className).slice(0,22)));},{capture:true});
  window.__tr=[];document.addEventListener('transitionstart',e=>{window.__tr.push(e.propertyName+'@'+(e.target.id||String(e.target.className).slice(0,22)));},{capture:true});});
 await p.evaluate(()=>document.querySelector('[data-nav="home"]').click());await p.waitForTimeout(1500);
 const r=await p.evaluate(()=>{window.__mo.disconnect();const c=a=>{const m={};a.forEach(x=>m[x]=(m[x]||0)+1);return Object.entries(m).map(([k,v])=>k+(v>1?'×'+v:'')).slice(0,25).join(' , ');};return {mut:c(window.__w),anim:c(window.__an),tr:c(window.__tr)};});
 console.log('== from',nav);console.log(JSON.stringify(r,null,1));
}
await b.close();})();
