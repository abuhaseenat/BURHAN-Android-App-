// usage: node views.js <htmlpath> <outdir> [theme]
const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db}=require('./seed.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abu Haseenat',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};},[JSON.stringify(db),THEME||'']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));
await p.goto('file://'+HTML);await p.waitForTimeout(4500);
// skip intro/lock overlays
const ids=await p.evaluate(()=>[...document.querySelectorAll('section.view')].map(s=>s.id).filter(Boolean));
console.log('views',ids.join(','));
for(const id of ids){
  await p.evaluate(id=>{try{window.showTab&&window.showTab(id)}catch(e){};const all=[...document.querySelectorAll('section.view')];if(document.getElementById(id).classList.contains('hidden')){all.forEach(s=>s.classList.add('hidden'));document.getElementById(id).classList.remove('hidden');}window.scrollTo(0,0)},id);
  await p.waitForTimeout(700);
  await p.screenshot({path:`${OUT}/${id}.png`,fullPage:true});
}
console.log('errors',errs.slice(0,10));await b.close();})();
