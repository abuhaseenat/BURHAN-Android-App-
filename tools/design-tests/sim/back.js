// Android Back-button simulator.
// node back.js <html> <scenario.js> [theme] [role]
// scenario.js exports an array of steps: "js string" (run in page), {back:N}, {shot:'file.png'}, {wait:ms}, {log:'label'}
// Needs www/android-shell.bundle.js built with stubs.js (window.__nativeBack = the Back handler).
const {chromium}=require('playwright');
const {db}=require('/home/user/BURHAN-Android-App-/tools/design-tests/seed.js');
const [,,HTML,SCEN,THEME,ROLE]=process.argv;
const steps=require(require('path').resolve(SCEN));
const STATE=()=>{
 const vis=el=>{const r=el.getBoundingClientRect();const c=getComputedStyle(el);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden'&&+c.opacity>0.05;};
 const views=[...document.querySelectorAll('main .view, .view')].filter(v=>!v.classList.contains('hidden')&&vis(v)).map(v=>v.id);
 const ov=[...document.body.querySelectorAll('*')].filter(el=>{const c=getComputedStyle(el);if(c.position!=='fixed'||!vis(el))return false;const r=el.getBoundingClientRect();return r.width>=innerWidth*0.6&&r.height>=innerHeight*0.3&&!el.parentElement.closest('[style*="fixed"]');}).map(el=>el.id||('.'+String(el.className).split(' ')[0]));
 const ws=window.BURHAN_PRODUCT_WORKSPACE_V4;
 const at=[...document.querySelectorAll('.view:not(.hidden) [class*="tabs"] > .active, .view:not(.hidden) [class*="tabs"] > .on')].map(b=>b.textContent.trim().slice(0,10)).join('/');return {views:views.join(','),at,tab:ws?.activeTab,ml:window.ML?.activeTab,ov:ov.join(' '),exit:!!document.getElementById('burhanExitDialog')};
};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36'});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t,role])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abdulsalim',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:role||'owner',permissions:role==='staff'?{'sales.create':true,'products.read':true,'pos.write':true,'charging.write':true}:{}};},[JSON.stringify(db),THEME||'night',ROLE]);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
await p.goto('file://'+HTML);await p.waitForTimeout(4000);
const st=async l=>console.log((l||'').padEnd(14),JSON.stringify(await p.evaluate(STATE)));
await st('start');
for(const s of steps){
 if(typeof s==='string'){const r=await p.evaluate(s).catch(e=>'ERR '+e.message.slice(0,150));if(r!==undefined)console.log('  eval:',typeof r==='string'?r:JSON.stringify(r));await p.waitForTimeout(700);await st('after do');}
 else if(s.back){for(let i=0;i<s.back;i++){await p.evaluate(()=>{window.__nativeBack&&window.__nativeBack({canGoBack:false});document.dispatchEvent(new Event('backbutton'));});await p.waitForTimeout(600);await st('  back');}}
 else if(s.shot){await p.screenshot({path:s.shot});}
 else if(s.wait){await p.waitForTimeout(s.wait);}
 else if(s.log){console.log('== '+s.log);}
}
console.log('errors',errs.slice(0,8));await b.close();})();
