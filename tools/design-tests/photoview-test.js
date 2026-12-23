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
const seen=()=>p.evaluate(()=>{const v=document.getElementById('bzPhotoFull');const r={open:!!v,imgs:v?v.querySelectorAll('img').length:0,ok:v?[...v.querySelectorAll('img')].every(i=>i.naturalWidth>0):false};v?.remove();return r;});
// 1. stock card photo
await p.evaluate(()=>{window.BURHAN_STOCK.open();});await p.waitForTimeout(1200);
await p.evaluate(()=>document.querySelector('.bzs-card[data-id="p1"] .bzs-photo')?.click());await p.waitForTimeout(400);
await p.screenshot({path:OUT+'/1-stock.png'});const a=await seen();
// 2. old product information photo (viewProductImage)
await p.evaluate(()=>window.viewProductImage('p1'));await p.waitForTimeout(300);const b2=await seen();
// 3. checkout cart thumbnail
await p.evaluate(()=>{document.querySelectorAll('#inventoryModalRoot').forEach(x=>x.remove());window.BURHAN_SALE.open();});await p.waitForTimeout(900);
await p.evaluate(()=>{const pr=db.products.find(x=>x.id==='p1');window.BURHAN_SALE._test.addToCart('p1',(pr.variants||[])[0]?.id||null,1);});await p.waitForTimeout(500);await p.evaluate(()=>document.querySelector('#bzxCartBar [data-a=checkout]')?.click());await p.waitForTimeout(800);
const hasThumb=await p.evaluate(()=>!!document.querySelector('.bzx-item .bzx-ithumb img'));log('dbg',await p.evaluate(()=>[cart.length,!!document.getElementById('bzSale'),document.getElementById('bzSale')?.className,!!document.getElementById('bzxCartBar'),document.querySelectorAll('.bzx-item').length,document.querySelector('.bzx-item .bzx-ithumb')?.innerHTML.slice(0,80)]));
await p.evaluate(()=>document.querySelector('.bzx-item .bzx-ithumb')?.click());await p.waitForTimeout(400);
await p.screenshot({path:OUT+'/2-cart.png'});
// zoom on/off
const z=await p.evaluate(async()=>{const v=document.getElementById('bzPhotoFull');if(!v)return null;v.querySelector('.bzpv-zoom').click();await new Promise(r=>setTimeout(r,150));const on=!!v.querySelector('.bzpv-page.zoom');v.querySelector('.bzpv-zoom').click();const off=!v.querySelector('.bzpv-page.zoom');return on&&off;});
const c=await seen();
const ok=a.open&&a.ok&&b2.open&&hasThumb&&c.open&&c.ok&&z===true;
log('photoview',JSON.stringify({a,b2,hasThumb,c,z}),ok?'PASS':'FAIL');
if(!ok)errs.unshift('photoview FAIL');console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
