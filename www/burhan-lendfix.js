/* BURHAN: fix or delete a Money lent record (owner only).
 * Delete takes the record out and puts its money moves back, so every business
 * balance is right again. Fix opens the normal form filled with the old values;
 * the old record is replaced only when the corrected one saves. If the form is
 * closed, nothing changes.
 */
(function(){
 'use strict';
 if(window.BURHAN_LENDFIX)return;
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const M=()=>DB().moneyLent||{};
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const owner=()=>window.BURHAN_ACCESS?.role!=='staff';
 const toast=m=>window.toast?window.toast(m):alert(m);
 const clone=o=>JSON.parse(JSON.stringify(o));
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');

 // why a record cannot be removed (or '' when it can)
 function blocker(type,id){
  const m=M();
  if(type==='loan'){
   const l=(m.loans||[]).find(x=>x.id===id);if(!l)return 'This record is no longer here.';
   const reps=(m.repayments||[]).filter(r=>r.loanId===id).length;
   if(reps)return `This loan has ${reps} payback record${reps>1?'s':''}. Fix or delete ${reps>1?'them':'it'} first.`;
   if((m.creditApplications||[]).some(r=>r.loanId===id))return 'Credit was used on this loan, so it cannot be changed here.';
   if((l.creditLots||[]).length)return 'This loan holds extra credit, so it cannot be changed here.';
   return '';
  }
  if(type==='repay')return (m.repayments||[]).some(r=>r.id===id)?'':'This record is no longer here.';
  return 'This kind of record cannot be changed here.';
 }
 // take a record and its money moves out of the data (no save)
 function strip(type,id){
  const m=M(),key=type==='loan'?'loans':'repayments';
  m[key]=(m[key]||[]).filter(x=>x.id!==id);
  m.sourceMoves=(m.sourceMoves||[]).filter(x=>x.refId!==id);
 }
 // run fn as if the record were not there, then put the data back exactly
 function without(type,id,fn){
  const m=M(),key=type==='loan'?'loans':'repayments',k1=m[key],k2=m.sourceMoves;
  strip(type,id);
  try{return fn();}finally{m[key]=k1;m.sourceMoves=k2;}
 }
 function persist(){try{return window.save?.()!==false;}catch(e){return false;}}
 function refresh(){try{window.ML?.render?.();}catch(e){}try{window.BURHAN_LENDING_V3?.draw?.();}catch(e){}try{window.renderPhase5?.();}catch(e){}}

 async function del(type,id){
  if(!owner())return toast('Only the owner can change money lent records.');
  const why=blocker(type,id);if(why)return toast(why);
  const m=M(),x=(type==='loan'?m.loans:m.repayments).find(r=>r.id===id);
  const msg=type==='loan'?`Delete this loan of ${cash(x.amount)}? The money goes back to where it came from.`:`Delete this payback of ${cash(x.received)}? The money is taken back out of where it went, and the person owes it again.`;
  if(!await window.burhanConfirm?.({title:'Delete this record?',message:msg,confirmText:'Delete',danger:true}))return false;
  const keep={l:m.loans,r:m.repayments,s:m.sourceMoves};
  strip(type,id);
  if(!persist()){m.loans=keep.l;m.repayments=keep.r;m.sourceMoves=keep.s;toast('Could not save. Nothing was changed.');return false;}
  document.getElementById('bzlRec')?.remove();refresh();toast('Record deleted. Balances are updated.');return true;
 }

 function mark(type,id){const f=document.querySelector('#mlModal form');if(!f)return;const h=document.createElement('input');h.type='hidden';h.id='mlFixOf';h.dataset.type=type;h.value=id;f.appendChild(h);
  const head=document.querySelector('#mlModal .ml-modal-head h3');if(head)head.textContent=type==='loan'?'Fix this loan':'Fix this payback';
  const btn=f.querySelector('.ml-primary');if(btn)btn.textContent='Save the fix';}
 function fix(type,id){
  if(!owner())return toast('Only the owner can change money lent records.');
  const why=blocker(type,id);if(why)return toast(why);
  const m=M();document.getElementById('bzlRec')?.remove();
  const set=(i,v)=>{const e=document.getElementById(i);if(e)e.value=v;};
  if(type==='loan'){
   const l=m.loans.find(x=>x.id===id);
   window.ML.openLoan(l.borrowerId);
   set('mlLoanDate',String(l.date||'').slice(0,10));set('mlLoanAmount',n(l.amount));set('mlLoanNote',l.note||'');
   const rows=document.getElementById('mlFundingRows');const fund=l.funding||[];
   for(let i=1;i<fund.length;i++)window.ML.addFundingRow();
   [...rows.querySelectorAll('.ml-funding-row')].forEach((r,i)=>{const f=fund[i];if(!f)return;const s=r.querySelector('.ml-fsource');if(s)s.value=f.sourceKey;const a=r.querySelector('.ml-famount');if(a)a.value=n(f.amount);});
   mark('loan',id);try{window.ML.previewLoan();}catch(e){}
  }else{
   const r=m.repayments.find(x=>x.id===id);
   // let the old payback count as not paid, so its loan shows in the list
   without('repay',id,()=>window.ML.openRepayment());
   if(!document.getElementById('mlRepayLoan'))return;
   set('mlRepayLoan',r.loanId);set('mlRepayDate',String(r.date||'').slice(0,10));set('mlRepayAmount',n(r.received));set('mlRepayNote',r.note||'');
   mark('repay',id);
   // the preview must see the loan without the old payback
   const sel=document.getElementById('mlRepayLoan');
   const prev=()=>without('repay',id,()=>window.ML.updateRepayPreview());
   prev();sel?.addEventListener('change',prev);document.getElementById('mlRepayAmount')?.addEventListener('input',prev);
  }
 }

 // the forms' save buttons: replace the old record only when the new one saves
 function wrapSave(name,key){
  const ML=window.ML;if(!ML||typeof ML[name]!=='function'||ML[name].__bzFix)return;
  const base=ML[name];
  const w=function(e){
   const fx=document.getElementById('mlFixOf');
   if(!fx||!e?.target?.contains?.(fx))return base.apply(this,arguments);
   const id=fx.value,type=fx.dataset.type,m=M(),keep={a:m[key],s:m.sourceMoves},count=(m[key]||[]).length;
   strip(type,id);
   const r=base.apply(this,arguments);
   const now=(M()[key]||[]).length;
   if(now<count){m[key]=keep.a;m.sourceMoves=keep.s;return r;}   // not saved: put the old record back
   refresh();toast('Record fixed. Balances are updated.');
   return r;
  };
  w.__bzFix=true;ML[name]=w;
 }
 function init(){if(!window.ML)return setTimeout(init,300);wrapSave('saveLoan','loans');wrapSave('saveRepayment','repayments');}
 init();
 window.BURHAN_LENDFIX={del,fix,blocker,canEdit:t=>owner()&&(t==='loan'||t==='repay')};
})();
