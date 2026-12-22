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
await p.evaluate(()=>{window.burhanConfirm=async()=>true;});
const r=await p.evaluate(async()=>{
 const pr=db.products.find(x=>x.id==='p1');const v=(pr.variants||[]).find(x=>Number(x.qty)>=2)||null;
 const q0=pr.qty,vq0=v?v.qty:null;
 if(v)v.qty-=2;pr.qty-=2;
 db.sales.unshift({id:'RT-1',date:new Date().toISOString(),items:[{productId:pr.id,variantId:v?v.id:null,variantLabel:v?[v.color,v.size].filter(Boolean).join(' / '):'',name:pr.name,qty:2,unitPrice:Number(pr.price),unitCost:Number(pr.cost),discount:0}],subtotal:2*pr.price,discount:1000,total:2*pr.price-1000,paid:2*pr.price-1000,balance:0,method:'Cash',customer:'',grossProfit:2*(pr.price-pr.cost)-1000,cancelled:false,performedByUserId:'u1'});save();
 const qSold=pr.qty;
 const s=db.sales[0];const total0=s.total,pf0=(db.productFinance.movements||[]).length;
 window.showReceiptModal(s.id);await new Promise(r=>setTimeout(r,300));
 const btn=!!document.querySelector('#saleReceiptModal [data-r="return"]');
 document.querySelector('#saleReceiptModal [data-r="return"]')?.click();await new Promise(r=>setTimeout(r,300));
 const sheet=!!document.getElementById('bzReturn');
 document.querySelector('#bzReturn [data-rt="plus"]')?.click();
 const shown=document.querySelector('#bzReturn .bzrt-give strong')?.textContent;
 document.querySelector('#bzReturn [data-rt="save"]')?.click();await new Promise(r=>setTimeout(r,600));
 const a={total:s.total,paid:s.paid,items:s.items.map(i=>i.qty),qty:pr.qty,vqty:v?v.qty:null,refund:(db.productFinance.movements||[]).filter(m=>m.type==='sale_refund').map(m=>m.amount),rets:(s.returns||[]).length};
 // receipt shows the return
 window.showReceiptModal(s.id);await new Promise(r=>setTimeout(r,300));
 const rcpt={state:document.querySelector('#saleReceiptModal .bzrc-state')?.textContent,rets:!!document.querySelector('#saleReceiptModal .bzrc-rets')};
 window.BURHAN_RETURN.open(s.id);await new Promise(r=>setTimeout(r,200));
 document.querySelector('#bzReturn [data-rt="all"]')?.click();document.querySelector('#bzReturn [data-rt="save"]')?.click();await new Promise(r=>setTimeout(r,600));
 const b={cancelled:s.cancelled,paid:s.paid,qty:pr.qty,vqty:v?v.qty:null,refund:(db.productFinance.movements||[]).filter(m=>m.type==='sale_refund').map(m=>m.amount)};
 // staff: someone else's sale is refused, own sale only full cancel
 const acc=window.BURHAN_ACCESS;window.BURHAN_ACCESS={...acc,role:'staff',userId:'staff1',permissions:{'sales.update':true}};
 const other={id:'x1',items:[{productId:'p1',qty:1,unitPrice:100}],total:100,paid:100,balance:0,performedByUserId:'u1'};
 const staffOther=window.BURHAN_RETURN.blocker(other);
 const own={...other,performedByUserId:'staff1'};const staffOwn=window.BURHAN_RETURN.blocker(own);
 window.BURHAN_ACCESS=acc;
 return {qSold,q0,vq0,total0,btn,sheet,shown,a,rcpt,b,staffOther,staffOwn,price:pr.price};
});
log(JSON.stringify(r));
const ok=r.btn&&r.sheet&&r.a.total===r.total0/2&&r.a.items[0]===1&&r.a.qty===r.q0-1&&r.qSold===r.q0-2&&(r.vq0===null||r.a.vqty===r.vq0-1)&&r.a.refund[0]===-(r.total0/2)&&r.a.rets===1&&r.rcpt.state==='Part returned'&&r.rcpt.rets&&r.b.cancelled===true&&r.b.qty===r.q0&&(r.vq0===null||r.b.vqty===r.vq0)&&r.b.paid===0&&!!r.staffOther&&r.staffOwn==='';
log('return',ok?'PASS':'FAIL');
await p.screenshot({path:OUT+'/return.png'});
if(!ok)errs.unshift('return FAIL');console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
