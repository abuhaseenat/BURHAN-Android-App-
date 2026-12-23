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
const n0=await p.evaluate(()=>db.products.length);
await p.evaluate(()=>{window.BURHAN_HOME.product('add');});await p.waitForTimeout(700);
await p.evaluate(()=>{const st=window.BURHAN_PRODUCT_WIZARD.state();const w=st.slot[st.cur];w.name='';w.cost='4000';w.price='6500';w.qty='3';window.BURHAN_PRODUCT_WIZARD.render();});
for(let k=0;k<6;k++){const t=await p.locator('#bzAdd .bzx-main').innerText().catch(()=>'');await p.locator('#bzAdd .bzx-main').click().catch(()=>{});await p.waitForTimeout(500);if(/save|add product/i.test(t)&&k>0&&!(await p.locator('#bzAdd').count()))break;}
if(await p.locator('#bzAdd .bzx-main:not([disabled])').count())await p.locator('#bzAdd .bzx-main').click();await p.waitForTimeout(2500);log('toast',await p.evaluate(()=>[...document.querySelectorAll('.toast,#toast,[class*=toast]')].map(x=>x.innerText).join('|')));await p.screenshot({path:OUT+'/1-after.png'});
const r=await p.evaluate(n0=>{const x=db.products.slice(n0);return {added:x.length,names:x.map(z=>JSON.stringify(z.name)),qty:x.map(z=>z.qty),wizardOpen:!!document.querySelector('#bzAdd')};},n0);
log('result',JSON.stringify(r));
await p.evaluate(()=>{document.querySelectorAll('.bzk-back,#bzAdd').forEach(x=>x.remove());window.BURHAN_STOCK.open();});await p.waitForTimeout(1200);await p.screenshot({path:OUT+'/2-stock.png'});
await p.evaluate(()=>{document.querySelectorAll('.bzk-back').forEach(x=>x.remove());window.BURHAN_HOME.go&&window.BURHAN_HOME.go('sell');});await p.waitForTimeout(1200);await p.screenshot({path:OUT+'/3-sell.png'});
console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
