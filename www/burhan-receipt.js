/* BURHAN Stage 5: receipts in a bank-app style (Moniepoint / OPay look, BURHAN colours).
 * Replaces only how the receipt LOOKS: the in-app receipt window (showReceiptModal) and the
 * shared picture (makeReceiptImage). Same buttons and the same share functions
 * (shareReceipt = WhatsApp, shareReceiptImage = picture), same receipt settings
 * (phone, address, heading, footer from BURHAN_RECEIPT_SETTINGS).
 * Old look: set window.BURHAN_RECEIPT_CLASSIC = true.
 */
(function(){
 'use strict';
 if(window.BURHAN_RECEIPT_V5)return;
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const stamp=v=>{const d=new Date(v);if(isNaN(d))return '';let h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0'),ap=h<12?'AM':'PM';h=h%12||12;return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${h}:${m} ${ap}`;};
 const cfg=()=>{const c=window.BURHAN_RECEIPT_SETTINGS?.get?.()||{};return {phone:c.showPhone!==false?String(c.phone||''):'',address:c.showAddress!==false?String(c.address||''):'',heading:String(c.heading||'Official Sales Receipt'),footer:String(c.footer||'Thank you for shopping with BURHAN Business Store!')};};
 const store=()=>(window.BURHAN_ACCESS||{}).businessName||'BURHAN Business Store';
 function info(s){
  const bal=n(s.balance),paid=n(s.paid),cancelled=!!s.cancelled;
  const rets=Array.isArray(s.returns)?s.returns:[];
  const state=cancelled?{t:rets.length?'Returned':'Cancelled',k:'bad'}:rets.length?{t:'Part returned',k:'part'}:bal>0?(paid>0?{t:'Part paid',k:'part'}:{t:'On credit',k:'part'}):{t:'Successful',k:'ok'};
  // a product saved without a title shows its category instead of the word "Product"
  const kind=x=>(DB().products||[]).find(z=>String(z.id)===String(x.productId))?.category;
  const items=(Array.isArray(s.items)?s.items:[]).map(x=>{const q=n(x.qty),u=n(x.unitPrice),dsc=n(x.discount);return {name:String(x.name||kind(x)||'Product')+(x.variantLabel?' · '+x.variantLabel:''),q,u,dsc,amt:q*(u-dsc)};});
  // each fact once: the receipt number is at the top, the date is under the amount
  const day=v=>{const d=new Date(String(v).slice(0,10)+'T12:00:00');return isNaN(d)?String(v):`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;};
  const credit=String(s.method||'').match(/^Credit(?:\s*\(deposit:\s*([^)]+)\))?/);
  const method=credit?(credit[1]?`Credit · first payment by ${credit[1]}`:'Credit'):(s.method||'—');
  const rows=[['Customer',s.customer||'Walk-in customer'],...(s.phone?[['Phone',s.phone]]:[]),['Payment',method],
   ...(s.source==='Website Order'?[['Sales channel','Website order'],['Online order',s.orderNumber||'—'],...(s.deliveryAddress?[['Delivery address',s.deliveryAddress]]:[])]:[]),
   ['Served by',s.performedBy||(s.performedByRole==='owner'?'Owner':'Staff')]];
  const sums=[...(n(s.discount)?[['Subtotal',s.subtotal??s.total],['Discount','−'+cash(s.discount)]]:[])];
  const after=[['Amount paid',s.paid],...(bal>0?[['Balance to pay',s.balance],...(s.dueDate?[['Due date',day(s.dueDate)]]:[])]:[])];
  return {state,items,rows,sums,after,bal};
 }

 // ---- in-app receipt ------------------------------------------------------------
 function show(id){
  const s=(DB().sales||[]).find(x=>String(x.id)===String(id));if(!s)return;
  try{window.closeReceiptModal?.();}catch(e){}
  const c=cfg(),I=info(s),logo=typeof BURHAN_LOGO!=='undefined'?BURHAN_LOGO:'';
  const v=x=>typeof x==='number'?cash(x):esc(x);
  const el=document.createElement('div');el.className='sale-success-backdrop bzrc-back';el.id='saleReceiptModal';el.setAttribute('role','presentation');
  el.innerHTML=`<div class="bzrc" role="dialog" aria-modal="true" aria-label="Sales receipt">
   <div class="bzrc-top"><button type="button" class="bzrc-x receipt-modal-close" aria-label="Close receipt" data-r="close">${ic('back')}</button><b>Transaction receipt</b><span></span></div>
   <div class="bzrc-paper">
    <div class="bzrc-brand">${logo?`<img src="${logo}" alt="">`:''}<div><b>${esc(store())}</b><small>${esc(c.heading)}</small></div></div>
    <div class="bzrc-amount"><small>Amount</small><strong>${cash(s.total)}</strong><span class="bzrc-state ${I.state.k}">${I.state.k==='ok'?ic('check'):''}${I.state.t}</span><em>${esc(stamp(s.date))}</em></div>
    <div class="bzrc-sec">${I.rows.map(([k,x])=>`<div class="bzrc-row"><span>${esc(k)}</span><b>${v(x)}</b></div>`).join('')}</div>
    <div class="bzrc-sec"><h4>Items · ${I.items.length}</h4>${I.items.map(x=>`<div class="bzrc-item"><div><b>${esc(x.name)}</b><small>${x.q} × ${cash(x.u)}${x.dsc?` · ${cash(x.dsc)} off each`:''}</small></div><strong>${cash(x.amt)}</strong></div>`).join('')||'<small class="bzrc-none">No items</small>'}</div>
    ${(Array.isArray(s.returns)&&s.returns.length)?`<div class="bzrc-sec bzrc-rets"><h4>Returned</h4>${s.returns.map(r=>`<div class="bzrc-item"><div><b>${esc((r.items||[]).map(x=>`${x.qty} × ${x.name||'Product'}${x.variantLabel?' · '+x.variantLabel:''}`).join(', '))}</b><small>${esc(stamp(r.date))}${r.reason?' · '+esc(r.reason):''}${n(r.debtCut)?` · debt −${cash(r.debtCut)}`:''}</small></div><strong>${n(r.refund)?'−'+cash(r.refund):'—'}</strong></div>`).join('')}</div>`:''}
    <div class="bzrc-sec bzrc-sum">${I.sums.map(([k,x])=>`<div class="bzrc-row"><span>${esc(k)}</span><b>${v(x)}</b></div>`).join('')}<div class="bzrc-row total"><span>Total</span><b>${cash(s.total)}</b></div>${I.after.map(([k,x])=>`<div class="bzrc-row${k==='Balance to pay'?' due':''}"><span>${esc(k)}</span><b>${v(x)}</b></div>`).join('')}</div>
    <div class="bzrc-foot"><p>${esc(c.footer)}</p>${c.phone||c.address?`<small>${esc([c.phone,c.address].filter(Boolean).join(' · '))}</small>`:''}</div>
    <i class="bzrc-edge" aria-hidden="true"></i>
   </div>
   <div class="bzrc-btns"><button type="button" class="bzrc-share" data-r="img">${ic('share')}Share receipt</button><button type="button" class="bzrc-wa" data-r="wa">${ic('whatsapp')}WhatsApp</button></div>
   ${window.BURHAN_RETURN?.can?.(s.id)?`<div class="bzrc-fixrow">${s.source!=='Website Order'&&!(s.returns||[]).length?`<button type="button" class="bzrc-return bzrc-fix" data-r="fix">${ic('edit')}Fix this sale</button>`:''}<button type="button" class="bzrc-return" data-r="return">${ic('back')}Return or cancel</button></div>`:''}
  </div>`;
  el.addEventListener('click',e=>{
   if(e.target===el)return window.closeReceiptModal?.();
   const b=e.target.closest('[data-r]');if(!b)return;const a=b.dataset.r;
   if(a==='close')return window.closeReceiptModal?.();
   if(a==='img')return window.shareReceiptImage?.(s.id,false);
   if(a==='wa')return window.shareReceipt?.(s.id);
   if(a==='return')return window.BURHAN_RETURN?.open?.(s.id);
   if(a==='fix')return window.BURHAN_RETURN?.fix?.(s.id);
  });
  document.body.appendChild(el);
  window.__burhanReceiptPreviousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
  window.__burhanReceiptEsc=e=>{if(e.key==='Escape')window.closeReceiptModal?.();};document.addEventListener('keydown',window.__burhanReceiptEsc);
 }

 // ---- shared picture ----------------------------------------------------------------
 async function image(s){
  const c=cfg(),I=info(s),W=1080,P=72,F='"Segoe UI",Roboto,Arial,sans-serif';
  const meas=document.createElement('canvas').getContext('2d');
  const wrap=(t,max,font)=>{meas.font=font;const out=[];let line='';String(t||'').split(/\s+/).forEach(w=>{const tt=line?line+' '+w:w;if(meas.measureText(tt).width>max&&line){out.push(line);line=w;}else line=tt;});if(line)out.push(line);return out;};
  const rowH=64,itemH=96;
  const H=640+I.rows.length*rowH+110+I.items.length*itemH+60+(I.sums.length+I.after.length+1)*rowH+10+wrap(c.footer,W-2*P-80,`600 30px ${F}`).length*42+(c.phone||c.address?50:0)+20;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const rr=(x,y,w,h,r,col)=>{g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();};
  const T=(t,x,y,font,col,al='left',max)=>{g.font=font;g.fillStyle=col;g.textAlign=al;max?g.fillText(String(t??''),x,y,max):g.fillText(String(t??''),x,y);};
  const ink='#0E2133',muted='#66768A',line='#E3E8EE',gold='#A9680C',green='#14804A';
  // one clean white page: thin gold bar, header, then the receipt (no overlapping card, no torn edge)
  g.fillStyle='#FFFFFF';g.fillRect(0,0,W,H);
  const bar=g.createLinearGradient(0,0,W,0);bar.addColorStop(0,'#C9892A');bar.addColorStop(1,'#F2C25B');g.fillStyle=bar;g.fillRect(0,0,W,12);
  let logo=null;try{logo=new Image();logo.src=typeof BURHAN_LOGO!=='undefined'?BURHAN_LOGO:'';await new Promise((r,j)=>{logo.onload=r;logo.onerror=j;});}catch(e){logo=null;}
  let y=70;
  if(logo){g.save();g.beginPath();g.arc(P+46,y+46,46,0,Math.PI*2);g.clip();g.drawImage(logo,P,y,92,92);g.restore();}
  const tx=logo?P+116:P;
  T(store(),tx,y+42,`800 36px ${F}`,ink,'left',W-tx-P-260);
  T(c.heading||'Sales receipt',tx,y+82,`600 25px ${F}`,muted,'left',W-tx-P-260);
  T('RECEIPT',W-P,y+38,`800 22px ${F}`,gold,'right');
  T(s.receiptNo||String(s.id||''),W-P,y+76,`700 25px ${F}`,ink,'right',250);
  y+=140;
  const rule=(yy,col=line,w=2)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(P,yy);g.lineTo(W-P,yy);g.stroke();};
  rule(y);y+=78;
  // amount + status
  T('Amount',W/2,y,`600 27px ${F}`,muted,'center');y+=86;T(cash(s.total),W/2,y,`900 82px ${F}`,ink,'center');y+=38;
  const st=I.state,stc=st.k==='ok'?[green,'#E6F6EE']:st.k==='bad'?['#C0392B','#FBEAEA']:[gold,'#FFF3DC'];
  g.font=`800 27px ${F}`;const sw=g.measureText(st.t).width+(st.k==='ok'?92:60);rr(W/2-sw/2,y,sw,56,28,stc[1]);
  if(st.k==='ok'){g.strokeStyle=stc[0];g.lineWidth=5;g.lineCap='round';g.beginPath();const bx=W/2-sw/2+28;g.moveTo(bx,y+28);g.lineTo(bx+9,y+37);g.lineTo(bx+25,y+19);g.stroke();T(st.t,W/2+15,y+38,`800 27px ${F}`,stc[0],'center');}
  else T(st.t,W/2,y+38,`800 27px ${F}`,stc[0],'center');
  y+=100;T(stamp(s.date),W/2,y,`500 25px ${F}`,muted,'center');y+=46;
  rule(y);y+=24;
  const L=P,R=W-P,cw=W-2*P;
  const row=(k,v,col=ink,font=`700 28px ${F}`)=>{y+=rowH-16;T(k,L,y,`500 27px ${F}`,muted);T(typeof v==='number'?cash(v):v,R,y,font,col,'right',cw*0.6);y+=16;};
  I.rows.forEach(([k,v])=>row(k,v));
  y+=24;rule(y);y+=62;T(`Items · ${I.items.length}`,L,y,`800 29px ${F}`,ink);y+=10;
  I.items.forEach(x=>{y+=itemH-40;T(x.name,L,y,`700 28px ${F}`,ink,'left',cw*0.62);T(cash(x.amt),R,y,`800 28px ${F}`,ink,'right');y+=36;T(`${x.q} × ${cash(x.u)}${x.dsc?` · ${cash(x.dsc)} off each`:''}`,L,y,`500 24px ${F}`,muted);y+=4;});
  y+=28;rule(y);y+=12;
  I.sums.forEach(([k,v])=>row(k,v));
  y+=14;rule(y,ink,3);y+=56;T('Total',L,y,`800 32px ${F}`,ink);T(cash(s.total),R,y,`900 38px ${F}`,gold,'right');y+=30;rule(y,ink,3);
  I.after.forEach(([k,v])=>k==='Balance to pay'?row(k,v,'#C0392B',`900 34px ${F}`):row(k,v));
  y+=78;
  wrap(c.footer,W-2*P,`600 29px ${F}`).forEach(ln=>{T(ln,W/2,y,`600 29px ${F}`,ink,'center');y+=42;});
  if(c.phone||c.address){T([c.phone,c.address].filter(Boolean).join(' · '),W/2,y+4,`500 24px ${F}`,muted,'center',cw);y+=50;}
  return await new Promise(r=>cv.toBlob(r,'image/png'));
 }

 function install(){
  if(window.BURHAN_RECEIPT_CLASSIC)return;
  if(typeof window.showReceiptModal==='function'&&!window.showReceiptModal.__v5){const old=window.showReceiptModal;const w=function(id){if(window.BURHAN_RECEIPT_CLASSIC)return old.apply(this,arguments);return show(id);};w.__v5=true;window.showReceiptModal=w;}
  if(typeof window.makeReceiptImage==='function'&&!window.makeReceiptImage.__v5){const oldI=window.makeReceiptImage;const w2=async function(s){if(window.BURHAN_RECEIPT_CLASSIC)return oldI.apply(this,arguments);return image(s);};w2.__v5=true;window.makeReceiptImage=w2;}
 }
 install();document.addEventListener('DOMContentLoaded',install);setTimeout(install,1500);
 window.BURHAN_RECEIPT_V5={show,image,install};
})();
