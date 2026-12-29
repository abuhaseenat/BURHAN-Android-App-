/* BURHAN total business money (APK 416, owner only).
 * For POS, Charging and Products: money in the business now + money lent out from it that is still owed
 * (+ credit customers owe, for Products) − money kept there for other people = that business's total.
 * Home shows the grand total; each business page shows its own total. Tapping opens the full list.
 * Money lent from Personal or a custom source is shown on its own line and counted in the grand total.
 */
(function(){
 'use strict';
 if(window.BURHAN_WORTH)return;
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round(x*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+Math.round(n(v)).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=v=>String(v??'').trim().toLowerCase().replace(/[ _-]/g,'');
 const isStaff=()=>(window.BURHAN_ACCESS||{}).role==='staff';
 const BIZ=[['pos','POS Float'],['charging','Charging'],['products','Products']];

 function inHand(k){
  if(k==='products'&&typeof window.BURHAN_productAvailableBalance==='function')return n(window.BURHAN_productAvailableBalance());
  return typeof window.BURHAN_financeBalance==='function'?n(window.BURHAN_financeBalance(k)):0;
 }
 function heldFor(k){
  const f=window.BURHAN_fundsHeldBySource;if(typeof f!=='function')return 0;
  return k==='products'?Math.max(n(f('products')),n(f('product'))):n(f(k));
 }
 function loanOut(l){
  try{if(window.ML?._test?.loanOutstanding)return n(window.ML._test.loanOutstanding(l));}catch(e){}
  return Math.max(0,n(l.amount)-n(l.repaid));
 }
 /** Money still out on loans, split by the source each loan was paid from. */
 function lentBySource(){
  const m=DB().moneyLent||{},out={};
  (m.loans||[]).forEach(l=>{const o=loanOut(l);if(o<=0)return;const f=Array.isArray(l.funding)&&l.funding.length?l.funding:[{sourceKey:'other',amount:1}];
   const tot=f.reduce((s,x)=>s+n(x.amount),0)||1;f.forEach(x=>{let k=norm(x.sourceKey);if(k==='product')k='products';out[k]=(out[k]||0)+o*n(x.amount)/tot;});});
  Object.keys(out).forEach(k=>out[k]=Math.round(out[k]));return out;
 }
 function credit(){return Math.round((DB().debts||[]).reduce((a,d)=>a+Math.max(0,n(d.balance)),0));}

 function calc(){
  const lent=lentBySource(),rows=BIZ.map(([k,name])=>{
   const r={key:k,name,inHand:inHand(k),lent:n(lent[k]),credit:k==='products'?credit():0,held:heldFor(k)};
   r.total=n(r.inHand+r.lent+r.credit);return r;});
  const other=Object.entries(lent).filter(([k])=>!BIZ.some(([b])=>b===k)).reduce((a,[,v])=>a+v,0);
  const business=n(rows.reduce((a,r)=>a+r.total,0));
  return {rows,otherLent:n(other),business,grand:n(business+other)};
 }
 function one(k){return calc().rows.find(r=>r.key===k);}

 function linesHTML(r){
  const L=(t,v,cls='')=>`<div class="${cls}"><span>${t}</span><b>${v}</b></div>`;
  return `<div class="bzpd-exp bzw-lines">${L('Money in it now',cash(r.inHand+r.held))}${L('Lent out, still owed',(r.lent?'+':'')+cash(r.lent))}${r.key==='products'?L('Credit customers owe',(r.credit?'+':'')+cash(r.credit)):''}${r.held>0?L('Kept for other people (not yours)','−'+cash(r.held)):''}${L('Total '+esc(r.name)+' money',cash(r.total),'tot')}</div>`;
 }

 /** Small button for a business page overview. */
 function pageLine(k){
  if(isStaff())return '';const r=one(k);if(!r)return '';
  const all=k==='products'&&r.held>0?`<button type="button" class="bzw-line" data-worth="${k}"><span>All money in it now<small style="display:block;opacity:.75">${cash(r.inHand)} yours + ${cash(r.held)} kept for others</small></span><b>${cash(r.inHand+r.held)}</b><i>›</i></button>`:'';
  return all+`<button type="button" class="bzw-line" data-worth="${k}"><span>Total with money lent${k==='products'?' and credit':''}</span><b>${cash(r.total)}</b><i>›</i></button>`;
 }
 /** Home card (owner). */
 function homeCard(){
  if(isStaff())return '';const c=calc();
  return `<button type="button" class="bzh-mini bzw-home acc-money" data-worth="all"><small>Total business money</small><b class="bzh-money">${cash(c.grand)}</b><em>POS, Charging, Products · with money lent and credit ›</em></button>`;
 }

 function open(focus){
  if(isStaff())return;
  document.getElementById('bzWorth')?.remove();
  const c=calc(),el=document.createElement('div');el.id='bzWorth';el.className='bzk-back';
  const shut=()=>{el.classList.add('closing');setTimeout(()=>el.remove(),180);};
  const rows=c.rows.slice().sort((a,b)=>(b.key===focus)-(a.key===focus));
  const body=rows.map(r=>`<section class="bzw-biz${r.key===focus?' focus':''}"><h4>${esc(r.name)}</h4>${linesHTML(r)}</section>`).join('')
   +(c.otherLent>0?`<section class="bzw-biz"><h4>Other money</h4><div class="bzpd-exp bzw-lines"><div><span>Lent from personal or other money, still owed</span><b>+${cash(c.otherLent)}</b></div></div></section>`:'')
   +`<div class="bzw-grand"><span>All your business money</span><b>${cash(c.grand)}</b><small>Money in the businesses now + money lent out + credit customers owe${c.rows.some(r=>r.held>0)?' − money kept for others':''}</small></div>`;
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="Total business money"><div class="bzd-grab"></div><div class="bzd-head"><div><small>Owner only</small><b>Total business money</b></div><button type="button" class="bzd-x" data-w="close" aria-label="Close">✕</button></div><div class="bzk-body">${body}</div><div class="bzd-quick"><button type="button" class="ghost" data-w="lent">Open Money lent</button><button type="button" class="bzt-save" data-w="close">Done</button></div></div>`;
  el.addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(e.target===el||b?.dataset.w==='close'){shut();return;}
   if(b?.dataset.w==='lent'){shut();try{window.BURHAN_HOME?.go?.('moneyLent');}catch(x){}}});
  document.body.appendChild(el);
 }

 document.addEventListener('click',e=>{const b=e.target.closest('[data-worth]');if(!b)return;e.preventDefault();e.stopPropagation();open(b.dataset.worth);},true);
 window.BURHAN_WORTH={calc,one,open,pageLine,homeCard,linesHTML};
})();
