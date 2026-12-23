/* BURHAN: return items or cancel a sale (owner; staff may cancel a whole sale they made).
 * Staff cannot do part returns: the cloud accepts a staff stock return only when the sale is cancelled.
 * Opened from the receipt ("Return items"). The customer brings back some or all items:
 *  - the items go back into stock (the sync sends them as a 'sale_reversal', which the cloud allows),
 *  - the sale's value goes down by what came back (shared fairly with any discount on the whole sale),
 *  - a credit sale's debt goes down first; only money really paid is given back,
 *  - the money given back comes out of products money (where sale money goes), or out of POS
 *    or charging money if the owner hands it from there.
 * Returning everything marks the sale cancelled. Each return is kept in sale.returns.
 */
(function(){
 'use strict';
 if(window.BURHAN_RETURN)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const r2=v=>Math.round((n(v)+Number.EPSILON)*100)/100;
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const toast=m=>window.toast?window.toast(m):alert(m);
 const A=()=>window.BURHAN_ACCESS||{};
 const isOwner=()=>A().role!=='staff';
 const uid=()=>typeof window.uid==='function'?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const actor=()=>{try{return window.burhanCurrentActor?.()||{};}catch(e){return {};}};
 const lineVal=x=>n(x.qty)*(n(x.unitPrice)-n(x.discount));

 function sale(id){return (DB().sales||[]).find(x=>String(x.id)===String(id));}
 // why this sale cannot be returned here ('' when it can)
 function blocker(s){
  if(!s)return 'This sale is no longer here.';
  if(s.cancelled)return 'This sale is already cancelled.';
  if(!(s.items||[]).some(x=>n(x.qty)>0))return 'Nothing is left on this sale to return.';
  if(!isOwner()){
   if(A().permissions?.['sales.update']!==true)return 'Ask the owner to return this sale.';
   if(String(s.performedByUserId||'')!==String(A().userId||''))return 'This sale was made by someone else. Ask the owner to return it.';
  }
  return '';
 }
 // what a return of these quantities is worth, and where the money goes
 function work(s,qty){
  const items=s.items||[];
  const lines=items.reduce((a,x)=>a+lineVal(x),0);
  const ratio=lines>0?n(s.total)/lines:0;
  const all=items.every((x,i)=>n(qty[i])>=n(x.qty));
  let value=0,cost=0,count=0;
  items.forEach((x,i)=>{const q=Math.min(n(qty[i]),n(x.qty));if(q<=0)return;value+=q*(n(x.unitPrice)-n(x.discount));cost+=q*n(x.unitCost);count+=q;});
  value=all?n(s.total):r2(value*ratio);
  const debtCut=Math.min(n(s.balance),value);
  const refund=r2(Math.min(n(s.paid),value-debtCut));
  return {value,cost:r2(cost),count,all,debtCut:r2(debtCut),refund};
 }

 // ---- the window ----------------------------------------------------------------
 let st=null;
 function open(id){
  const s=sale(id);const why=blocker(s);if(why)return toast(why);
  try{window.closeReceiptModal?.();}catch(e){}
  st={id:s.id,qty:(s.items||[]).map(x=>isOwner()?0:n(x.qty)),from:'products',reason:''};
  draw();
 }
 function close(){$('bzReturn')?.remove();st=null;}
 function draw(){
  const s=sale(st.id);if(!s)return close();
  const w=work(s,st.qty);
  const pots=isOwner()?[['products','Products money'],['pos','POS float'],['charging','Charging money']]:[['products','Products money']];
  let el=$('bzReturn');const keepScroll=el?.querySelector('.bzd-body')?.scrollTop||0;
  if(!el){el=document.createElement('div');el.id='bzReturn';el.className='bzk-back';document.body.appendChild(el);el.addEventListener('click',onClick);el.addEventListener('input',onInput);}
  el.innerHTML=`<div class="bzd-sheet bzk-sheet bzrt" role="dialog" aria-modal="true" aria-label="Return items"><div class="bzd-grab"></div>
   <div class="bzd-head"><div><small>${esc(s.customer||'Walk-in customer')} · ${esc(String(s.receiptNo||s.id))}</small><b>Return items</b></div><button type="button" class="bzd-x" data-rt="close" aria-label="Close">×</button></div>
   <div class="bzd-body">
    <p class="bzk-intro">${isOwner()?'Choose what the customer brought back. It goes back into stock.':'Staff can cancel the whole sale. To return only some items, ask the owner.'}</p>
    ${(s.items||[]).map((x,i)=>n(x.qty)>0?`<div class="bzrt-item"><div><b>${esc(x.name||'Product')}${x.variantLabel?` · ${esc(x.variantLabel)}`:''}</b><small>Sold ${n(x.qty)} × ${cash(n(x.unitPrice)-n(x.discount))}</small></div>
     ${!isOwner()?`<div class="bzrt-step"><span>${n(st.qty[i])}</span></div>`:''}<div class="bzrt-step"${isOwner()?'':' hidden'}><button type="button" data-rt="minus" data-i="${i}" aria-label="One less">−</button><span>${n(st.qty[i])}</span><button type="button" data-rt="plus" data-i="${i}" aria-label="One more">+</button></div></div>`:'').join('')}
    ${isOwner()?`<button type="button" class="bzrt-all" data-rt="all">${w.all?'Clear':'Return everything'}</button>`:''}
    ${w.count?`<div class="bzrt-sum">
     <div class="bzk-row"><div><small>Value coming back</small></div><strong>${cash(w.value)}</strong></div>
     ${w.debtCut>0?`<div class="bzk-row"><div><small>Taken off the customer's debt</small></div><strong>${cash(w.debtCut)}</strong></div>`:''}
     <div class="bzk-row bzrt-give"><div><small>Money to give back</small></div><strong>${cash(w.refund)}</strong></div>
     ${w.all?`<p class="bzrt-note">Everything comes back, so the sale will be cancelled.</p>`:''}
    </div>
    ${w.refund>0?`<h4 class="bzq-h4">Give the money from</h4><div class="bzrt-pots">${pots.map(([k,t])=>`<button type="button" class="${st.from===k?'on':''}" data-rt="from" data-k="${k}">${t}</button>`).join('')}</div>`:''}
    <label class="bzrt-reason">Reason (optional)<input id="bzrtReason" maxlength="120" placeholder="e.g. wrong size" value="${esc(st.reason)}"></label>
    <p class="bzrt-hint">Swapping for another item? Return this one here, then sell the new one.</p>
    <button type="button" class="bzrt-save" data-rt="save">${w.all?'Cancel the sale':'Return '+w.count+' item'+(w.count>1?'s':'')}${w.refund>0?' · give back '+cash(w.refund):''}</button>`:`<p class="bzrt-hint">Tap + on each item that came back.</p>`}
   </div></div>`;
  const b=el.querySelector('.bzd-body');if(b)b.scrollTop=keepScroll;
 }
 function onInput(e){if(e.target.id==='bzrtReason'&&st)st.reason=e.target.value;}
 function onClick(e){
  const el=$('bzReturn');if(!st)return;
  if(e.target===el)return close();
  const b=e.target.closest('[data-rt]');if(!b)return;
  const a=b.dataset.rt,s=sale(st.id);if(!s)return close();
  if(a==='close')return close();
  if((a==='minus'||a==='plus'||a==='all')&&!isOwner())return;
  if(a==='minus'||a==='plus'){const i=+b.dataset.i,max=n(s.items[i]?.qty);st.qty[i]=Math.max(0,Math.min(max,n(st.qty[i])+(a==='plus'?1:-1)));return draw();}
  if(a==='all'){const all=work(s,st.qty).all;st.qty=s.items.map(x=>all?0:n(x.qty));return draw();}
  if(a==='from'){st.from=b.dataset.k;return draw();}
  if(a==='save')return commit();
 }

 // ---- saving ----------------------------------------------------------------------
 let busy=false;
async function commit(opt){
  opt=opt||{};
  if(busy||!st)return;
  const s=sale(st.id);const why=blocker(s);if(why)return toast(why);
  const w=work(s,st.qty);if(!w.count)return toast('Tap + on each item that came back.');
  if(!isOwner()&&!w.all)return toast('Staff can only cancel the whole sale. Ask the owner to return some items.');
  const from=w.refund>0?st.from:'none';
  const msg=`${w.all?'Cancel this sale and put everything back in stock?':`Put ${w.count} item${w.count>1?'s':''} back in stock?`}${w.debtCut>0?` The debt goes down by ${cash(w.debtCut)}.`:''}${w.refund>0?` Give the customer ${cash(w.refund)} from ${from==='pos'?'POS float':from==='charging'?'charging money':'products money'}.`:''}`;
  if(!opt.fix&&!await window.burhanConfirm?.({title:w.all?'Cancel the sale?':'Return items?',message:msg,confirmText:w.all?'Cancel sale':'Return',danger:true}))return;
  busy=true;
  const d=DB();
  const before={sale:JSON.parse(JSON.stringify(s)),products:new Map(),history:(d.history||[]).slice(),debts:JSON.parse(JSON.stringify(d.debts||[])),pf:JSON.parse(JSON.stringify(d.productFinance||null))};
  const rid=uid(),now=new Date().toISOString(),reason=String(st.reason||'').trim();
  const back=[];
  try{
   s.items.forEach((x,i)=>{
    const q=Math.min(n(st.qty[i]),n(x.qty));if(q<=0)return;
    back.push({productId:x.productId,variantId:x.variantId||null,variantLabel:x.variantLabel||'',name:x.name||'',qty:q,unitPrice:n(x.unitPrice),discount:n(x.discount),unitCost:n(x.unitCost)});
    const p=(d.products||[]).find(z=>String(z.id)===String(x.productId));
    if(p&&p.productType!=='supplier'){
     if(!before.products.has(String(p.id)))before.products.set(String(p.id),JSON.parse(JSON.stringify(p)));
     if(x.variantId&&Array.isArray(p.variants)){const v=p.variants.find(z=>String(z.id)===String(x.variantId));if(v)v.qty=n(v.qty)+q;}
     p.qty=n(p.qty)+q;
     window.log?.(p,w.all?'Sale cancelled':'Sale return',q,`Returned from ${s.id}${reason?' · '+reason:''}`);
    }
   });
   const rec={id:rid,date:now,items:back,value:w.value,debtCut:w.debtCut,refund:w.refund,refundFrom:from,reason,...actor()};
   s.returns=[...(Array.isArray(s.returns)?s.returns:[]),rec];
   if(w.all){
    s.cancelled=true;s.cancelledAt=now;
   }else{
    // the sale keeps only what the customer kept
    const keep=[];s.items.forEach((x,i)=>{const q=n(x.qty)-Math.min(n(st.qty[i]),n(x.qty));if(q>0)keep.push({...x,qty:q});});
    const oldTotal=n(s.total),newTotal=r2(oldTotal-w.value),share=oldTotal>0?newTotal/oldTotal:0;
    s.items=keep;
    s.discount=r2(n(s.discount)*share);
    s.subtotal=r2(n(s.subtotal)*share);
    s.total=newTotal;
    if(s.grossProfit!=null)s.grossProfit=r2(n(s.grossProfit)-(w.value-w.cost));
   }
   s.paid=r2(n(s.paid)-w.refund);
   s.balance=r2(Math.max(0,n(s.balance)-w.debtCut));
   // the customer's debt
   if(w.debtCut>0){
    const debt=(d.debts||[]).find(x=>String(x.saleId)===String(s.id));
    if(debt){
     if(w.value>=n(debt.balance)){debt.balance=0;debt.total=n(debt.paid);}
     else{debt.balance=r2(n(debt.balance)-w.value);debt.total=r2(n(debt.total)-w.value);}
     debt.updatedAt=now;
    }
   }
   // the money given back: sale money sits in products money
   if(w.refund>0)window.BURHAN_addProductMoneyMovement?.(-w.refund,'sale_refund',`Money given back · ${s.id}${reason?' · '+reason:''}`,rid);
   if(window.save?.()===false)throw new Error('save failed');
  }catch(err){
   // put everything back exactly, without sending anything to the cloud
   const restore=()=>{
    Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,before.sale);
    before.products.forEach((snap,id)=>{const p=(d.products||[]).find(z=>String(z.id)===id);if(p){Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,snap);}});
    d.history=before.history;d.debts=before.debts;if(before.pf)d.productFinance=before.pf;
   };
   if(typeof window.burhanRestoreQuietly==='function')window.burhanRestoreQuietly(()=>{restore();window.save?.();});else restore();
   busy=false;toast('Could not save the return. Nothing was changed.');return;
  }
  busy=false;
  // POS or charging handed the money: products money gets it back from there
  if(w.refund>0&&(from==='pos'||from==='charging')&&window.BURHAN_BANK?.move){
   try{await window.BURHAN_BANK.move(from,'products',w.refund,`Refund paid from ${from==='pos'?'POS':'charging'} · ${s.id}`);}catch(e){}
  }
  close();
  try{window.closeReceiptModal?.();}catch(e){}
  try{window.renderAll?.();}catch(e){}
  try{Promise.resolve(window.BURHAN_RECORD_SYNC?.run?.({allowUpload:true})).catch(()=>{});}catch(e){}
  if(!opt.fix)toast(w.all?'Sale cancelled. Stock is back.':`Return saved. ${w.count} item${w.count>1?'s':''} back in stock.`);
  return true;
 }
 // ---- Fix this sale: cancel it (the tested return path), then the same sale opens again in checkout ----
 // to be changed and completed. Money: the old sale's money leaves products money, the new sale brings it back.
 function fixBlocker(s){
  const b=blocker(s);if(b)return b;
  if(s.source==='Website Order')return 'Website orders cannot be fixed here. Return it, then sell again.';
  if((Array.isArray(s.returns)?s.returns:[]).length)return 'Part of this sale was returned. Return the rest, then sell again.';
  if(!navigator.onLine)return 'Connect to the internet first. Sales are saved online.';
  try{if(Array.isArray(cart)&&cart.length)return 'Finish or clear the sale in the cart first.';}catch(e){}
  return '';
 }
 function payBack(s){
  const m=String(s.method||'Cash'),f={pay:'Cash'};
  if(/^Credit/.test(m)){f.pay='Credit';f.deposit=n(s.paid);const k=(m.match(/deposit:\s*([^)]+)/)||[])[1]||'Cash';f.depMethod=/pos/i.test(k)?'POS':/transfer|opay/i.test(k)?'Transfer / OPay':'Cash';f.due=s.dueDate||'';}
  else if(/^Split/.test(m)){f.pay='Split payment';const num=re=>{const x=(m.match(re)||[])[1];return x?n(x.replace(/[^0-9.]/g,'')):0;};f.split=[num(/Cash\s*([^;]+)/),num(/Transfer\s*([^;]+)/),num(/POS\s*([^;]+)/)];}
  else if(/pos/i.test(m))f.pay='POS';else if(/transfer|opay/i.test(m))f.pay='Transfer / OPay';
  return f;
 }
 async function fix(id){
  const s=sale(id);const why=fixBlocker(s);if(why)return toast(why);
  if(!await window.burhanConfirm?.({title:'Fix this sale?',message:'This sale is cancelled and opens again in checkout with the same items, prices, customer and payment. Change what was wrong, then tap Complete Sale. Until you complete it, the items stay back in stock.',confirmText:'Fix the sale'}))return;
  const items=JSON.parse(JSON.stringify(s.items||[])),f=payBack(s),keep={customer:s.customer||'',phone:s.phone||'',discount:n(s.discount),id:s.id};
  st={id:s.id,qty:(s.items||[]).map(x=>n(x.qty)),from:'products',reason:'Fixing the sale'};
  const ok=await commit({fix:true});
  if(!ok){st=null;return;}
  st=null;
  const set=(fid,v,ev='input')=>{const e=$(fid);if(e){e.value=v;e.dispatchEvent(new Event(ev,{bubbles:true}));}};
  try{cart.length=0;items.forEach(x=>{const it={...x};delete it.surplus;delete it.id;delete it.sale_id;delete it.line_number;delete it.saleItemId;cart.push(it);});}catch(e){return toast('The sale was cancelled, but the cart could not be filled. Sell it again from Sell.');}
  set('saleCustomer',keep.customer);set('salePhone',keep.phone);set('cartDiscount',keep.discount?String(keep.discount):'');
  set('salePayment',f.pay,'change');
  if(f.pay==='Credit'){set('creditDeposit',String(f.deposit||''));set('creditDepositMethod',f.depMethod,'change');set('creditDue',f.due||'');}
  if(f.split){set('splitCash',String(f.split[0]));set('splitTransfer',String(f.split[1]));set('splitPos',String(f.split[2]));}
  try{window.persistSaleDraft?.();window.renderCart?.();}catch(e){}
  window.BURHAN_SALE?.open?.();
  setTimeout(()=>{window.BURHAN_SALE?.checkout?.();toast('Change what was wrong, then tap Complete Sale.');},250);
  return true;
 }
 window.BURHAN_RETURN={open,close,blocker,work,fix,fixBlocker,can:id=>!blocker(sale(id)),canFix:id=>!fixBlocker(sale(id))};
})();
