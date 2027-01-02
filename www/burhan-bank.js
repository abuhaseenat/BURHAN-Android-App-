/* BURHAN product account (owner only).
 * - Move money between Product, POS, Charging and Personal. A move is never income
 *   or expense: it only changes where the money is.
 *     Product leg  -> productFinance movement (deposit / withdraw / transfer_in / transfer_out)
 *     Charging leg -> db.potTransfers, added into BURHAN_financeBalance('charging')
 *     POS leg      -> today's POS record: "float added" or "withdrawn" (and the closing,
 *                     if the day is already closed), so the POS gain stays right.
 *   Every move is kept in db.potTransfers (phone + backups, like productFinance).
 * - Pay a supplier from product money (movement supplier_pay, with the supplier name).
 * - Statement by day or month with running balance, shared as a PDF.
 */
(function(){
 'use strict';
 if(window.BURHAN_BANK)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round(x*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const plain=v=>'₦'+Math.abs(n(v)).toLocaleString('en-NG',{maximumFractionDigits:2});
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const owner=()=>(window.BURHAN_ACCESS||{}).role!=='staff';
 const toast=m=>typeof window.toast==='function'?window.toast(m):console.info(m);
 const uid=()=>typeof window.uid==='function'?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const actor=()=>{try{return typeof window.burhanCurrentActor==='function'?(window.burhanCurrentActor()||{}):{};}catch(e){return {};}};
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const dayOf=v=>{const s=String(v||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;const d=new Date(s);return isNaN(d)?s.slice(0,10):ymd(d);};
 const niceDay=k=>{const d=new Date(k+'T12:00:00');if(isNaN(d))return k;const t=ymd(new Date()),y=ymd(new Date(Date.now()-864e5));return k===t?'Today':k===y?'Yesterday':`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;};
 const time=v=>{const s=String(v||'');if(!/T/.test(s))return '';const d=new Date(s);if(isNaN(d))return '';let h=d.getHours(),m=pad(d.getMinutes()),ap=h<12?'AM':'PM';h=h%12||12;return `${h}:${m} ${ap}`;};

 const POTS={products:'Product',pos:'POS',charging:'Charging',personal:'Personal'};
 const POT_IC={products:'products',pos:'pos',charging:'charging',personal:'user'};
 function list(){const d=DB();if(!Array.isArray(d.potTransfers))d.potTransfers=[];return d.potTransfers;}
 function pf(){const d=DB();d.productFinance=d.productFinance&&typeof d.productFinance==='object'?d.productFinance:{openingBalance:0,movements:[]};if(!Array.isArray(d.productFinance.movements))d.productFinance.movements=[];return d.productFinance;}
 const held=k=>typeof window.BURHAN_fundsHeldLiabilityBySource==='function'?n(window.BURHAN_fundsHeldLiabilityBySource(k)):0;

 // ---- charging balance includes moves in / out of Charging ----------------------
 function chargingNet(){return list().reduce((a,t)=>a+(t.to==='charging'?n(t.amount):0)-(t.from==='charging'?n(t.amount):0),0);}
 function wrapBalance(){
  const f=window.BURHAN_financeBalance;if(typeof f!=='function'||f.__bank)return;
  const w=function(key){const r=f.apply(this,arguments);if(key==='charging'&&r!==null&&r!==undefined)return Math.round((Number(r)+chargingNet())*100)/100;return r;};
  w.__bank=true;window.BURHAN_financeBalance=w;
 }
 wrapBalance();document.addEventListener('DOMContentLoaded',wrapBalance);setTimeout(wrapBalance,1500);

 // ---- Personal money: the owner sets what they have now; moves after that change it ----
 function personalAcc(){const a=DB().personalAccount;return a&&typeof a==='object'&&Number.isFinite(Number(a.amount))&&a.at?a:null;}
 function personalBalance(){
  const a=personalAcc();if(!a)return null;
  return n(list().filter(t=>String(t.date||'')>=String(a.at)).reduce((s,t)=>s+(t.to==='personal'?n(t.amount):0)-(t.from==='personal'?n(t.amount):0),n(a.amount)));
 }
 async function setPersonal(){
  if(!owner())return toast('Only the owner can set this.');
  const cur=personalBalance();
  const v=await window.burhanPrompt?.({title:'Personal money',message:'How much personal money do you have now? Moves to and from Personal will change it from today.',placeholder:'0',inputMode:'decimal',value:cur===null?'':String(cur)});
  if(v===null||v===undefined)return false;
  const amt=Number(String(v).replace(/[₦,\s]/g,''));
  if(!Number.isFinite(amt)||amt<0)return toast('Type an amount of ₦0 or more.');
  const d=DB(),before=d.personalAccount;
  d.personalAccount={amount:Math.round(amt*100)/100,at:new Date().toISOString(),...actor()};
  if(!saveOk()){d.personalAccount=before;toast('Not saved. Try again.');return false;}
  refresh();toast(`Personal money set to ${cash(amt)}.`);return true;
 }
 function moves(){return [...list()].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));}
 function balance(k){if(k==='personal')return personalBalance();if(k==='products'&&typeof window.BURHAN_productAvailableBalance==='function')return n(window.BURHAN_productAvailableBalance());return typeof window.BURHAN_financeBalance==='function'?n(window.BURHAN_financeBalance(k)):0;}

 function refresh(){
  ['BURHAN_renderProductFinance','renderPhase5','renderGeneralActivity'].forEach(f=>{try{window[f]?.();}catch(e){}});
  try{window.BURHAN_LUX?.refresh?.();}catch(e){}try{window.ML?.render?.();}catch(e){}
  try{window.BURHAN_HOME?.refresh?.();}catch(e){}
 }
 const saveOk=()=>typeof window.save!=='function'||window.save()!==false;

 // ---- POS leg -----------------------------------------------------------------------
 function posToday(){const d=DB(),t=ymd(new Date());return (d.posRecords||[]).find(r=>dayOf(r.date)===t)||null;}
 function applyPos(t,sign,rec){
  // sign +1: money comes into POS (float added); -1: goes out (withdrawn)
  const amt=n(t.amount),closed=rec.closing!==null&&rec.closing!==undefined&&rec.closing!=='';
  // a loan or pay-back changes the opening float itself (never below zero)
  const float=(t.loan||t.payback)&&(sign>0||n(rec.opening)>=amt);
  const field=float?'opening':sign>0?'added':'withdrawn';
  rec[field]=n(rec[field])+(float?sign*amt:amt);
  if(closed)rec.closing=Math.max(0,n(rec.closing)+sign*amt);
  const line=sign>0?`${plain(amt)} moved in from ${POTS[t.from]}`:`${plain(amt)} moved out to ${POTS[t.to]}`;
  rec.notes=[String(rec.notes||'').trim(),line].filter(Boolean).join(' · ');
  rec.updatedAt=new Date().toISOString();
  t.pos={id:rec.id,field,closing:closed,sign};
 }
 function undoPos(t){
  if(!t.pos)return;const rec=(DB().posRecords||[]).find(r=>String(r.id)===String(t.pos.id));if(!rec)return;
  const amt=n(t.amount),sign=t.pos.sign||(t.pos.field==='added'?1:-1);
  rec[t.pos.field]=Math.max(0,n(rec[t.pos.field])-(t.pos.field==='opening'?sign*amt:amt));
  if(t.pos.closing&&rec.closing!==null&&rec.closing!==undefined&&rec.closing!=='')rec.closing=Math.max(0,n(rec.closing)-sign*amt);
  rec.notes=[String(rec.notes||'').trim(),`${plain(amt)} move cancelled`].filter(Boolean).join(' · ');
  rec.updatedAt=new Date().toISOString();
 }

 // ---- borrowing between businesses: a move marked "loan", paid back by moves marked "payback" ----
 function owed(lender,borrower){return Math.max(0,n(list().reduce((a,t)=>a+(t.loan&&t.from===lender&&t.to===borrower?n(t.amount):0)-(t.payback&&t.from===borrower&&t.to===lender?n(t.amount):0),0)));}
 function debts(){const out=[];Object.keys(POTS).forEach(l=>Object.keys(POTS).forEach(b=>{const a=l===b?0:owed(l,b);if(a>0)out.push({lender:l,borrower:b,amount:a});}));return out;}
 function debtHTML(k){
  if(!owner())return '';
  return debts().filter(x=>!k||x.lender===k||x.borrower===k).map(x=>`<button type="button" class="bzw-line" data-bkpay="${x.lender}:${x.borrower}"><span>${POTS[x.borrower]} owes ${POTS[x.lender]}<small style="display:block;opacity:.75">Tap to pay back</small></span><b>${cash(x.amount)}</b><i>›</i></button>`).join('');
 }
 function openPayBack(lender,borrower){
  const a=owed(lender,borrower);if(!owner()||!a)return;
  form={from:borrower,to:lender,title:'Pay back',payback:true,amt:String(a)};drawMove();
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-bkpay]');if(!b)return;e.preventDefault();e.stopPropagation();const [l,w]=b.dataset.bkpay.split(':');openPayBack(l,w);},true);
 function wrapPageLine(){
  const w=window.BURHAN_WORTH,f=w?.pageLine;if(typeof f!=='function'||f.__debts)return;
  const g=function(k){return (f.apply(this,arguments)||'')+debtHTML(k);};g.__debts=true;
  try{w.pageLine=g;}catch(e){}if(w.pageLine!==g)window.BURHAN_WORTH={...w,pageLine:g};
 }
 wrapPageLine();document.addEventListener('DOMContentLoaded',wrapPageLine);setTimeout(wrapPageLine,1500);

 // money that can be used: the balance plus money kept for others
 function spend(k){const b=balance(k);return b===null||k==='personal'?b:Math.round((b+Math.max(0,n(window.BURHAN_fundsHeldBySource?.(k))))*100)/100;}
 // ---- moves -------------------------------------------------------------------------
 async function move(from,to,amount,note,flag,day){
  const today=ymd(new Date());day=/^\d{4}-\d{2}-\d{2}$/.test(day||'')?day:today;
  if(day>today)return toast('The date cannot be after today.');
  if(!owner())return toast('Only the owner can move money.');
  amount=n(amount);
  if(!POTS[from]||!POTS[to]||from===to)return toast('Choose where the money comes from and where it goes.');
  if(!(amount>0))return toast('Type an amount above ₦0.');
  if(flag==='payback'&&amount>owed(to,from))return toast(`${POTS[from]} owes ${POTS[to]} only ${cash(owed(to,from))}.`);
  const bal=spend(from);
  if(bal!==null&&amount>bal){
   const ok=await window.burhanConfirm?.({title:'Not enough money?',message:`${POTS[from]} shows ${cash(bal)}. Moving ${cash(amount)} will leave it below zero. Move anyway?`,confirmText:'Move anyway'});
   if(!ok)return false;
  }
  const d=DB();let posRec=null,created=null;
  if(from==='pos'||to==='pos'){
   posRec=(DB().posRecords||[]).find(r=>dayOf(r.date)===day)||null;
   if(!posRec&&day!==today)return toast(`There is no POS record for ${niceDay(day)}. Add that day in POS first.`),false;
   if(!posRec){
    const start=Math.max(0,n(balance('pos'))+held('pos'));
    const ok=await window.burhanConfirm?.({title:'Start today\'s POS record?',message:`There is no POS record for today yet. BURHAN will start one with the opening float ${cash(start)} and add this move to it. You still enter the closing total tonight as normal.`,confirmText:'Start and move'});
    if(!ok)return false;
    const stamp=new Date().toISOString();
    created={id:uid(),date:ymd(new Date()),opening:start,closing:null,added:0,withdrawn:0,notes:'Started by a money move',savedAt:stamp,updatedAt:stamp,...actor()};
    if(!Array.isArray(d.posRecords))d.posRecords=[];
    d.posRecords.push(created);d.posRecords.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    posRec=created;
   }
  }
  const t={id:uid(),date:day===today?new Date().toISOString():new Date(day+'T12:00:00').toISOString(),from,to,amount,note:String(note||'').trim().slice(0,120),...actor()};
  if(flag==='loan'||flag==='payback')t[flag]=true;
  const before=JSON.stringify({p:pf().movements.length,pos:posRec?{...posRec}:null});
  if(posRec)applyPos(t,to==='pos'?1:-1,posRec);
  if(from==='products'||to==='products'){
   const type=from==='products'?(to==='personal'?'withdraw':'transfer_out'):(from==='personal'?'deposit':'transfer_in');
   const other=from==='products'?to:from;
   const text=type==='withdraw'?'Taken out to personal':type==='deposit'?'Put in from personal':from==='products'?`Moved to ${POTS[other]}`:`Moved in from ${POTS[other]}`;
   window.BURHAN_addProductMoneyMovement?.(from==='products'?-amount:amount,type,t.note?`${text} · ${t.note}`:text,t.id);
   const m=pf().movements.find(x=>x.refId===t.id);if(m){m.pot=other;if(day!==today){m.date=t.date;if(m.createdAt)m.createdAt=t.date;}}
  }
  list().unshift(t);
  if(!saveOk()){
   // put everything back as it was
   list().shift();pf().movements=pf().movements.filter(x=>x.refId!==t.id);
   if(created)d.posRecords=d.posRecords.filter(r=>r!==created);else if(posRec){const b=JSON.parse(before).pos;Object.assign(posRec,b);}
   toast('The move could not be saved. Nothing changed.');return false;
  }
  refresh();
  toast(`${cash(amount)} moved from ${POTS[from]} to ${POTS[to]}.`);
  return t;
 }
 async function undoMove(id){
  const t=list().find(x=>String(x.id)===String(id));if(!t)return false;
  const ok=await window.burhanConfirm?.({title:'Cancel this move?',message:`${cash(t.amount)} from ${POTS[t.from]} to ${POTS[t.to]} will be put back where it came from.`,confirmText:'Cancel the move',danger:true});
  if(!ok)return false;
  undoPos(t);
  pf().movements=pf().movements.filter(x=>x.refId!==t.id);
  DB().potTransfers=list().filter(x=>x!==t);
  if(!saveOk())return false;
  refresh();toast('Move cancelled. The money is back where it was.');return true;
 }

 // edit a move: take the old one out, record the new one; if that fails, put everything back
 async function editMove(id,next){
  const t=list().find(x=>String(x.id)===String(id));if(!t||!owner())return false;
  const d=DB(),snap=JSON.stringify([d.posRecords||[],list(),pf().movements]);
  const back=()=>{const [p,l,m]=JSON.parse(snap);d.posRecords=p;d.potTransfers=l;pf().movements=m;saveOk();refresh();};
  const rec=t.pos?(d.posRecords||[]).find(r=>String(r.id)===String(t.pos.id)):null;
  if(rec){const notes=String(rec.notes||'').split(' · ');undoPos(t);
   const line=(t.pos.sign||(t.pos.field==='added'?1:-1))>0?`${plain(t.amount)} moved in from ${POTS[t.from]}`:`${plain(t.amount)} moved out to ${POTS[t.to]}`;
   const i=notes.lastIndexOf(line);if(i>=0)notes.splice(i,1);rec.notes=notes.join(' · ');}
  pf().movements=pf().movements.filter(x=>x.refId!==t.id);
  d.potTransfers=list().filter(x=>x!==t);
  let made=false;
  try{made=await move(next.from,next.to,next.amount,next.note,next.flag,next.day);}catch(e){console.warn('Edit move failed',e);}
  if(!made){back();return false;}
  return made;
 }

 // change the amount of a move: only the difference is applied (POS record and product money stay in step)
 function fixMove(id,amount,note){
  const t=list().find(x=>String(x.id)===String(id));if(!t)return 'This move is no longer here.';
  amount=n(amount);if(!(amount>0))return 'Type an amount above ₦0.';
  const delta=amount-n(t.amount);const snap=JSON.stringify(t);
  const rec=t.pos?(DB().posRecords||[]).find(r=>String(r.id)===String(t.pos.id)):null;const recSnap=rec?JSON.stringify(rec):null;
  const m=pf().movements.find(x=>x.refId===t.id);const mSnap=m?JSON.stringify(m):null;
  if(rec){const sign=t.pos.sign||(t.pos.field==='added'?1:-1);rec[t.pos.field]=Math.max(0,n(rec[t.pos.field])+(t.pos.field==='opening'?sign*delta:delta));
   if(t.pos.closing&&rec.closing!==null&&rec.closing!==undefined&&rec.closing!=='')rec.closing=Math.max(0,n(rec.closing)+sign*delta);
   rec.notes=[String(rec.notes||'').trim(),`move changed ${plain(t.amount)} → ${plain(amount)}`].filter(Boolean).join(' · ');rec.updatedAt=new Date().toISOString();}
  if(m)m.amount=t.from==='products'?-amount:amount;
  t.amount=amount;if(note!==undefined)t.note=String(note||'').trim().slice(0,120);t.fixedAt=new Date().toISOString();
  if(!saveOk()){Object.assign(t,JSON.parse(snap));if(rec)Object.assign(rec,JSON.parse(recSnap));if(m)Object.assign(m,JSON.parse(mSnap));return 'Could not save. Nothing was changed.';}
  refresh();return '';
 }
 function fixPay(refId,amount,name){
  const m=pf().movements.find(x=>x.refId===refId||x.id===refId);if(!m)return 'This payment is no longer here.';
  amount=n(amount);if(!(amount>0))return 'Type an amount above ₦0.';
  const snap=JSON.stringify(m);name=String(name||m.supplier||'').trim()||'One-time supplier';
  m.amount=-amount;if(m.type==='supplier_pay'){m.supplier=name;m.note=`Paid ${name}`;}m.fixedAt=new Date().toISOString();
  if(!saveOk()){Object.assign(m,JSON.parse(snap));return 'Could not save. Nothing was changed.';}
  refresh();return '';
 }
 // one window for both: change the amount, or cancel / delete
 let fixing=null;
 function openFix(kind,id){
  if(!owner())return toast('Only the owner can change money records.');
  if(kind==='move')return openEdit(id);
  if(kind==='move'){const t=list().find(x=>String(x.id)===String(id));if(!t)return;fixing={kind,id};
   shell('bzBankFix',`<div><small>${niceDay(dayOf(t.date))}</small><b>${POTS[t.from]} → ${POTS[t.to]}</b></div>`,
    `<label class="bzsu-f">Right amount (₦)<input id="bzbFixAmt" inputmode="decimal" autocomplete="off" value="${esc(String(n(t.amount)))}"></label>
     <label class="bzsu-f">Note <small>optional</small><input id="bzbFixNote" maxlength="120" autocomplete="off" value="${esc(t.note||'')}"></label>
     <small class="bzk-note">Wrong businesses? Cancel this move and record it again.</small>`,
    `<div class="bzd-quick"><button type="button" class="ghost danger" data-bk="fixUndo">Cancel the move</button><button type="button" class="bzt-save" data-bk="fixSave">${ic('check')}Save</button></div>`);return;}
  const m=pf().movements.find(x=>x.refId===id||x.id===id);if(!m)return;fixing={kind,id};
  shell('bzBankFix',`<div><small>${niceDay(dayOf(m.date))}</small><b>${m.type==='new_stock'?'New product payment':'Supplier payment'}</b></div>`,
   `${m.type==='supplier_pay'?`<label class="bzsu-f">Supplier<input id="bzbFixName" maxlength="100" autocomplete="off" value="${esc(m.supplier||'')}"></label>`:''}
    <label class="bzsu-f">Right amount (₦)<input id="bzbFixAmt" inputmode="decimal" autocomplete="off" value="${esc(String(Math.abs(n(m.amount))))}"></label>`,
   `<div class="bzd-quick"><button type="button" class="ghost danger" data-bk="fixDel">Delete</button><button type="button" class="bzt-save" data-bk="fixSave">${ic('check')}Save</button></div>`);
 }

 // ---- supplier payments -------------------------------------------------------------
 function supplierNames(){
  const d=DB(),set=new Map();
  const add=s=>{s=String(s||'').trim();if(s&&!set.has(s.toLowerCase()))set.set(s.toLowerCase(),s);};
  (d.suppliers||[]).forEach(s=>add(s&&s.name));(d.products||[]).forEach(p=>add(p.supplierName));
  pf().movements.forEach(m=>{if(!m.oneTime)add(m.supplier);});
  return [...set.values()].sort((a,b)=>a.localeCompare(b));
 }
 function supplierPayments(name){const k=String(name||'').trim().toLowerCase();return pf().movements.filter(m=>(m.type==='supplier_pay'||m.type==='new_stock')&&String(m.supplier||'').trim().toLowerCase()===k);}
 document.addEventListener('change',e=>{if(e.target?.id!=='bzbOnce')return;const o=document.querySelector('#bzBankPay .bzb-opt');if(o)o.hidden=!e.target.checked;});
 async function paySupplier(name,amount,note,oneTime){
  if(!owner())return toast('Only the owner can pay suppliers from product money.');
  name=String(name||'').trim();amount=n(amount);
  if(!name&&!oneTime)return toast('Type the supplier name, or turn on One-time supplier.');
  if(!name)name='One-time supplier'; // owner 2026-12-19: no name needed for a one-time supplier
  if(!(amount>0))return toast('Type an amount above ₦0.');
  const bal=spend('products');
  if(amount>bal){const ok=await window.burhanConfirm?.({title:'Not enough product money?',message:`Product money is ${cash(bal)}. Paying ${cash(amount)} will leave it below zero. Pay anyway?`,confirmText:'Pay anyway'});if(!ok)return false;}
  const id=uid();note=String(note||'').trim().slice(0,120);
  window.BURHAN_addProductMoneyMovement?.(-amount,'supplier_pay',`Paid ${name}${note?' · '+note:''}`,id);
  const m=pf().movements.find(x=>x.refId===id);if(m){m.supplier=name;if(oneTime)m.oneTime=true;}
  if(!saveOk()){pf().movements=pf().movements.filter(x=>x.refId!==id);toast('The payment could not be saved.');return false;}
  refresh();toast(`${cash(amount)} paid to ${name}.`);return true;
 }
 // stock of a new product paid from product money (Add product, step 4)
 function payNewStock(product,amount,supplier){
  amount=n(amount);if(!(amount>0)||!owner())return false;
  const id=uid();
  window.BURHAN_addProductMoneyMovement?.(-amount,'new_stock',`New product: ${product}${supplier?' · from '+supplier:''}`,id);
  const m=pf().movements.find(x=>x.refId===id);if(m&&supplier)m.supplier=String(supplier).trim();
  saveOk();refresh();return true;
 }
 async function deleteMovement(refId){
  const m=pf().movements.find(x=>x.refId===refId||x.id===refId);if(!m)return false;
  const ok=await window.burhanConfirm?.({title:'Delete this payment?',message:`${cash(Math.abs(m.amount))} goes back into product money.`,confirmText:'Delete payment',danger:true});
  if(!ok)return false;
  pf().movements=pf().movements.filter(x=>x!==m);
  if(!saveOk())return false;refresh();toast('Payment deleted.');return true;
 }

 // ---- statement ---------------------------------------------------------------------
 const KIND={sale_receipt:'Sale',credit_repayment:'Credit paid',restock:'Restock',manual_add:'Money added',manual_adjust:'Balance adjusted',deposit:'Put in',withdraw:'Taken out',transfer_in:'Moved in',transfer_out:'Moved out',supplier_pay:'Supplier paid',new_stock:'New product',sale_refund:'Money given back',customer_deposit:'Customer deposit',deposit_refund:'Deposit given back',deposit_used:'Deposit used in a sale',credit_payment_fix:'Credit payment fixed',trip_undo:'Sort undone',expense:'Expense',loan_out:'Money lent',repayment_in:'Loan repaid',funds_held_received:'Funds held',credit_collected:'Held funds paid out',borrower_credit_received:'Credit received'};
 function rows(){
  const all=typeof window.BURHAN_productFinanceRows==='function'?window.BURHAN_productFinanceRows():[];
  const sales=new Map((DB().sales||[]).map(s=>[String(s.id),s]));
  return all.map(r=>{
   let title=r.note||'';
   if(r.type==='sale_receipt'){const s=sales.get(String(r.refId));title=s?`Sale${s.customer?' · '+s.customer:''}${s.receiptNo?' · '+s.receiptNo:''}`:title.replace(/ · [^ ]+$/,'').replace('Sale received','Sale');}
   const at=r.createdAt||r.date||'';
   return {...r,title:title||KIND[r.type]||'Product money',kindLabel:KIND[r.type]||r.kind||'Product money',day:dayOf(r.date||at),at,stamp:Date.parse(at)||Date.parse(String(r.date||'')+'T12:00:00')||0};
  }).sort((a,b)=>a.stamp-b.stamp);
 }
 function statement(mode,key){
  const all=rows(),inP=r=>mode==='day'?r.day===key:r.day.slice(0,7)===key;
  const startKey=mode==='day'?key:key+'-01';
  let bal=n(pf().openingBalance);
  all.forEach(r=>{if(r.day<startKey)bal+=n(r.amount);});
  const opening=Math.round(bal*100)/100;const out=[];let tin=0,tout=0;
  all.filter(inP).forEach(r=>{bal+=n(r.amount);if(r.amount>=0)tin+=n(r.amount);else tout+=-n(r.amount);out.push({...r,balance:Math.round(bal*100)/100});});
  return {opening,closing:Math.round(bal*100)/100,tin,tout,rows:out,mode,key};
 }
 const label=(mode,key)=>{if(mode==='day')return niceDay(key);const [y,m]=key.split('-');return `${MONTHS[+m-1]} ${y}`;};
 function shiftKey(mode,key,step){
  if(mode==='day'){const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+step);return ymd(d);}
  const [y,m]=key.split('-').map(Number);const d=new Date(y,m-1+step,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;
 }

 // ---- sheets ------------------------------------------------------------------------
 function shell(id,head,body,foot){
  $(id)?.remove();const el=document.createElement('div');el.id=id;el.className='bzk-back bzb';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true"><div class="bzd-grab"></div><div class="bzd-head">${head}<button type="button" class="bzd-x" data-bk="close" aria-label="Close">✕</button></div><div class="bzk-body">${body}</div>${foot||''}</div>`;
  el.addEventListener('click',onClick);el.addEventListener('input',onInput);
  document.body.appendChild(el);return el;
 }
 function close(el){if(!el||el.classList.contains('closing'))return;el.classList.add('closing');setTimeout(()=>el.remove(),180);}

 let form={from:'personal',to:'products',title:'Move money'};
 function openEdit(id){
  const t=list().find(x=>String(x.id)===String(id));if(!t||!owner())return;
  form={from:t.from,to:t.to,title:'Edit move',edit:t.id,amt:plain(t.amount).replace(/[^0-9.,]/g,''),note:t.note||'',day:dayOf(t.date),loan:!!t.loan,payback:!!t.payback};drawMove();
 }
 function potChips(which){
  const other=which==='from'?form.to:form.from;
  return `<div class="bzb-pots" role="group" aria-label="${which==='from'?'From':'To'}">${Object.keys(POTS).map(k=>{const b=spend(k);const on=form[which]===k;return `<button type="button" class="${on?'on':''}" data-bk="pot" data-which="${which}" data-pot="${k}" ${k===other?'disabled':''}>${ic(POT_IC[k])}<b>${POTS[k]}</b><small>${b===null?'Your money':cash(b)}</small></button>`;}).join('')}</div>`;
 }
 function recentMoves(){
  const l=moves().slice(0,12);if(!l.length)return '';
  return `<h4 class="bzq-h4">Recent moves · tap one to edit</h4>${l.map(t=>`<button type="button" class="bzk-row bzmv-row" data-bk="edit" data-id="${esc(t.id)}"><div><b>${POTS[t.from]} → ${POTS[t.to]}</b><small>${niceDay(dayOf(t.date))}${t.loan?' · Borrowed':t.payback?' · Paid back':''}${t.note?' · '+esc(t.note):''}</small></div><strong>${cash(t.amount)}</strong></button>`).join('')}`;
 }
 function openMove(preset){
  if(!owner())return;
  form=preset==='floatIn'?{from:'personal',to:'pos',title:'Add float'}:preset==='floatOut'?{from:'pos',to:'personal',title:'Withdraw float'}:preset==='in'?{from:'personal',to:'products',title:'Put money in'}:preset==='out'?{from:'products',to:'personal',title:'Take money out'}:{from:'pos',to:'products',title:'Move money'};
  drawMove();
 }
 function drawMove(keep){
  const loan=keep?!!$('bzbLoan')?.checked:!!form.loan;
  const amt=keep?($('bzbAmt')?.value||''):(form.amt||''),note=keep?($('bzbNote')?.value||''):(form.note||'');
  const day=(keep&&$('bzbDay')?.value)||form.day||ymd(new Date());
  const owes=form.edit||form.payback?'':debtHTML();
  const body=`<p class="bzk-intro">Moving money is not income or expense. It only changes where the money is.</p>
   <div class="bza-label">From</div>${potChips('from')}
   <div class="bza-label">To</div>${potChips('to')}
   <label class="bzsu-f">Amount (₦)<input id="bzbAmt" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(amt)}"></label>
   <label class="bzsu-f">Date<input id="bzbDay" type="date" max="${ymd(new Date())}" value="${esc(day)}"></label>
   <label class="bzsu-f">Note <small>optional</small><input id="bzbNote" maxlength="120" autocomplete="off" placeholder="e.g. Borrowed for restock" value="${esc(note)}"></label>
   ${form.payback?`<small class="bzk-note">This is a pay-back to ${POTS[form.to]}. You can pay part of it.</small>`:`<label class="bzm-borrow"><input type="checkbox" id="bzbLoan" ${loan?'checked':''}><span><b>Borrowed, pay back later</b><small>BURHAN keeps count of what is still owed.</small></span></label>`}
   ${form.from==='pos'||form.to==='pos'?`<small class="bzk-note">This changes the POS record of the date above. Borrowed or paid-back money changes that day's opening float.</small>`:''}
   ${owes?`<h4 class="bzq-h4">Still owed</h4><div class="bzm-owes">${owes}</div>`:''}
   ${form.edit?'':recentMoves()}`;
  shell('bzBankMove',`<div><small>Money between businesses</small><b>${form.title}</b></div>`,body,`<div class="bzd-quick">${form.edit?`<button type="button" class="ghost danger" data-bk="editDel">Delete</button>`:''}<button type="button" class="bzt-save" data-bk="doMove">${ic('check')}${form.edit?'Save changes':'Move money'}</button></div>`);
 }
 function openPay(name){
  if(!owner())return;
  const names=supplierNames();
  const body=`<p class="bzk-intro">Money you paid a supplier. It comes out of product money. Restocks already take their cost out by themselves, so use this for other payments, like money you owed or a deposit.</p>
   <div class="bzb-bal"><span>Product money</span><b>${cash(balance('products'))}</b></div>
   <label class="bza-switch bzb-once"><span><b>One-time supplier</b><small>Not added to your list. Name not needed.</small></span><input type="checkbox" id="bzbOnce"><i></i></label>
   <label class="bzsu-f">Supplier <small class="bzb-opt" hidden>optional</small><input id="bzbSup" list="bzbSupList" maxlength="100" autocomplete="off" placeholder="Choose or type a supplier" value="${esc(name||'')}"><datalist id="bzbSupList">${names.map(s=>`<option value="${esc(s)}"></option>`).join('')}</datalist></label>
   ${names.length&&!name?`<div class="bza-chips wrap">${names.slice(0,8).map(s=>`<button type="button" data-bk="supPick" data-name="${esc(s)}">${esc(s)}</button>`).join('')}</div>`:''}
   <label class="bzsu-f">Amount (₦)<input id="bzbAmt" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></label>
   <label class="bzsu-f">Note <small>optional</small><input id="bzbNote" maxlength="120" autocomplete="off" placeholder="e.g. Balance for last week's shoes"></label>`;
  shell('bzBankPay',`<div><small>Product account</small><b>Pay supplier</b></div>`,body,`<div class="bzd-quick"><button type="button" class="bzt-save" data-bk="doPay">${ic('check')}Pay supplier</button></div>`);
 }
 let st={mode:'day',key:ymd(new Date())};
 function openStatement(mode){
  if(!owner())return;
  if(mode&&mode!==st.mode){st.mode=mode;st.key=mode==='day'?ymd(new Date()):ymd(new Date()).slice(0,7);}
  const s=statement(st.mode,st.key),now=st.mode==='day'?ymd(new Date()):ymd(new Date()).slice(0,7),h=held('products');
  const body=`<div class="bzb-seg" role="tablist"><button type="button" role="tab" data-bk="stMode" data-mode="day" class="${st.mode==='day'?'on':''}">By day</button><button type="button" role="tab" data-bk="stMode" data-mode="month" class="${st.mode==='month'?'on':''}">By month</button></div>
   <div class="bzb-nav"><button type="button" data-bk="stPrev" aria-label="Earlier">${ic('back')}</button><b>${esc(label(st.mode,st.key))}</b><button type="button" data-bk="stNext" aria-label="Later" ${st.key>=now?'disabled':''}>${ic('chev')}</button></div>
   <div class="bzb-sum"><div><small>Opening</small><b>${cash(s.opening)}</b></div><div><small>Money in</small><b class="gain">${s.tin?'+':''}${cash(s.tin)}</b></div><div><small>Money out</small><b class="loss">${s.tout?'−':''}${cash(s.tout)}</b></div><div><small>Closing</small><b class="gold">${cash(s.closing)}</b></div></div>
   ${s.rows.length?`<div class="bzb-rows">${s.rows.slice().reverse().map(r=>`<button type="button" class="bzk-row bzb-row" data-bk="row" data-type="${esc(r.type)}" data-ref="${esc(r.refId)}"><div><b>${esc(r.title)}</b><small>${st.mode==='month'?esc(niceDay(r.day))+(time(r.at)?' · ':''):''}${time(r.at)}${time(r.at)||st.mode==='month'?' · ':''}${esc(r.kindLabel)}</small></div><span><strong class="${r.amount>=0?'gain':'loss'}">${r.amount>=0?'+':'−'}${cash(Math.abs(r.amount))}</strong><small>Bal. ${cash(r.balance)}</small></span></button>`).join('')}</div>`:`<div class="bzk-empty">${ic('history')}<br>No money in or out ${st.mode==='day'?'on this day':'in this month'}.</div>`}
   ${h>0?`<small class="bzk-note">${cash(h)} of product money is held for other people, so the balance you can use is ${cash(s.closing-h)}.</small>`:''}`;
  shell('bzBankSt',`<div><small>Product account</small><b>Statement</b></div>`,body,`<div class="bzd-quick"><button type="button" class="bzt-save" data-bk="pdf">${ic('share')}Share as PDF</button></div>`);
 }

 async function onClick(e){
  const el=e.currentTarget;
  if(e.target===el)return close(el);
  const b=e.target.closest('[data-bk]');if(!b||b.disabled)return;const a=b.dataset.bk;
  if(a==='close')return close(el);
  if(a==='pot'){form.payback=false;form.amt='';form[b.dataset.which]=b.dataset.pot;
   if(form.from===form.to){const keys=Object.keys(POTS).filter(k=>k!==form[b.dataset.which]);if(b.dataset.which==='from')form.to=keys[0];else form.from=keys[0];}
   return drawMove(true);}
  if(a==='doMove'){b.disabled=true;const next={from:form.from,to:form.to,amount:$('bzbAmt')?.value,note:$('bzbNote')?.value,flag:form.payback?'payback':$('bzbLoan')?.checked?'loan':'',day:$('bzbDay')?.value};
   const r=form.edit?await editMove(form.edit,next):await move(next.from,next.to,next.amount,next.note,next.flag,next.day);b.disabled=false;if(r){close(el);done(`${cash(r.amount)} ${form.edit?'saved':'moved'}`,`${POTS[r.from]} → ${POTS[r.to]}`);}return;}
  if(a==='edit')return openEdit(b.dataset.id);
  if(a==='editDel'){if(await undoMove(form.edit)){close(el);window.BURHAN_HOME?.refresh?.();}return;}
  if(a==='fixSave'&&fixing){const amt=$('bzbFixAmt')?.value;const why=fixing.kind==='move'?fixMove(fixing.id,amt,$('bzbFixNote')?.value):fixPay(fixing.id,amt,$('bzbFixName')?.value);if(why)return toast(why);close(el);fixing=null;window.BURHAN_HOME?.refresh?.();return toast('Saved.');}
  if(a==='fixUndo'&&fixing){if(await undoMove(fixing.id)){close(el);fixing=null;window.BURHAN_HOME?.refresh?.();}return;}
  if(a==='fixDel'&&fixing){if(await deleteMovement(fixing.id)){close(el);fixing=null;window.BURHAN_HOME?.refresh?.();}return;}
  if(a==='supPick'){const i=$('bzbSup');if(i)i.value=b.dataset.name;return;}
  if(a==='doPay'){b.disabled=true;const name=$('bzbSup')?.value,amt=$('bzbAmt')?.value;const r=await paySupplier(name,amt,$('bzbNote')?.value,!!$('bzbOnce')?.checked);b.disabled=false;if(r){close(el);done(`${cash(amt)} paid`,String(name||'').trim()||'One-time supplier');if($('bzSupOne'))window.BURHAN_SUPPLIERS?.one?.(String(name||'').trim().toLowerCase());}return;}
  if(a==='stMode')return openStatement(b.dataset.mode);
  if(a==='stPrev'){st.key=shiftKey(st.mode,st.key,-1);return openStatement();}
  if(a==='stNext'){st.key=shiftKey(st.mode,st.key,1);return openStatement();}
  if(a==='pdf')return sharePdf();
  if(a==='row'){
   const t=b.dataset.type,ref=b.dataset.ref;
   if(['deposit','withdraw','transfer_in','transfer_out'].includes(t))return openFix('move',ref);
   if(t==='supplier_pay'||t==='new_stock')return openFix('pay',ref);
   if(t==='sale_receipt'&&ref&&typeof window.showReceiptModal==='function')return window.showReceiptModal(ref);
  }
 }
 function onInput(e){
  if(e.target.id!=='bzbAmt')return;
  const raw=e.target.value.replace(/[^0-9.]/g,'');const [i,...d]=raw.split('.');
  const v=(i?Number(i).toLocaleString('en-NG'):'')+(d.length?'.'+d.join('').slice(0,2):'');
  if(v!==e.target.value)e.target.value=v;
 }
 function done(big,small){
  $('bzBankDone')?.remove();const el=document.createElement('div');el.id='bzBankDone';el.className='bzb-done';
  el.innerHTML=`<div><span>${ic('check')}</span><b>${esc(big)}</b><small>${esc(small)}</small></div>`;
  document.body.appendChild(el);try{navigator.vibrate?.(30);}catch(e){}
  setTimeout(()=>{el.classList.add('out');setTimeout(()=>el.remove(),300);},1400);
 }

 // ---- PDF (drawn on canvas pages, one JPEG per page, no outside library) ------------
 function pageCanvas(){const c=document.createElement('canvas');c.width=1240;c.height=1754;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);return [c,g];}
 function fit(g,text,max){text=String(text||'');if(g.measureText(text).width<=max)return text;while(text.length>1&&g.measureText(text+'…').width>max)text=text.slice(0,-1);return text+'…';}
 function drawPages(s){
  const F='"Segoe UI",Roboto,Arial,sans-serif',pages=[],W=1240,M=70;
  const biz=(window.BURHAN_ACCESS||{}).businessName||'BURHAN Business Store';
  const cols=[M,M+190,M+640,M+810,M+960];// date, details, in, out, balance(right aligned at W-M)
  const chunks=[];{let i=0,first=true;do{const per=first?28:37;chunks.push(s.rows.slice(i,i+per));i+=per;first=false;}while(i<s.rows.length);}
  chunks.forEach((rowsP,pi)=>{
   const [c,g]=pageCanvas();let y=M;
   if(pi===0){
    g.fillStyle='#0B1622';g.fillRect(0,0,W,210);g.fillStyle='#C27A22';g.fillRect(0,210,W,8);
    g.fillStyle='#F2C25B';g.font=`800 46px ${F}`;g.fillText(fit(g,biz,W-2*M),M,95);
    g.fillStyle='#EEF3F7';g.font=`600 30px ${F}`;g.fillText('Product account statement',M,145);
    g.font=`500 24px ${F}`;g.fillStyle='#B8C6D3';g.fillText(`${label(s.mode,s.key)}  ·  Printed ${new Date().toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})}`,M,185);
    y=270;
    const box=[['Opening balance',cash(s.opening),'#0E2133'],['Money in',(s.tin?'+':'')+cash(s.tin),'#14804A'],['Money out',(s.tout?'−':'')+cash(s.tout),'#C0392B'],['Closing balance',cash(s.closing),'#A9680C']];
    const bw=(W-2*M-36)/4;box.forEach(([t,v,col],i)=>{const x=M+i*(bw+12);g.fillStyle='#F2F4F7';g.fillRect(x,y,bw,110);g.fillStyle='#5B6B7B';g.font=`600 21px ${F}`;g.fillText(t,x+18,y+40);g.fillStyle=col;g.font=`800 28px ${F}`;g.fillText(fit(g,v,bw-30),x+18,y+84);});
    y+=160;
   }
   g.fillStyle='#0E2133';g.fillRect(M,y,W-2*M,50);g.fillStyle='#fff';g.font=`700 21px ${F}`;
   g.fillText('Date',cols[0]+12,y+33);g.fillText('Details',cols[1],y+33);
   g.textAlign='right';g.fillText('Money in',cols[3]-20,y+33);g.fillText('Money out',cols[4]-20,y+33);g.fillText('Balance',W-M-12,y+33);g.textAlign='left';
   y+=50;
   if(!s.rows.length){g.fillStyle='#5B6B7B';g.font=`500 24px ${F}`;g.fillText('No money in or out in this period.',M+12,y+50);}
   rowsP.forEach((r,i)=>{
    if(i%2){g.fillStyle='#F6F8FA';g.fillRect(M,y,W-2*M,40);}
    g.fillStyle='#0E2133';g.font=`500 20px ${F}`;
    const d=new Date(r.day+'T12:00:00');g.fillText(`${d.getDate()} ${MON[d.getMonth()]}${time(r.at)?' '+time(r.at):''}`,cols[0]+12,y+27);
    g.fillText(fit(g,r.title,cols[2]-cols[1]-10),cols[1],y+27);
    g.textAlign='right';
    g.fillStyle='#14804A';if(r.amount>=0)g.fillText(cash(r.amount),cols[3]-20,y+27);
    g.fillStyle='#C0392B';if(r.amount<0)g.fillText(cash(-r.amount),cols[4]-20,y+27);
    g.fillStyle='#0E2133';g.font=`700 20px ${F}`;g.fillText(cash(r.balance),W-M-12,y+27);g.textAlign='left';
    y+=40;
   });
   g.fillStyle='#8593A1';g.font=`500 19px ${F}`;
   g.fillText(`Transfers between POS, Charging, Product and personal money are not income or expenses.`,M,1754-70);
   g.textAlign='right';g.fillText(`Page ${pi+1} of ${chunks.length}`,W-M,1754-70);g.textAlign='left';
   pages.push(c);
  });
  return pages;
 }
 function b64ToBytes(b64){const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
 function bytesToB64(u){let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s);}
 function buildPdf(canvases){
  // A4 = 595 x 842 points; each page is one full-page JPEG image.
  const enc=new TextEncoder(),parts=[],offsets=[];let len=0;
  const push=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);len+=b.length;};
  const obj=(id,body)=>{offsets[id]=len;push(`${id} 0 obj\n`);body.forEach(push);push('\nendobj\n');};
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const N=canvases.length,kids=[];for(let i=0;i<N;i++)kids.push(`${3+i*3} 0 R`);
  obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2,[`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${N} >>`]);
  canvases.forEach((c,i)=>{
   const pid=3+i*3,img=pid+1,cid=pid+2;
   const jpg=b64ToBytes(c.toDataURL('image/jpeg',0.86).split(',')[1]);
   const draw=`q 595 0 0 842 0 0 cm /Im0 Do Q`;
   obj(pid,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${cid} 0 R >>`]);
   obj(img,[`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`,jpg,'\nendstream']);
   obj(cid,[`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`]);
  });
  const total=3+N*3,xref=len;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for(let i=1;i<total;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out=new Uint8Array(len);let o=0;parts.forEach(p=>{out.set(p,o);o+=p.length;});return out;
 }
 function makePdf(mode,key){const s=statement(mode||st.mode,key||st.key);return {s,bytes:buildPdf(drawPages(s))};}
 async function sharePdf(){
  try{
   const {s,bytes}=makePdf();
   const filename=`BURHAN-Product-statement-${s.key}.pdf`;
   if(typeof window.BURHAN_ANDROID_SHARE_BINARY==='function'){await window.BURHAN_ANDROID_SHARE_BINARY({filename,base64:bytesToB64(bytes),title:'Product account statement',mime:'application/pdf'});return;}
   const blob=new Blob([bytes],{type:'application/pdf'});
   const file=typeof File==='function'?new File([blob],filename,{type:'application/pdf'}):null;
   if(file&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Product account statement'});return;}
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);
   toast('Statement saved as a PDF.');
  }catch(e){if(e&&e.name==='AbortError')return;console.warn('Statement PDF failed',e);toast('The PDF could not be made. Please try again.');}
 }

 window.BURHAN_BANK={editMove,openEdit,owed,debts,openPayBack,fixMove,fixPay,openFix,personalBalance,setPersonal,moves,POTS,open:openMove,openPay,openStatement,move,undoMove,paySupplier,payNewStock,supplierPayments,statement,chargingNet,balance,
  _test:{makePdf,rows,buildPdf,drawPages}};
 window.BURHAN_BANK_BACK=()=>{for(const id of ['bzBankMove','bzBankPay','bzBankSt']){const el=$(id);if(el&&!el.classList.contains('closing')){close(el);return true;}}return false;};
})();
