/* BURHAN supplier book (owner only).
 * Reads suppliers from db.suppliers and from the supplier name on each product.
 * Shows what each supplier gives you, what you spent on restocks, and items to reorder.
 * The only thing it saves is an optional phone and note on the supplier record (local + backups).
 */
(function(){
 'use strict';
 if(window.BURHAN_SUPPLIERS)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const owner=()=>(window.BURHAN_ACCESS||{}).role!=='staff';
 const low=s=>String(s||'').trim().toLowerCase();
 const when=t=>{if(!t)return '';const d=new Date(t);return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'');};
 const av=name=>`<span class="bzq-av">${esc(String(name||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span>`;
 let current=null;

 function list(){
  const d=DB(),map={},since=Date.now()-30*864e5;
  const get=name=>{const k=low(name);if(!k)return null;return map[k]||(map[k]={key:k,name:String(name).trim(),rec:null,products:[],spent:0,spent30:0,restocks:[],last:0});};
  (d.suppliers||[]).forEach(s=>{const x=get(s&&s.name);if(x)x.rec=s;});
  const byId={};
  (d.products||[]).forEach(p=>{const x=get(p.supplierName);if(!x)return;x.products.push(p);byId[p.id]=x;});
  (d.history||[]).forEach(h=>{
   if(h.type!=='Restock')return;const x=byId[h.productId];if(!x)return;
   const t=Date.parse(h.date)||0,v=n(h.qty)*n(h.cost);
   x.spent+=v;if(t>=since)x.spent30+=v;x.last=Math.max(x.last,t);x.restocks.push(h);
  });
  // money paid from the product account (Pay supplier, new product stock)
  ((d.productFinance&&d.productFinance.movements)||[]).forEach(m=>{
   if(!m||!m.supplier||m.oneTime||(m.type!=='supplier_pay'&&m.type!=='new_stock'))return;const x=get(m.supplier);if(!x)return;
   const t=Date.parse(m.date)||0;x.payments=x.payments||[];x.payments.push(m);x.paid=(x.paid||0)+Math.abs(n(m.amount));x.last=Math.max(x.last,t);
   // new products bought from this supplier count as spent too (before APK 423 only restocks were counted)
   if(m.type==='new_stock'){const v=Math.abs(n(m.amount));x.spent+=v;if(t>=since)x.spent30+=v;}
  });
  const buy=window.BURHAN_STOCKTOOLS?.buyList?.()||[];
  Object.values(map).forEach(x=>{const ids=new Set(x.products.map(p=>p.id));x.reorder=buy.filter(b=>ids.has(b.p.id));});
  return Object.values(map).sort((a,b)=>b.reorder.length-a.reorder.length||b.last-a.last||a.name.localeCompare(b.name));
 }

 function shell(id,head,body,foot){
  $(id)?.remove();const el=document.createElement('div');el.id=id;el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true"><div class="bzd-grab"></div><div class="bzd-head">${head}<button type="button" class="bzd-x" data-su="close" aria-label="Close">✕</button></div><div class="bzk-body">${body}</div>${foot||''}</div>`;
  el.addEventListener('click',onClick);
  let y0=null,dy=0;const sh=el.querySelector('.bzk-sheet');
  sh.addEventListener('touchstart',e=>{const b=sh.querySelector('.bzk-body');if(b&&b.scrollTop>2&&!e.target.closest('.bzd-head,.bzd-grab'))return;y0=e.touches[0].clientY;dy=0;},{passive:true});
  sh.addEventListener('touchmove',e=>{if(y0==null)return;dy=Math.max(0,e.touches[0].clientY-y0);sh.style.transform=`translateY(${dy}px)`;},{passive:true});
  sh.addEventListener('touchend',()=>{if(y0==null)return;y0=null;sh.style.transform='';if(dy>110)close(el);});
  document.body.appendChild(el);return el;
 }
 function close(el){if(!el||el.classList.contains('closing'))return;el.classList.add('closing');setTimeout(()=>el.remove(),180);}

 function open(){
  if(!owner())return;
  const all=list();
  const body=all.length?`<p class="bzk-intro">Everyone you buy from. Tap a supplier to see their items, what you spent, and what to reorder.</p>${all.map(x=>`<button type="button" class="bzk-row bzsu-row" data-su="one" data-key="${esc(x.key)}">${av(x.name)}<div><b>${esc(x.name)}</b><small>${x.products.length} item${x.products.length===1?'':'s'}${x.last?` · last restock ${when(x.last)}`:''}${x.rec&&x.rec.phone?' · '+esc(x.rec.phone):''}</small></div><span class="bzsu-side">${x.reorder.length?`<em class="bzsu-need">${x.reorder.length} to reorder</em>`:''}<strong>${cash(x.spent30)}</strong><small>30 days</small></span></button>`).join('')}`
   :`<div class="bzk-empty">${ic('restock')}<br>No suppliers yet.<br><small>Type a supplier name when you add or edit a product, and they appear here.</small></div>`;
  shell('bzSup',`<div><small>${all.length} supplier${all.length===1?'':'s'}</small><b>Suppliers</b></div>`,body,'');
 }

 function one(key){
  const x=list().find(s=>s.key===key);if(!x)return;current=x;
  const ph=x.rec&&x.rec.phone||'',note=x.rec&&x.rec.note||'';
  const intl=ph&&typeof window.burhanWhatsAppNumber==='function'?window.burhanWhatsAppNumber(ph):'';
  const stockVal=x.products.reduce((a,p)=>a+Math.max(0,n(p.qty))*n(p.cost),0);
  const recent=x.restocks.slice().sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)).slice(0,8);
  const body=`
   <div class="bzq-stats"><div><small>Spent, 30 days</small><b>${cash(x.spent30)}</b></div><div><small>Spent, all time</small><b>${cash(x.spent)}</b></div><div><small>Stock value</small><b>${cash(stockVal)}</b></div></div>
   <div class="bzq-cbtns">${ph?`<a href="tel:${encodeURIComponent(ph)}">${ic('user')}Call</a><button type="button" data-su="wa">${ic('whatsapp')}WhatsApp</button>`:''}${x.reorder.length?`<button type="button" data-su="order">${ic('whatsapp')}Send order</button>`:''}${owner()&&window.BURHAN_BANK?`<button type="button" data-su="pay">${ic('restock')}Pay</button>`:''}<button type="button" data-su="edit">${ic('edit')}${ph?'Edit details':'Add phone'}</button></div>
   ${note?`<p class="bzk-intro">${esc(note)}</p>`:''}
   ${x.reorder.length?`<h4 class="bzq-h4">To reorder</h4>${x.reorder.map(r=>`<div class="bzk-row"><div><b>${esc(r.p.name)}</b><small>${r.qty<=0?'<em class="out">None left</em>':`<em class="low">${r.qty} left</em>`} · ${r.rate} sold in 30 days</small></div><strong>× ${r.suggest}</strong></div>`).join('')}`:''}
   <h4 class="bzq-h4">Items from ${esc(x.name)}</h4>
   ${x.products.length?x.products.map(p=>`<button type="button" class="bzk-row" data-su="prod" data-id="${esc(p.id)}"><div><b>${esc(p.name)}</b><small>${p.productType==='supplier'?'Supplier item':n(p.qty)+' in stock'} · cost ${cash(p.cost)}</small></div><strong>${cash(window.activePrice?window.activePrice(p):p.price)}</strong></button>`).join(''):'<div class="bzq-empty">No items yet.</div>'}
   ${(x.payments||[]).length?`<h4 class="bzq-h4">Paid from product money · ${cash(x.paid)}</h4>${x.payments.slice().sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)).slice(0,8).map(m=>`<div class="bzk-row"><div><b>${esc(m.type==='new_stock'?String(m.note||'').replace(/ · from .*$/,''):m.note||'Payment')}</b><small>${when(m.date)}${m.type==='new_stock'?' · new product stock':''}</small></div><strong>${cash(Math.abs(n(m.amount)))}</strong></div>`).join('')}`:''}
   <h4 class="bzq-h4">Recent restocks</h4>
   ${recent.length?recent.map(h=>`<div class="bzk-row"><div><b>${esc(h.product)}</b><small>${when(h.date)} · ${n(h.qty)} × ${cash(h.cost)}</small></div><strong>${cash(n(h.qty)*n(h.cost))}</strong></div>`).join(''):'<div class="bzq-empty">No restocks recorded yet.</div>'}`;
  shell('bzSupOne',`<div class="bzq-chead">${av(x.name)}<div><b>${esc(x.name)}</b><small>${esc(ph||'No phone saved')}</small></div></div>`,body,'');
  void intl;
 }

 function edit(){
  const x=current;if(!x)return;
  shell('bzSupEdit',`<div><small>${esc(x.name)}</small><b>Supplier details</b></div>`,
   `<label class="bzsu-f">Phone number<input id="bzsuPhone" type="tel" inputmode="tel" autocomplete="off" value="${esc(x.rec&&x.rec.phone||'')}" placeholder="e.g. 0803 123 4567"></label>
    <label class="bzsu-f">Note<textarea id="bzsuNote" rows="3" placeholder="e.g. Kano market, delivers on Thursdays">${esc(x.rec&&x.rec.note||'')}</textarea></label>`,
   `<div class="bzd-quick"><button type="button" class="bzt-save" data-su="save">Save</button></div>`);
 }
 function saveDetails(){
  const x=current,d=DB();if(!x)return;
  if(!Array.isArray(d.suppliers))d.suppliers=[];
  let r=d.suppliers.find(s=>low(s&&s.name)===x.key);
  if(!r){r={id:typeof window.uid==='function'?window.uid():'s'+Date.now().toString(36),name:x.name,createdAt:new Date().toISOString()};d.suppliers.push(r);}
  const ph=($('bzsuPhone')?.value||'').trim(),note=($('bzsuNote')?.value||'').trim();
  if(ph)r.phone=ph;else delete r.phone;
  if(note)r.note=note;else delete r.note;
  r.updatedAt=new Date().toISOString();
  if(typeof window.save==='function')window.save();
  close($('bzSupEdit'));one(x.key);
 }
 function orderText(){
  const x=current;if(!x)return '';
  return `Hello ${x.name}, please I want to order:\n${x.reorder.map(r=>`• ${r.p.name}${r.p.productCode?' ('+r.p.productCode+')':''} × ${r.suggest}`).join('\n')}\n\nBURHAN Business Store`;
 }

 function onClick(e){
  const el=e.currentTarget;
  if(e.target===el)return close(el);
  const b=e.target.closest('[data-su]');if(!b)return;const a=b.dataset.su;
  if(a==='close')return close(el);
  if(a==='one')return one(b.dataset.key);
  if(a==='edit')return edit();
  if(a==='pay'){const name=current&&current.name;window.BURHAN_BANK?.openPay(name);return;}
  if(a==='save')return saveDetails();
  if(a==='wa'){const ph=current&&current.rec&&current.rec.phone;const intl=ph&&typeof window.burhanWhatsAppNumber==='function'?window.burhanWhatsAppNumber(ph):'';window.burhanOpenWhatsApp(intl||ph||'','');return;}
  if(a==='order'){const ph=current&&current.rec&&current.rec.phone;const intl=ph&&typeof window.burhanWhatsAppNumber==='function'?window.burhanWhatsAppNumber(ph):'';window.burhanOpenWhatsApp(intl||'',orderText());return;}
  if(a==='prod'){['bzSupEdit','bzSupOne','bzSup'].forEach(id=>$(id)?.remove());setTimeout(()=>window.openItemInfo?.(b.dataset.id,'details'),60);}
 }

 window.BURHAN_SUPPLIERS={open,one,list,_test:{orderText}};
 window.BURHAN_SUPPLIERS_BACK=()=>{for(const id of ['bzSupEdit','bzSupOne','bzSup']){const el=$(id);if(el&&!el.classList.contains('closing')){close(el);return true;}}return false;};
})();
