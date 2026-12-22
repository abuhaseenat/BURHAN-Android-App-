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
// The cloud refuses the sale: the shop must go back, and nothing may be sent to the cloud (before APK 423 it sent "+1 stock").
const r=await p.evaluate(async()=>{
 const pr=db.products.find(x=>!(x.variants||[]).length&&x.qty>2)||db.products.find(x=>x.qty>2);
 window.BURHAN_RECORD_SYNC={...(window.BURHAN_RECORD_SYNC||{}),run:async()=>({})};
 const chain={select(){return this},eq(){return this},maybeSingle:async()=>({data:null,error:null})};
 window.BURHAN_SUPABASE={auth:{getSession:async()=>({data:{session:{}}})},from:()=>chain};
 const Q=window.BURHAN_SYNC_QUEUE;Q.discardOperations((Q.getState().operations||[]).map(o=>o.operation_id));
 const gs=Q.getState.bind(Q),acc=window.BURHAN_ACCESS;window.BURHAN_SYNC_QUEUE={...Q,getState:()=>({...gs(),bootstrappedBusinessId:acc.businessId,bootstrapIncomplete:false,needsRebase:false,
  permissionFingerprint:JSON.stringify({role:acc.role||'',permissions:Object.keys(acc.permissions||{}).sort().map(k=>[k,acc.permissions[k]===true])})})};
 window.BURHAN_SUPABASE.auth={getSession:async()=>({data:{session:{}}})};
 const q0=(Q.getState().operations||[]).length;
 const v=(pr.variants||[]).find(x=>x.qty>0);
 cart.length=0;cart.push({productId:pr.id,variantId:v?v.id:null,variantLabel:'',name:pr.name,photo:'',qty:1,unitPrice:Number(pr.price),unitCost:Number(pr.cost),isSupplierSourced:false,supplierName:'',recordPurchaseExpense:false,discount:0});
 document.getElementById('salePayment').value='Cash';document.getElementById('salePaid').value=String(pr.price);
 const qty0=pr.qty,vq0=v?v.qty:null,sales0=db.sales.length;
 await completeSale(true);await new Promise(r=>setTimeout(r,800));
 const p2=db.products.find(x=>x.id===pr.id),v2=v?(p2.variants||[]).find(x=>x.id===v.id):null;
 const ops=(window.BURHAN_SYNC_QUEUE.getState().operations||[]);
 return {toast:document.getElementById('toast')?.textContent,qty0,qty:p2.qty,vq0,vq:v2?v2.qty:null,sales:[sales0,db.sales.length],q0,q:ops.length,tables:ops.map(o=>o.table_name+':'+o.operation)};
});
log(JSON.stringify(r));
if(!/could not commit/.test(r.toast||''))errs.push('no refusal toast: '+r.toast);
if(r.qty!==r.qty0||r.vq!==r.vq0)errs.push('stock not restored');
if(r.sales[0]!==r.sales[1])errs.push('sale left behind');
if(r.q!==r.q0)errs.push('restore was queued for the cloud: '+r.tables.join(','));
console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
