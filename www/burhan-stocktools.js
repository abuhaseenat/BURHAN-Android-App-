/* BURHAN stock tools (read-only views, nothing here changes stock):
 *  - Size × colour grid for one product
 *  - "What to buy": low and sold-out items with a suggested amount, sendable on WhatsApp
 *  - Slow movers: items in stock that have not sold for 60 days
 */
(function(){
 'use strict';
 if(window.BURHAN_STOCKTOOLS)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const owner=()=>(window.BURHAN_ACCESS||{}).role!=='staff';
 const sortSizes=a=>a.every(s=>!isNaN(parseFloat(s)))?a.sort((x,y)=>parseFloat(x)-parseFloat(y)):a;

 // sold quantities per product and per variant since a date
 function soldSince(days){
  const since=Date.now()-days*864e5,p={},v={},last={};
  (DB().sales||[]).forEach(s=>{if(s.cancelled)return;const t=Date.parse(s.date)||0;(s.items||[]).forEach(x=>{const id=x.productId;if(!id)return;last[id]=Math.max(last[id]||0,t);if(t<since)return;p[id]=(p[id]||0)+n(x.qty);if(x.variantId)v[x.variantId]=(v[x.variantId]||0)+n(x.qty);});});
  return {p,v,last};
 }

 function sheet(id,title,sub,body,foot){
  $(id)?.remove();const el=document.createElement('div');el.id=id;el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="bzd-grab"></div><div class="bzd-head"><div><small>${esc(sub)}</small><b>${esc(title)}</b></div><button type="button" class="bzd-x" data-k="close" aria-label="Close">✕</button></div><div class="bzk-body">${body}</div>${foot||''}</div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-k=close]'))close(el);});
  let y0=null,dy=0;const sh=el.querySelector('.bzk-sheet');
  sh.addEventListener('touchstart',e=>{const b=sh.querySelector('.bzk-body');if(b&&b.scrollTop>2&&!e.target.closest('.bzd-head,.bzd-grab'))return;y0=e.touches[0].clientY;dy=0;},{passive:true});
  sh.addEventListener('touchmove',e=>{if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);if(dy>6){sh.style.transition='none';sh.style.transform=`translateY(${dy}px)`;}},{passive:true});
  sh.addEventListener('touchend',()=>{if(y0===null)return;y0=null;if(dy>110)return close(el);sh.style.transition='transform .2s ease';sh.style.transform='';},{passive:true});
  document.body.appendChild(el);return el;
 }
 function close(el){el.classList.add('closing');setTimeout(()=>el.remove(),180);}

 /* ---------- size × colour grid ---------- */
 function grid(pid){
  const p=(DB().products||[]).find(x=>String(x.id)===String(pid));if(!p)return;
  const vs=Array.isArray(p.variants)?p.variants:[];
  const colors=[...new Set(vs.map(v=>String(v.color||'').trim()||'—'))];
  const sizes=sortSizes([...new Set(vs.map(v=>String(v.size||'').trim()||'—'))]);
  const th=n(p.threshold)||0,sold=soldSince(30).v;
  const cell=(c,s)=>{const list=vs.filter(v=>(String(v.color||'').trim()||'—')===c&&(String(v.size||'').trim()||'—')===s);if(!list.length)return '<td class="na">·</td>';
   const q=list.reduce((a,v)=>a+n(v.qty),0),sd=list.reduce((a,v)=>a+(sold[v.id]||0),0);
   return `<td class="${q<=0?'out':q<=Math.max(1,th)?'low':'ok'}"><b>${q}</b>${sd?`<small>${sd} sold</small>`:''}</td>`;};
  const colTot=s=>vs.filter(v=>(String(v.size||'').trim()||'—')===s).reduce((a,v)=>a+n(v.qty),0);
  const rowTot=c=>vs.filter(v=>(String(v.color||'').trim()||'—')===c).reduce((a,v)=>a+n(v.qty),0);
  const body=vs.length?`<div class="bzk-legend"><span class="ok">In stock</span><span class="low">Low</span><span class="out">None left</span></div>
   <div class="bzk-tablewrap"><table class="bzk-grid"><thead><tr><th>Colour \\ Size</th>${sizes.map(s=>`<th>${esc(s)}</th>`).join('')}<th>Total</th></tr></thead>
   <tbody>${colors.map(c=>`<tr><th>${esc(c)}</th>${sizes.map(s=>cell(c,s)).join('')}<td class="tot">${rowTot(c)}</td></tr>`).join('')}</tbody>
   <tfoot><tr><th>Total</th>${sizes.map(s=>`<td class="tot">${colTot(s)}</td>`).join('')}<td class="tot all">${n(p.qty)}</td></tr></tfoot></table></div>
   <small class="bzk-note">“Sold” counts the last 30 days. Scroll sideways if there are many sizes.</small>`
   :`<div class="bzk-empty">This product has no sizes or colours.<br>${n(p.qty)} in stock.</div>`;
  sheet('bzkGrid',p.name,'Stock by size and colour',body,owner()?`<div class="bzd-quick"><button type="button" data-k="restock" data-id="${esc(p.id)}">${ic('restock')}Restock</button></div>`:'');
 }

 /* ---------- what to buy ---------- */
 function buyList(){
  const sold=soldSince(30),out=[];
  (DB().products||[]).forEach(p=>{
   if(p.productType==='supplier')return;const th=n(p.threshold)||0,qty=n(p.qty);
   if(!(qty<=0||qty<=th))return;
   const vs=(Array.isArray(p.variants)?p.variants:[]).filter(v=>n(v.qty)<=0);
   const rate=sold.p[p.id]||0,suggest=Math.max(rate-qty,th*2-qty,1);
   out.push({p,qty,rate,suggest,vs});
  });
  out.sort((a,b)=>(a.qty>0)-(b.qty>0)||b.rate-a.rate);
  return out;
 }
 function buy(){
  const list=buyList();
  const body=list.length?`<p class="bzk-intro">Items that are low or finished. The suggested amount follows what sold in the last 30 days.</p>${list.map(({p,qty,rate,suggest,vs})=>`<div class="bzk-row"><div><b>${esc(p.name)}</b><small>${qty<=0?'<em class="out">None left</em>':`<em class="low">${qty} left</em>`} · ${rate} sold in 30 days${vs.length&&p.variants?.length?` · finished: ${esc(vs.slice(0,4).map(v=>[v.color,v.size].filter(Boolean).join(' ')).join(', '))}${vs.length>4?'…':''}`:''}</small></div><label class="bzk-sug">Buy<input inputmode="numeric" data-buy="${esc(p.id)}" value="${suggest}"></label></div>`).join('')}`
   :`<div class="bzk-empty">${ic('check')}<br>Nothing to buy right now. All items are above their low-stock level.</div>`;
  sheet('bzkBuy','What to buy',`${list.length} item${list.length===1?'':'s'} to restock`,body,list.length?`<div class="bzd-quick"><button type="button" class="bzk-wa" data-k="wa">${ic('whatsapp')}Send list on WhatsApp</button></div>`:'');
 }
 function buyText(){
  const rows=[...document.querySelectorAll('#bzkBuy [data-buy]')].map(i=>{const p=(DB().products||[]).find(x=>String(x.id)===i.dataset.buy);const q=n(i.value);return p&&q>0?`• ${p.name}${p.productCode?' ('+p.productCode+')':''} × ${q}`:'';}).filter(Boolean);
  return `Hello, please I want to order:\n${rows.join('\n')}\n\nBURHAN Business Store`;
 }

 /* ---------- slow movers ---------- */
 function slow(){
  const s=soldSince(60),cut=Date.now()-60*864e5;
  const list=(DB().products||[]).filter(p=>p.productType!=='supplier'&&n(p.qty)>0&&!(s.p[p.id]>0)&&(Date.parse(p.createdAt||p.savedAt||'')||0)<cut)
   .map(p=>({p,last:s.last[p.id]||0,value:n(p.qty)*n(p.cost)})).sort((a,b)=>b.value-a.value);
  const tot=list.reduce((a,x)=>a+x.value,0);
  const days=t=>t?Math.round((Date.now()-t)/864e5):null;
  const body=list.length?`<p class="bzk-intro">In stock but not sold for 60 days or more.${owner()?` Money sitting in them: <b>${cash(tot)}</b>.`:''} Ideas: a small discount, put them in front, or post them on WhatsApp status.</p>${list.map(({p,last,value})=>`<div class="bzk-row"><div><b>${esc(p.name)}</b><small>${n(p.qty)} in stock · ${last?`last sold ${days(last)} days ago`:'never sold'}</small></div>${owner()?`<strong>${cash(value)}</strong>`:''}</div>`).join('')}`
   :`<div class="bzk-empty">${ic('check')}<br>Everything is selling. No item has gone 60 days without a sale.</div>`;
  sheet('bzkSlow','Slow movers',`${list.length} item${list.length===1?'':'s'}`,body,'');
 }

 document.addEventListener('click',e=>{
  const k=e.target.closest('[data-k]');if(!k)return;
  if(k.dataset.k==='restock'){const id=k.dataset.id;close($('bzkGrid'));if(typeof window.restock==='function')window.restock(id);return;}
  if(k.dataset.k==='wa'){window.location.href='https://wa.me/?text='+encodeURIComponent(buyText());}
 });
 window.BURHAN_STOCKTOOLS={grid,buy,slow,buyList,_test:{soldSince,buyText}};
 window.BURHAN_STOCKTOOLS_BACK=()=>{const el=document.querySelector('.bzk-back:not(.closing):not(.bzh2-away)');if(el){close(el);return true;}return false;};
})();
