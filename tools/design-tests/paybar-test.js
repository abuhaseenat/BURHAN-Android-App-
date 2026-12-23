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
const vis=()=>p.evaluate(()=>{const b=document.querySelector('.bzx-paybar');if(!b)return 'none';const r=b.getBoundingClientRect();return getComputedStyle(b).display!=='none'&&r.height>0&&r.bottom<=innerHeight+1?'shown':'hidden';});
await p.evaluate(()=>window.BURHAN_SALE.open());await p.waitForTimeout(800);
await p.evaluate(()=>{const pr=db.products.find(x=>x.id==='p1');window.BURHAN_SALE._test.addToCart('p1',(pr.variants||[])[0]?.id||null,1);});await p.waitForTimeout(400);
await p.evaluate(()=>document.querySelector('#bzxCartBar [data-a=checkout]')?.click());await p.waitForTimeout(700);
const a=await vis();
await p.focus('#bzxPhone');await p.setViewportSize({width:390,height:470});await p.waitForTimeout(400);const b2=await vis();   // keyboard up
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);const c=await vis();                                  // keyboard closed by Back, box still focused
const still=await p.evaluate(()=>document.activeElement?.id);
await p.setViewportSize({width:390,height:470});await p.waitForTimeout(400);const d=await vis();                                  // keyboard again
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
await p.focus('#bzxCust');await p.waitForTimeout(1200);const e=await vis();                                                       // phone with no resize: bar back after a moment
const r={a,b2,c,still,d,e};log(JSON.stringify(r));
const ok=a==='shown'&&b2==='hidden'&&c==='shown'&&still==='bzxPhone'&&d==='hidden'&&e==='shown';
log('paybar',ok?'PASS':'FAIL');if(!ok)errs.unshift('paybar FAIL');console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
