const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db:db0}=require('./seed.js');const db=JSON.parse(JSON.stringify(db0));{const pad=x=>String(x).padStart(2,'0'),d=new Date(),k=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;db.productFinance={openingBalance:300000,movements:[]};db.posRecords=[{id:'pr1',date:k,opening:80000,added:0,withdrawn:0,closing:null}];db.chargingRecords=[];}
const IMG=require('path').resolve(__dirname,'../../assets/burhan-logo.png');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abu Haseenat',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};},[JSON.stringify(db),THEME||'']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)+' @ '+String(e.stack).split('\n').slice(1,4).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160));});
await p.goto("file://"+HTML);await p.waitForTimeout(4500);
const log=(...a)=>console.log(...a);
await p.evaluate(()=>{localStorage.setItem('burhan_hide_amounts','1');document.getElementById('bzEye')?.click();document.getElementById('bzEye')?.click();});
await p.evaluate(()=>{window.BURHAN_BANK.open();});await p.waitForTimeout(500);
await p.evaluate(()=>{document.querySelectorAll('#bzEye').forEach(()=>{});});
const r=await p.evaluate(()=>{const on=document.documentElement.classList.contains('bz-hide-amounts');window.BURHAN_HOME?.refresh?.();
 // tag everything again like the eye does
 const inp=document.getElementById('bzbAmt');const lab=inp.closest('label');
 return {on,labTag:lab.hasAttribute('data-bz-m'),filter:getComputedStyle(lab).filter,sel:getComputedStyle(inp).userSelect};});
await p.locator('#bzbAmt').click();await p.keyboard.type('5000');
const v=await p.evaluate(()=>document.getElementById('bzbAmt').value);
log(JSON.stringify(r),'typed',v);
const ok=r.on&&r.filter==='none'&&v.replace(/,/g,'')==='5000';log('hideamt',ok?'PASS':'FAIL');if(!ok)errs.unshift('hideamt FAIL');
console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
