const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db:db0}=require('./seed.js');const db=JSON.parse(JSON.stringify(db0));db.moneyLent=Object.assign({},db.moneyLent||{},{borrowers:[{id:'b1',name:'Musa Bello',creditLots:[]}],loans:[{id:'l1',borrowerId:'b1',date:'2026-12-10',amount:30000,funding:[{sourceKey:'pos',amount:20000},{sourceKey:'personal',amount:10000}]}],repayments:[]});{const pad=x=>String(x).padStart(2,'0'),d=new Date(),k=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;db.productFinance={openingBalance:300000,movements:[]};db.posRecords=[{id:'pr1',date:k,opening:80000,added:0,withdrawn:0,closing:null}];db.chargingRecords=[];}
const IMG=require('path').resolve(__dirname,'../../assets/burhan-logo.png');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abu Haseenat',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};},[JSON.stringify(db),THEME||'']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)+' @ '+String(e.stack).split('\n').slice(1,4).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160));});
await p.goto("file://"+HTML);await p.waitForTimeout(4500);
const log=(...a)=>console.log(...a);const O=process.argv[3];
log('calc',JSON.stringify(await p.evaluate(()=>window.BURHAN_WORTH.calc())));
await p.evaluate(()=>window.BURHAN_HOME.go('home'));await p.waitForTimeout(1200);
const hc=p.locator('#bzHome .bzw-home');log('home card',await hc.count());await hc.scrollIntoViewIfNeeded();await p.waitForTimeout(500);await p.screenshot({path:O+'/1-home.png'});
await hc.click();await p.waitForTimeout(600);await p.screenshot({path:O+'/2-sheet.png'});
await p.locator('#bzWorth [data-w="close"]').first().click();await p.waitForTimeout(400);
for(const [k,r] of [['pos','posOverview'],['charging','chargingOverview'],['products','productOverview']]){await p.evaluate(r=>window.BURHAN_HOME.go(r),r);await p.waitForTimeout(1200);const c=await p.locator(`.bzw-line[data-worth="${k}"]:visible`).count();log(k,'line',c);if(c){await p.locator(`.bzw-line[data-worth="${k}"]:visible`).first().scrollIntoViewIfNeeded();await p.screenshot({path:O+'/3-'+k+'.png'});}}
await p.locator('.bzw-line[data-worth="pos"]').first().click().catch(()=>{});
console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
