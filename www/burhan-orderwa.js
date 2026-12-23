/* BURHAN: WhatsApp message to the customer about a website order (owner taps Send).
 * Accepted · Ready for pickup · On the way · Collected · Delivered.
 * Only opens WhatsApp with a ready message; it changes no order status.
 */
(function(){
 'use strict';
 if(window.BURHAN_ORDER_WA)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const toast=m=>typeof window.toast==='function'?window.toast(m):console.info(m);
 const store=()=>{try{const s=window.BURHAN_STORE_SETTINGS||{};return s.store_name||s.name||(window.BURHAN_ACCESS||{}).businessName||'BURHAN Business Store';}catch(e){return 'BURHAN Business Store';}};
 // payment account and shop pickup hours (owner's details)
 const PAY='Pay to:\nAbdulhalim Salihu\n5872203907\nMoniepoint MFB';
 const RECEIPT='After you pay, please send us the payment receipt here on WhatsApp (a screenshot is fine), so we can confirm it quickly.';
 const HOURS='8am to 10pm';
 const KINDS=[['accepted','Accepted'],['ready','Ready for pickup'],['onway','On the way'],['collected','Collected'],['delivered','Delivered']];
 const first=name=>String(name||'').trim().split(/\s+/)[0]||'';

 function text(o,kind){
  const hi=`Hello${first(o.name)?' '+first(o.name):''},`,ref=o.number?` ${o.number}`:'',tot=n(o.total)>0?` (${cash(o.total)})`:'';
  const end=`\n\nThank you,\n${store()}\n\nSee our shop online: https://burhan-style-hub.pages.dev`;
  switch(kind){
   case 'accepted':return `${hi}\n\nYour order${ref}${tot} has been accepted. We are preparing it now. We will let you know when it is ready.${n(o.due)>0?`\n\nAmount to pay: ${cash(o.due)}\n${PAY}\n\n${RECEIPT}`:''}${o.pickup?`\n\nShop pickup: ${HOURS}.`:''}${o.track?'\n\nYou can follow it on "Track my order" on our website.':''}${end}`;
   case 'ready':return `${hi}\n\nGood news! Your order${ref} is ready for pickup.${n(o.due)>0?` Amount to pay: ${cash(o.due)}.`:''} You can come to the shop any day from ${HOURS}.${n(o.due)>0?`\n\n${PAY}\n\n${RECEIPT}`:''}${end}`;
   case 'onway':return `${hi}\n\nYour order${ref} is on the way to you${o.address?` at ${o.address}`:''}.${n(o.due)>0?` Amount to pay: ${cash(o.due)}.`:''} Please keep your phone close.${end}`;
   case 'collected':return `${hi}\n\nThank you for collecting your order${ref}${tot}. We hope you enjoy it! We would love to see you again.${end}`;
   case 'delivered':return `${hi}\n\nYour order${ref}${tot} has been delivered. Thank you for shopping with us. We hope you enjoy it!${end}`;
  }
  return '';
 }
 // order from the cloud (online_orders row) or a completed website sale
 function fromOrder(r){return {name:r.customer_name,phone:r.customer_phone,number:r.order_number,total:r.total,due:n(r.total)-n(r.amount_paid||0),address:r.delivery_address,pickup:/pickup/i.test(String(r.delivery_address||'')),track:true};}
 function fromSale(s){return {name:s.customer,phone:s.phone,number:s.orderNumber,total:s.total,due:n(s.balance),address:s.deliveryAddress,pickup:/pickup/i.test(String(s.deliveryAddress||'')),track:true};}

 let cur=null,kind='accepted';
 function open(o,k){
  cur=o;kind=k||'accepted';
  $('bzOrderWa')?.remove();
  const el=document.createElement('div');el.id='bzOrderWa';el.className='bzk-back bzb bzow';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true"><div class="bzd-grab"></div><div class="bzd-head"><div><small>${esc(o.number||'Website order')} · ${esc(o.name||'Customer')}</small><b>Tell the customer</b></div><button type="button" class="bzd-x" data-ow="close" aria-label="Close">✕</button></div>
   <div class="bzk-body"><div class="bza-chips wrap" role="group" aria-label="Message">${KINDS.map(([k,t])=>`<button type="button" data-ow="kind" data-k="${k}" class="${k===kind?'on':''}">${t}</button>`).join('')}</div>
   <label class="bzsu-f">WhatsApp number<input id="bzowNum" type="tel" inputmode="tel" autocomplete="off" value="${esc(o.phone||'')}" placeholder="080…"></label>
   <label class="bzsu-f">Message <small>you can change it</small><textarea id="bzowText" rows="8">${esc(text(o,kind))}</textarea></label></div>
   <div class="bzd-quick"><button type="button" data-ow="close">Not now</button><button type="button" class="bzt-save bzk-wa" data-ow="send">${ic('whatsapp')}Send on WhatsApp</button></div></div>`;
  el.addEventListener('click',e=>{
   if(e.target===el)return close(el);
   const b=e.target.closest('[data-ow]');if(!b)return;const a=b.dataset.ow;
   if(a==='close')return close(el);
   if(a==='kind'){kind=b.dataset.k;el.querySelectorAll('[data-ow=kind]').forEach(x=>x.classList.toggle('on',x===b));const t=$('bzowText');if(t)t.value=text(cur,kind);return;}
   if(a==='send'){
    const num=typeof window.burhanWhatsAppNumber==='function'?window.burhanWhatsAppNumber($('bzowNum')?.value||''):'';
    if(!num){toast('Enter a valid phone number, like 0803 123 4567.');return;}
    const msg=$('bzowText')?.value||'';close(el);
    window.burhanOpenWhatsApp(num,msg);
   }
  });
  document.body.appendChild(el);
 }
 function close(el){if(!el||el.classList.contains('closing'))return;el.classList.add('closing');setTimeout(()=>el.remove(),180);}

 // buttons inside the order details window
 function decorate(card,order){
  const status=String(order?.status||'pending').toLowerCase();if(!card||status==='rejected'||status==='cancelled'||status==='canceled')return;
  const list=status==='pending'?[]:status==='confirmed'?[['ready','Ready for pickup'],['onway','On the way'],['accepted','Accepted']]:[['collected','Collected'],['delivered','Delivered']];
  if(!list.length)return;
  const box=document.createElement('div');box.className='bos-od-wa';
  box.innerHTML=`<div class="bos-od-section-title">WHATSAPP THE CUSTOMER</div><div class="bos-od-wabtns">${list.map(([k,t])=>`<button type="button" data-owk="${k}">${ic('whatsapp')}${t}</button>`).join('')}</div>`;
  box.addEventListener('click',e=>{const b=e.target.closest('[data-owk]');if(!b)return;open(fromOrder(order),b.dataset.owk);});
  (card.querySelector('.bos-order-detail-card')||card).appendChild(box);
 }

 window.BURHAN_ORDER_WA={open,decorate,text,fromOrder,fromSale,
  afterAccept:o=>{if(o)open(fromOrder(o),'accepted');},
  afterComplete:s=>{if(s)open(fromSale(s),'collected');}};
 window.BURHAN_ORDER_WA_BACK=()=>{const el=$('bzOrderWa');if(el&&!el.classList.contains('closing')){close(el);return true;}return false;};
})();
