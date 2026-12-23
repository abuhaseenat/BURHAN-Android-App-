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
const home=async()=>{await p.evaluate(()=>window.BURHAN_HOME.go('home'));await p.waitForTimeout(900);};
const read=()=>p.evaluate(()=>{const f=q=>{const c=document.querySelector(q);return c?{stars:/₦\*{4}/.test(c.textContent),nums:/₦\s?\d/.test(c.textContent),eye:!!c.querySelector('.bz-eyein')}:null;};return {hero:f('#bzHome .bzh-hero'),lent:f('#bzHome [data-bzh=lent]'),credit:f('#bzHome [data-bzh=credit]')};});
const tap=async q=>{await p.evaluate(q=>document.querySelector(q+' .bz-eyein').click(),q);await p.waitForTimeout(500);};
const reopen=async()=>{await p.waitForTimeout(2500);await p.reload();await p.waitForTimeout(4500);await home();};
await home();const open0=await read();
await tap('#bzHome [data-bzh=credit]');const one=await read();
const windows=await p.evaluate(()=>document.querySelectorAll('.bzk-back').length);
await p.screenshot({path:OUT+'/one-hidden.png',fullPage:true});
await reopen();const again=await read();
await tap('#bzHome [data-bzh=credit]');await reopen();const back=await read();
// one eye for the same money: Home and the business page follow each other, both ways
const PAGES=[['pos','posOverview','[data-card=pos]'],['charging','chargingOverview','[data-card=charging]'],['products','productOverview','[data-card=products]'],['expenses','expenses','[data-card=expenses]'],['lent','moneyLent','[data-bzh=lent]'],['credit','creditOverview','[data-bzh=credit]']];
const go=async v=>{await p.evaluate(v=>window.BURHAN_HOME.go(v),v);await p.waitForTimeout(1200);};
const state=q=>p.evaluate(q=>{const c=[...document.querySelectorAll(q)].find(e=>e.offsetParent!==null);return c?{stars:/₦\*{4}/.test(c.textContent),nums:/₦\s?\d/.test(c.textContent),eye:!!c.querySelector('.bz-eyein')}:null;},q);
const sync={};
for(const [n,view,hq] of PAGES){
 const h='#bzHome '+hq,inner='#'+view+' .bz3-hero';
 await home();await tap(h);await go(view);const a=await state(inner);
 await tap(inner);await home();const b=await state(h);
 await go(view);await tap(inner);await home();const c=await state(h);
 await tap(h);await go(view);const d=await state(inner);
 sync[n]=!!(a&&a.stars&&!a.nums&&b&&b.nums&&!b.stars&&c&&c.stars&&d&&d.nums&&!d.stars);
 if(!sync[n])errs.unshift('hideamt sync FAIL '+n+' '+JSON.stringify({a,b,c,d}));
}
log(JSON.stringify({open0,one,windows,again,back,sync}));
const shown=c=>c&&c.eye&&c.nums&&!c.stars,gone=c=>c&&c.eye&&c.stars&&!c.nums;
const ok=shown(open0.hero)&&shown(open0.credit)&&gone(one.credit)&&shown(one.hero)&&shown(one.lent)&&windows===0&&gone(again.credit)&&shown(again.hero)&&shown(back.credit);
log('hideamt',ok?'PASS':'FAIL');if(!ok)errs.unshift('hideamt FAIL');
console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
