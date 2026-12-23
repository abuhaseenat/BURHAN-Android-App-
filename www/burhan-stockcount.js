/* BURHAN: stock count.
 * Count the shelves product by product (and size by size). The app compares
 * what you counted with what it expected, shows the differences, and fixes them
 * through the app's own Stock Adjustment (reason "Stock count correction"), so
 * every change is logged in the product's history exactly like a manual adjustment.
 * Counting is saved on the phone as you go, so you can stop and continue later.
 */
(function(){
 'use strict';
 if(window.BURHAN_STOCKCOUNT)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??'').replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const KEY='burhan_stock_count_v1';
 const acc=()=>window.BURHAN_ACCESS||{};
 const canDo=()=>acc().role!=='staff'||acc().permissions?.['products.write']===true;
 const mainCat=p=>String(p.mainCategory||p.category||'Other');
 const vlabel=v=>[v.color,v.size].filter(Boolean).join(' / ')||'Standard';
 let state=null,cat='',view='count',qq='';

 function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){return null;}}
 function store(){localStorage.setItem(KEY,JSON.stringify(state));}
 function lines(){
  const out=[];
  (DB().products||[]).filter(p=>p.productType!=='supplier').forEach(p=>{
   const vs=Array.isArray(p.variants)?p.variants:[];
   if(vs.length)vs.forEach(v=>out.push({key:p.id+'|'+v.id,p,v,label:vlabel(v),expected:n(v.qty)}));
   else out.push({key:p.id+'|',p,v:null,label:'',expected:n(p.qty)});
  });
  return out;
 }
 function diffs(){return lines().filter(l=>state.counts[l.key]!==undefined&&state.counts[l.key]!==''&&n(state.counts[l.key])!==l.expected).map(l=>({...l,counted:n(state.counts[l.key]),delta:n(state.counts[l.key])-l.expected}));}
 function counted(){return Object.values(state.counts).filter(v=>v!==''&&v!==undefined).length;}

 function open(){
  if(!canDo())return window.toast?.('Only the owner or staff with "Manage products" can count stock.');
  state=load()||{started:new Date().toISOString(),counts:{}};view='count';cat='';qq='';
  $('bzCount')?.remove();
  const el=document.createElement('div');el.id='bzCount';
  el.innerHTML=`<div class="bzq-top"><button type="button" class="bzq-back" data-sc="close" aria-label="Back">${ic('back')}</button><div class="bzsc-title"><b>Stock count</b><small id="bzscSub"></small></div></div><div id="bzscBody" class="bzq-out"></div><div id="bzscBar" class="bzsc-bar"></div>`;
  el.addEventListener('click',onClick);el.addEventListener('input',onInput);
  document.body.appendChild(el);document.documentElement.classList.add('bzx-lock');draw();
 }
 function close(){$('bzCount')?.remove();document.documentElement.classList.remove('bzx-lock');window.BURHAN_STOCK?.render?.();}
 function draw(){
  const body=$('bzscBody'),bar=$('bzscBar');if(!body)return;
  const all=lines(),ds=diffs(),c=counted();
  $('bzscSub').textContent=`${c} of ${all.length} counted · started ${new Date(state.started).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}`;
  if(view==='count'){
   const cats=[...new Set(all.map(l=>mainCat(l.p)))];
   const q=qq.trim().toLowerCase();
   const shown=all.filter(l=>(!cat||mainCat(l.p)===cat)&&(!q||`${l.p.name} ${l.label}`.toLowerCase().includes(q)));
   const byP=new Map();shown.forEach(l=>{if(!byP.has(l.p.id))byP.set(l.p.id,[]);byP.get(l.p.id).push(l);});
   const keepFocus=document.activeElement?.id==='bzscSearch';
   body.innerHTML=`<p class="bzk-intro">Type what you count on the shelf. Leave a box empty if you have not counted it. Your counting is saved as you go.</p>
    <label class="bzq-box bzsc-search">${ic('search')}<input id="bzscSearch" type="search" placeholder="Find a product" value="${esc(qq)}" autocomplete="off"></label>
    <div class="bzq-chips bzsc-cats"><button type="button" data-cat="" class="${!cat?'on':''}">All</button>${cats.map(k=>`<button type="button" data-cat="${esc(k)}" class="${cat===k?'on':''}">${esc(k)}</button>`).join('')}</div>
    ${[...byP.values()].map(ls=>{const p=ls[0].p;return `<section class="bzsc-prod">${p.photo?`<button type="button" class="bzsc-ph" data-sc="photo" data-src="${esc(p.photo)}" aria-label="View photo of ${esc(p.name)}"><img src="${esc(p.photo)}" alt=""></button>`:`<div class="bzsc-ph">${ic('products')}</div>`}<div class="bzsc-main"><b>${esc(p.name)}</b>${ls.map(l=>{const v=state.counts[l.key];const has=v!==undefined&&v!=='';const d=has?n(v)-l.expected:0;
      return `<div class="bzsc-line"><span>${l.label?esc(l.label):'Quantity'}<small>expected ${l.expected}</small></span><em class="${has?(d===0?'ok':d>0?'up':'down'):''}">${has?(d===0?'✓':(d>0?'+':'')+d):''}</em><input inputmode="numeric" data-key="${esc(l.key)}" value="${has?esc(v):''}" placeholder="?" aria-label="Counted ${esc(p.name)} ${esc(l.label)}"><button type="button" class="bzsc-same" data-same="${esc(l.key)}" aria-label="Same as expected">=</button></div>`;}).join('')}</div></section>`;}).join('')||'<div class="bzq-empty">No products here.</div>'}`;
   if(keepFocus){const i=$('bzscSearch');i.focus();i.setSelectionRange(i.value.length,i.value.length);}
   bar.innerHTML=`<button type="button" class="ghost" data-sc="reset">Start again</button><button type="button" class="main" data-sc="review" ${c?'':'disabled'}>Review ${ds.length?`· ${ds.length} difference${ds.length===1?'':'s'}`:''}</button>`;
  }else{
   const up=ds.filter(d=>d.delta>0).reduce((a,d)=>a+d.delta,0),down=ds.filter(d=>d.delta<0).reduce((a,d)=>a-d.delta,0);
   const lostValue=ds.reduce((a,d)=>a+d.delta*n(d.p.cost),0);
   body.innerHTML=`<div class="bzq-stats"><div><small>Counted</small><b>${c}</b></div><div><small>More than expected</small><b class="gain">+${up}</b></div><div><small>Missing</small><b class="owe">−${down}</b></div></div>
    ${acc().role!=='staff'&&ds.length?`<p class="bzk-intro">Value of the difference at cost: <b class="${lostValue<0?'owe':'gain'}">${lostValue<0?'−':'+'}₦${Math.abs(Math.round(lostValue)).toLocaleString('en-NG')}</b></p>`:''}
    ${ds.length?`<section class="bzq-group"><h4>Differences <span>${ds.length}</span></h4>${ds.map(d=>`<div class="bzk-row"><div><b>${esc(d.p.name)}${d.label?' · '+esc(d.label):''}</b><small>Expected ${d.expected} · counted ${d.counted}</small></div><strong class="${d.delta>0?'gain':'owe'}">${d.delta>0?'+':''}${d.delta}</strong></div>`).join('')}</section>
     <p class="bzk-intro">Fixing will record a “Stock count correction” on each product, the same as using Adjust. You can see it in each product's History.</p>`
    :`<div class="bzk-empty">${ic('check')}<br>Everything you counted matches the app. Nothing to fix.</div>`}`;
   bar.innerHTML=`<button type="button" class="ghost" data-sc="back">Back to counting</button>${ds.length?`<button type="button" class="main" data-sc="apply">Fix ${ds.length} item${ds.length===1?'':'s'}</button>`:`<button type="button" class="main" data-sc="finish">Finish</button>`}`;
  }
 }
 // apply one difference through the app's own Stock Adjustment form
 function applyOne(d){
  if(typeof window.adjust!=='function')return false;
  window.adjust(d.p.id);
  const f=$('adjustForm');if(!f)return false;
  const set=(id,v)=>{const el=$(id);if(el){el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));}};
  if(d.v)set('adjustVariant',d.v.id);
  set('adjustReason','Stock count correction');set('adjustDirection',d.delta>0?'increase':'decrease');set('adjustQty',String(Math.abs(d.delta)));set('adjustComment',`Stock count: expected ${d.expected}, counted ${d.counted}`);
  const before=n(d.v?d.v.qty:d.p.qty);
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
  const p=(DB().products||[]).find(x=>x.id===d.p.id),v=d.v?(p?.variants||[]).find(x=>x.id===d.v.id):null;
  const after=n(v?v.qty:p?.qty);
  if($('adjustForm'))window.closeInventoryModal?.();
  return after===before+d.delta;
 }
 function apply(){
  const ds=diffs();let ok=0,fail=[];
  ds.forEach(d=>{if(applyOne(d))ok++;else fail.push(d.p.name+(d.label?' '+d.label:''));});
  if(!fail.length){localStorage.removeItem(KEY);state={started:new Date().toISOString(),counts:{}};}
  else{const keep={};ds.filter(d=>fail.includes(d.p.name+(d.label?' '+d.label:''))).forEach(d=>keep[d.key]=String(d.counted));state.counts=keep;store();}
  const body=$('bzscBody'),bar=$('bzscBar');
  body.innerHTML=`<div class="bzk-empty"><div class="bzc-tick"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div><b class="bzsc-done">${ok} item${ok===1?'':'s'} corrected</b>${fail.length?`<br><span class="owe">Could not fix: ${esc(fail.join(', '))}. They are kept so you can try again.</span>`:'<br>Stock now matches your count.'}</div>`;
  bar.innerHTML=`<button type="button" class="main" data-sc="close">Done</button>`;
  window.BURHAN_STOCK?.render?.();
 }
 function onClick(e){
  const c=e.target.closest('[data-cat]');if(c){cat=c.dataset.cat;return draw();}
  const s=e.target.closest('[data-same]');if(s){const l=lines().find(x=>x.key===s.dataset.same);if(l){state.counts[l.key]=String(l.expected);store();draw();}return;}
  const a=e.target.closest('[data-sc]')?.dataset.sc;if(!a)return;
  if(a==='close'){if(view==='review'){view='count';return draw();}return close();}
  if(a==='review'){view='review';return draw();}
  if(a==='back'){view='count';return draw();}
  if(a==='finish'){localStorage.removeItem(KEY);return close();}
  if(a==='photo'){photo(e.target.closest('[data-sc]').dataset.src);return;}
  if(a==='reset'){
   const go=()=>{state={started:new Date().toISOString(),counts:{}};store();draw();};
   if(!counted())return go();
   const ask=typeof window.burhanConfirm==='function'?window.burhanConfirm({title:'Start the count again?',message:`You have counted ${counted()} item${counted()===1?'':'s'}. Starting again clears them. Your stock does not change.`,confirmText:'Clear and start again',danger:true}):Promise.resolve(confirm('Clear everything you counted and start again?'));
   Promise.resolve(ask).then(ok=>{if(ok)go();});return;
  }
  if(a==='apply')return apply();
 }
 let t=null;
 function onInput(e){
  const i=e.target;
  if(i.id==='bzscSearch'){qq=i.value;clearTimeout(t);t=setTimeout(draw,200);return;}
  const k=i.dataset.key;if(!k)return;const v=String(i.value).replace(/[^0-9]/g,'');state.counts[k]=v;store();
  const l=lines().find(x=>x.key===k),em=i.parentElement.querySelector('em');
  if(l&&em){const has=v!=='';const d=has?n(v)-l.expected:0;em.className=has?(d===0?'ok':d>0?'up':'down'):'';em.textContent=has?(d===0?'✓':(d>0?'+':'')+d):'';}
  const ds=diffs(),btn=$('bzscBar')?.querySelector('[data-sc=review]');if(btn){btn.disabled=!counted();btn.textContent=`Review${ds.length?` · ${ds.length} difference${ds.length===1?'':'s'}`:''}`;}
  $('bzscSub').textContent=`${counted()} of ${lines().length} counted`;
 }
 window.BURHAN_STOCKCOUNT={open,_test:{diffs:()=>diffs(),state:()=>state}};
 function photo(src){
  $('bzPhotoView')?.remove();const v=document.createElement('div');v.id='bzPhotoView';v.setAttribute('role','dialog');v.setAttribute('aria-label','Photo');
  v.innerHTML=`<img src="${esc(src)}" alt=""><button type="button" aria-label="Close">✕</button>`;
  v.addEventListener('click',()=>v.remove());document.body.appendChild(v);
 }
 window.BURHAN_STOCKCOUNT_BACK=()=>{if($('bzPhotoView')){$('bzPhotoView').remove();return true;}if(!$('bzCount'))return false;if(view==='review'){view='count';draw();}else close();return true;};
})();
