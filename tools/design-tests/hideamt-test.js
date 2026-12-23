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
await p.evaluate(()=>window.BURHAN_HOME.go('home'));await p.waitForTimeout(600);
const before=await p.evaluate(()=>document.body.innerText.match(/₦\s?\d[\d,]*/g)?.length||0);
await p.evaluate(()=>document.getElementById('bzEye').click());await p.waitForTimeout(400);
const hid=await p.evaluate(()=>({left:(document.body.innerText.match(/₦\s?\d[\d,]*/g)||[]).slice(0,5),stars:(document.body.innerText.match(/₦\*{4}/g)||[]).length}));
await p.screenshot({path:process.argv[3]+'/home-hidden.png'});
await p.evaluate(()=>{window.BURHAN_BANK.open();});await p.waitForTimeout(500);
const lab=await p.evaluate(()=>document.getElementById('bzbAmt').closest('label').textContent.trim().slice(0,20));
await p.locator('#bzbAmt').click();await p.keyboard.type('5000');
const v=await p.evaluate(()=>document.getElementById('bzbAmt').value);
await p.screenshot({path:process.argv[3]+'/move-hidden.png'});
await p.evaluate(()=>{document.querySelector('#bzBankMove .bzd-x').click();});await p.waitForTimeout(400);
await p.evaluate(()=>document.getElementById('bzEye').click());await p.waitForTimeout(400);
const after=await p.evaluate(()=>({nums:document.body.innerText.match(/₦\s?\d[\d,]*/g)?.length||0,stars:(document.body.innerText.match(/₦\*{4}/g)||[]).length}));
log(JSON.stringify({before,hid,lab,v,after}));
const ok=before>3&&hid.left.length===0&&hid.stars>3&&v.replace(/,/g,'')==='5000'&&after.stars===0&&after.nums>=before;
log('hideamt',ok?'PASS':'FAIL');if(!ok)errs.unshift('hideamt FAIL');
// a real phone (no webdriver) opens with amounts hidden
{const p2=await ctx.newPage();await p2.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});localStorage.setItem('burhan_hide_amounts','0');});
 await p2.goto(p.url());await p2.waitForTimeout(3500);const h=await p2.evaluate(()=>localStorage.getItem('burhan_hide_amounts'));log('first open hidden',h);if(h!=='1')errs.unshift('hidden at open FAIL');await p2.close();}
console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
