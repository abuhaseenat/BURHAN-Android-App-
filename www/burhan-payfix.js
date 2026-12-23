/* BURHAN: fix or delete a customer's credit payment (owner only).
 * A payment lives in debt.payments; the sale keeps paid/balance too, and products money got the amount
 * ('credit_repayment'). Fixing changes the amount/method; deleting removes it. Both keep debt, sale and
 * products money in step (a 'credit_payment_fix' movement for the difference). The cloud gets the debt
 * with its full payments list (a removed payment is deleted there) and the sale's new paid/balance.
 */
(function(){
 'use strict';
 if(window.BURHAN_PAYFIX)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round((x+Number.EPSILON)*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const toast=m=>window.toast?window.toast(m):alert(m);
 const isOwner=()=>(window.BURHAN_ACCESS||{}).role==='owner';
 const METHODS=['Cash','Transfer / OPay','POS'];
 function find(debtId,payId){const d=(DB().debts||[]).find(x=>String(x.id)===String(debtId));const p=d&&(d.payments||[]).find(x=>String(x.id)===String(payId));return {d,p};}
 function canEdit(){return isOwner();}

 /** Apply a change: amount 0 = delete. Returns '' or a reason it was refused. */
 function apply(debtId,payId,amount,method){
  if(!canEdit())return 'Only the owner can change payments.';
  const {d,p}=find(debtId,payId);if(!d||!p)return 'This payment is no longer here.';
  const old=n(p.amount),a=n(amount);
  if(a<0)return 'The amount cannot be below zero.';
  const max=n(d.balance)+old;if(a>max)return `The most this payment can be is ${cash(max)}.`;
  const delta=a-old;
  const s=(DB().sales||[]).find(x=>String(x.id)===String(d.saleId));
  const snap=JSON.stringify({d,s:s||null,pf:DB().productFinance||null});
  try{
   if(a===0)d.payments=d.payments.filter(x=>x!==p);else{p.amount=a;if(method)p.method=method;p.fixedAt=new Date().toISOString();}
   d.paid=n(n(d.paid)+delta);d.balance=n(Math.max(0,n(d.balance)-delta));d.updatedAt=new Date().toISOString();
   if(s){s.paid=n(n(s.paid)+delta);s.balance=n(Math.max(0,n(s.balance)-delta));}
   if(delta)window.BURHAN_addProductMoneyMovement?.(delta,'credit_payment_fix',`${a===0?'Credit payment deleted':'Credit payment fixed'} · ${d.customer||'Customer'} · ${cash(old)} → ${cash(a)}`,`${p.id}-fix-${Date.now()}`);
   if(window.save?.()===false)throw new Error('save failed');
  }catch(e){
   const b=JSON.parse(snap);
   const back=()=>{Object.keys(d).forEach(k=>delete d[k]);Object.assign(d,b.d);if(s&&b.s){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,b.s);}if(b.pf)DB().productFinance=b.pf;};
   if(typeof window.burhanRestoreQuietly==='function')window.burhanRestoreQuietly(()=>{back();window.save?.();});else back();
   return 'Could not save. Nothing was changed.';
  }
  try{window.renderAll?.();window.BURHAN_CREDIT_V3?.draw?.();}catch(e){}
  try{Promise.resolve(window.BURHAN_RECORD_SYNC?.run?.({allowUpload:true})).catch(()=>{});}catch(e){}
  return '';
 }

 // ---- the window ----
 let st=null;
 function open(debtId,payId){
  if(!canEdit())return toast('Only the owner can change payments.');
  const {d,p}=find(debtId,payId);if(!d||!p)return;
  st={debtId,payId,amount:n(p.amount),method:p.method||'Cash'};draw();
 }
 function close(){$('bzPayFix')?.remove();st=null;}
 function draw(){
  const {d,p}=find(st.debtId,st.payId);if(!d||!p)return close();
  let el=$('bzPayFix');
  if(!el){el=document.createElement('div');el.id='bzPayFix';el.className='bzk-back';document.body.appendChild(el);el.addEventListener('click',onClick);el.addEventListener('input',e=>{if(e.target.id==='bzpfAmt'&&st){st.amount=n(e.target.value);}});}
  const max=n(d.balance)+n(p.amount);
  el.innerHTML=`<div class="bzd-sheet bzk-sheet bzpf" role="dialog" aria-modal="true" aria-label="Fix payment"><div class="bzd-grab"></div>
   <div class="bzd-head"><div><small>${esc(d.customer||'Customer')} · paid ${cash(p.amount)}</small><b>Fix this payment</b></div><button type="button" class="bzd-x" data-pf="close" aria-label="Close">×</button></div>
   <div class="bzd-body">
    <label class="bzrq-f">Right amount (₦)<input id="bzpfAmt" inputmode="numeric" value="${esc(String(st.amount))}"></label>
    <p class="bzrq-hint">Up to ${cash(max)} (what is owed plus this payment).</p>
    <div class="bzrq-pots">${METHODS.map(m=>`<button type="button" class="${st.method===m?'on':''}" data-pf="m" data-m="${esc(m)}">${m==='Transfer / OPay'?'Transfer':m}</button>`).join('')}</div>
    <p class="bzrq-hint">Wrong customer? Delete it here, then record it on the right customer.</p>
    <button type="button" class="bzrq-save" data-pf="save">Save the fix</button>
    <button type="button" class="bzrq-act danger" data-pf="del">Delete this payment</button>
   </div></div>`;
 }
 async function onClick(e){
  const el=$('bzPayFix');if(!st)return;if(e.target===el)return close();
  const b=e.target.closest('[data-pf]');if(!b)return;const a=b.dataset.pf;
  if(a==='close')return close();
  if(a==='m'){st.method=b.dataset.m;st.amount=n($('bzpfAmt')?.value);return draw();}
  if(a==='save'){const amt=n($('bzpfAmt')?.value);if(amt<=0)return toast('Type the right amount, or tap Delete.');
   const why=apply(st.debtId,st.payId,amt,st.method);if(why)return toast(why);close();return toast('Payment fixed.');}
  if(a==='del'){const {d,p}=find(st.debtId,st.payId);if(!p)return close();
   if(!await window.burhanConfirm?.({title:'Delete this payment?',message:`${cash(p.amount)} from ${d.customer||'the customer'} is removed. They will owe it again, and products money goes down by it.`,confirmText:'Delete',danger:true}))return;
   const why=apply(st.debtId,st.payId,0);if(why)return toast(why);close();return toast('Payment deleted.');}
 }
 window.BURHAN_PAYFIX={open,close,apply,canEdit};
})();
