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
const S=()=>p.evaluate(()=>({pos:ML._test.sourceBalance('pos'),loans:db.moneyLent.loans.length,reps:db.moneyLent.repayments.length,out:db.moneyLent.loans.reduce((s,l)=>s+ML._test.loanOutstanding(l),0)}));
await p.evaluate(()=>{window.burhanConfirm=async()=>true;if(!db.moneyLent?.borrowers?.length){ML._test.init();db.moneyLent.borrowers.push({id:'bA',name:'Test Person',phone:'',creditLots:[]});save();}});
const s0=await S();
// new loan of 20,000 from POS
await p.evaluate(()=>{const b=db.moneyLent.borrowers[0].id;ML.openLoan(b);document.getElementById('mlLoanAmount').value='20000';const r=document.querySelector('.ml-funding-row');r.querySelector('.ml-fsource').value='pos';r.querySelector('.ml-famount').value='20000';document.querySelector('#mlModal form').requestSubmit();});
await p.waitForTimeout(400);const s1=await S();
const L=await p.evaluate(()=>db.moneyLent.loans.at(-1).id);
// pay back 20,000
await p.evaluate(L=>{ML.openRepayment();document.getElementById('mlRepayLoan').value=L;ML.updateRepayPreview();document.getElementById('mlRepayAmount').value='20000';ML.updateRepayPreview();document.querySelector('#mlModal form').requestSubmit();},L);
await p.waitForTimeout(400);const s2=await S();
const R=await p.evaluate(()=>db.moneyLent.repayments.at(-1).id);
// open the payback in history and press Fix, change to 5,000
await p.evaluate(()=>{window.BURHAN_LENDING_V3.draw?.();});
const opened=await p.evaluate(R=>{const rows=history?null:null;return true;},R);
await p.evaluate(R=>window.BURHAN_LENDFIX.fix('repay',R),R);await p.waitForTimeout(300);
const fixForm=await p.evaluate(()=>({title:document.querySelector('#mlModal h3')?.textContent,amt:document.getElementById('mlRepayAmount')?.value,loan:document.getElementById('mlRepayLoan')?.value,alloc:[...document.querySelectorAll('.ml-repay-allocation')].map(x=>x.value)}));
await p.screenshot({path:OUT+'/1-fix-repay.png'});
// close without saving: nothing changes
await p.evaluate(()=>ML.closeModal());const s3=await S();
await p.evaluate(R=>window.BURHAN_LENDFIX.fix('repay',R),R);await p.waitForTimeout(200);
await p.evaluate(()=>{document.getElementById('mlRepayAmount').value='5000';document.getElementById('mlRepayAmount').dispatchEvent(new Event('input'));});await p.waitForTimeout(100);
const alloc2=await p.evaluate(()=>[...document.querySelectorAll('.ml-repay-allocation')].map(x=>x.value));
await p.evaluate(()=>document.querySelector('#mlModal form').requestSubmit());await p.waitForTimeout(400);const s4=await S();
const rep=await p.evaluate(()=>db.moneyLent.repayments.at(-1));
// loan cannot be deleted while it has a payback
const block=await p.evaluate(L=>window.BURHAN_LENDFIX.blocker('loan',L),L);
// delete the payback, then fix the loan to 15,000, then delete it
await p.evaluate(id=>window.BURHAN_LENDFIX.del('repay',id),rep.id);await p.waitForTimeout(300);const s5=await S();
await p.evaluate(L=>window.BURHAN_LENDFIX.fix('loan',L),L);await p.waitForTimeout(200);
const lf=await p.evaluate(()=>({amt:document.getElementById('mlLoanAmount').value,src:document.querySelector('.ml-fsource').value,fa:document.querySelector('.ml-famount').value}));
await p.screenshot({path:OUT+'/2-fix-loan.png'});
await p.evaluate(()=>{document.getElementById('mlLoanAmount').value='15000';document.querySelector('.ml-famount').value='15000';document.querySelector('#mlModal form').requestSubmit();});await p.waitForTimeout(400);const s6=await S();
const L2=await p.evaluate(()=>db.moneyLent.loans.at(-1).id);
await p.evaluate(L=>window.BURHAN_LENDFIX.del('loan',L),L2);await p.waitForTimeout(300);const s7=await S();
// record window shows the buttons
await p.evaluate(()=>{ML.openLoan(db.moneyLent.borrowers[0].id);document.getElementById('mlLoanAmount').value='1000';const r=document.querySelector('.ml-funding-row');r.querySelector('.ml-fsource').value='pos';r.querySelector('.ml-famount').value='1000';document.querySelector('#mlModal form').requestSubmit();});
await p.waitForTimeout(300);
await p.evaluate(()=>{window.BURHAN_HOME?.go?.('lending');});await p.waitForTimeout(800);
const btns=await p.evaluate(async()=>{const tab=[...document.querySelectorAll('button,[role=tab]')].find(b=>/^History$/i.test(b.textContent.trim()));tab?.click();await new Promise(r=>setTimeout(r,500));const row=document.querySelector('.bzl-hrow');row?.click();await new Promise(r=>setTimeout(r,400));return {row:!!row,fix:!!document.querySelector('#bzlRec [data-fix]'),del:!!document.querySelector('#bzlRec [data-del]')};});
await p.screenshot({path:OUT+'/3-record.png'});
const ok=s1.pos===s0.pos-20000&&s2.pos===s1.pos+20000&&s3.pos===s2.pos&&s3.reps===s2.reps&&s4.reps===s2.reps&&s4.pos===s1.pos+5000&&rep.received===5000&&!!block&&s5.pos===s1.pos&&s5.reps===s1.reps&&lf.amt.replace(/,/g,'')==='20000'&&lf.src==='pos'&&s6.pos===s0.pos-15000&&s6.loans===s1.loans&&s7.pos===s0.pos&&s7.loans===s0.loans&&fixForm.amt.replace(/,/g,'')==='20000'&&fixForm.loan===L&&btns.fix&&btns.del;
log('states',JSON.stringify({s0,s1,s2,s3,s4,s5,s6,s7}));log('fixForm',JSON.stringify(fixForm),'alloc2',JSON.stringify(alloc2),'lf',JSON.stringify(lf),'block',block,'btns',JSON.stringify(btns));
log('lendfix',ok?'PASS':'FAIL');
if(!ok)errs.unshift('lendfix FAIL');console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
