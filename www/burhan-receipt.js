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
  const state=cancelled?{t:'Cancelled',k:'bad'}:bal>0?(paid>0?{t:'Part paid',k:'part'}:{t:'On credit',k:'part'}):{t:'Successful',k:'ok'};
  const items=(Array.isArray(s.items)?s.items:[]).map(x=>{const q=n(x.qty),u=n(x.unitPrice),dsc=n(x.discount);return {name:String(x.name||'Product')+(x.variantLabel?' · '+x.variantLabel:''),q,u,dsc,amt:q*(u-dsc)};});
  const rows=[['Receipt no.',s.receiptNo||s.id],['Date',stamp(s.date)],['Customer',s.customer||'Walk-in customer'],...(s.phone?[['Phone',s.phone]]:[]),['Payment method',s.method||'—'],
   ...(s.source==='Website Order'?[['Sales channel','Website order'],['Online order',s.orderNumber||'—'],...(s.deliveryAddress?[['Delivery address',s.deliveryAddress]]:[])]:[]),
   ['Served by',s.performedBy||(s.performedByRole==='owner'?'Owner':'Staff')]];
  const sums=[['Subtotal',s.subtotal??s.total],...(n(s.discount)?[['Discount','−'+cash(s.discount)]]:[]),['Amount paid',s.paid],...(bal>0?[['Balance to pay',s.balance],['Due date',s.dueDate?(()=>{const d=new Date(String(s.dueDate).slice(0,10)+'T12:00:00');return isNaN(d)?String(s.dueDate):`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;})():'Not set']]:[])];
  return {state,items,rows,sums,bal};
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
    <div class="bzrc-sec bzrc-sum">${I.sums.map(([k,x],i)=>`<div class="bzrc-row${k==='Balance to pay'?' due':''}"><span>${esc(k)}</span><b>${v(x)}</b></div>`).join('')}<div class="bzrc-row total"><span>Total</span><b>${cash(s.total)}</b></div></div>
    <div class="bzrc-foot"><p>${esc(c.footer)}</p>${c.phone||c.address?`<small>${esc([c.phone,c.address].filter(Boolean).join(' · '))}</small>`:''}</div>
    <i class="bzrc-edge" aria-hidden="true"></i>
   </div>
   <div class="bzrc-btns"><button type="button" class="bzrc-share" data-r="img">${ic('share')}Share receipt</button><button type="button" class="bzrc-wa" data-r="wa">${ic('whatsapp')}WhatsApp</button></div>
  </div>`;
  el.addEventListener('click',e=>{
   if(e.target===el)return window.closeReceiptModal?.();
   const b=e.target.closest('[data-r]');if(!b)return;const a=b.dataset.r;
   if(a==='close')return window.closeReceiptModal?.();
   if(a==='img')return window.shareReceiptImage?.(s.id,false);
   if(a==='wa')return window.shareReceipt?.(s.id);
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
  const H=640+I.rows.length*rowH+110+I.items.length*itemH+60+(I.sums.length+1)*rowH+100+wrap(c.footer,W-2*P-80,`600 30px ${F}`).length*42+(c.phone||c.address?50:0)+60;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const rr=(x,y,w,h,r,col)=>{g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();};
  const T=(t,x,y,font,col,al='left',max)=>{g.font=font;g.fillStyle=col;g.textAlign=al;max?g.fillText(String(t??''),x,y,max):g.fillText(String(t??''),x,y);};
  const navy='#0B1622',ink='#0E2133',muted='#66768A',line='#E6EBF1',gold='#A9680C',green='#14804A';
  // background with soft brand band
  g.fillStyle='#F2F4F7';g.fillRect(0,0,W,H);
  const grad=g.createLinearGradient(0,0,W,0);grad.addColorStop(0,'#0B1622');grad.addColorStop(1,'#172A3D');g.fillStyle=grad;g.fillRect(0,0,W,360);
  let logo=null;try{logo=new Image();logo.src=typeof BURHAN_LOGO!=='undefined'?BURHAN_LOGO:'';await new Promise((r,j)=>{logo.onload=r;logo.onerror=j;});}catch(e){logo=null;}
  if(logo){g.save();g.beginPath();g.arc(P+48,110,48,0,Math.PI*2);g.clip();g.drawImage(logo,P,62,96,96);g.restore();}
  T(store(),P+120,104,`800 38px ${F}`,'#F2C25B','left',W-P*2-130);
  T(c.heading,P+120,146,`600 26px ${F}`,'#C9D5E1','left',W-P*2-130);
  // paper card
  const cx=40,cw=W-80;let y=210;rr(cx,y,cw,H-y-70,36,'#FFFFFF');
  // amount + status
  y+=80;T('Amount',W/2,y,`600 28px ${F}`,muted,'center');y+=88;T(cash(s.total),W/2,y,`900 84px ${F}`,ink,'center');y+=40;
  const st=I.state,stc=st.k==='ok'?[green,'#E6F6EE']:st.k==='bad'?['#C0392B','#FBEAEA']:[gold,'#FFF3DC'];
  g.font=`800 28px ${F}`;const sw=g.measureText(st.t).width+(st.k==='ok'?96:64);rr(W/2-sw/2,y,sw,58,29,stc[1]);
  if(st.k==='ok'){g.strokeStyle=stc[0];g.lineWidth=5;g.lineCap='round';g.beginPath();const bx=W/2-sw/2+30;g.moveTo(bx,y+29);g.lineTo(bx+9,y+38);g.lineTo(bx+26,y+20);g.stroke();T(st.t,W/2+16,y+39,`800 28px ${F}`,stc[0],'center');}
  else T(st.t,W/2,y+39,`800 28px ${F}`,stc[0],'center');
  y+=104;T(stamp(s.date),W/2,y,`500 26px ${F}`,muted,'center');y+=50;
  // dashed rule
  const dash=yy=>{g.strokeStyle='#D5DDE6';g.lineWidth=3;g.setLineDash([12,10]);g.beginPath();g.moveTo(cx+40,yy);g.lineTo(cx+cw-40,yy);g.stroke();g.setLineDash([]);};
  dash(y);y+=30;
  const L=cx+56,R=cx+cw-56;
  const row=(k,v,col=ink,font=`700 29px ${F}`)=>{y+=rowH-16;T(k,L,y,`500 28px ${F}`,muted);T(typeof v==='number'?cash(v):v,R,y,font,col,'right',cw*0.58);y+=16;};
  I.rows.forEach(([k,v])=>row(k,v));
  y+=26;dash(y);y+=66;T(`Items · ${I.items.length}`,L,y,`800 30px ${F}`,ink);y+=10;
  I.items.forEach(x=>{y+=itemH-40;T(x.name,L,y,`700 29px ${F}`,ink,'left',cw*0.6);T(cash(x.amt),R,y,`800 29px ${F}`,ink,'right');y+=36;T(`${x.q} × ${cash(x.u)}${x.dsc?` · ${cash(x.dsc)} off each`:''}`,L,y,`500 25px ${F}`,muted);y+=4;});
  y+=30;dash(y);y+=14;
  I.sums.forEach(([k,v])=>row(k,v,k==='Balance to pay'?'#C0392B':ink));
  y+=12;rr(L-20,y,R-L+40,80,18,'#F2F4F7');T('Total',L,y+52,`800 32px ${F}`,ink);T(cash(s.total),R,y+52,`900 36px ${F}`,gold,'right');y+=130;
  wrap(c.footer,W-2*P-80,`600 30px ${F}`).forEach(ln=>{T(ln,W/2,y,`600 30px ${F}`,ink,'center');y+=42;});
  if(c.phone||c.address){T([c.phone,c.address].filter(Boolean).join(' · '),W/2,y+4,`500 25px ${F}`,muted,'center',cw-80);y+=50;}
  // zig-zag bottom edge of the paper
  const ey=H-70;g.fillStyle='#F2F4F7';g.beginPath();g.moveTo(cx,ey+2);for(let x=cx;x<=cx+cw;x+=30){g.lineTo(x+15,ey-14);g.lineTo(x+30,ey+2);}g.lineTo(cx+cw,H);g.lineTo(cx,H);g.closePath();g.fill();
  T('BURHAN · '+(s.receiptNo||s.id),W/2,H-24,`600 22px ${F}`,'#8A97A6','center');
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
