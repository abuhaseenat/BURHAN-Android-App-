/* BURHAN Stage 2: new Stock list.
 * Shown inside the existing Stock screen. The four actions call the app's own
 * restock(), adjust(), historyView() and editProduct(), so every rule, check and
 * history entry stays exactly as before. The old list is still rendered (hidden)
 * for any code that reads it.
 */
(function(){
 'use strict';
 if(window.BURHAN_STOCK)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||{};
 const owner=()=>acc().role==='owner';
 const canWrite=()=>acc().role!=='staff'||acc().permissions?.['products.write']===true;
 const mainCat=p=>String(p.mainCategory||(typeof window.burhanGuessMainCategory==='function'?window.burhanGuessMainCategory(p.category):'')||'Other');
 const state=p=>typeof window.stockState==='function'?window.stockState(p):(n(p.qty)<=0?'out':'ok');
 let cat='',q='';

 function sizes(p){
  const v=Array.isArray(p.variants)?p.variants:[];if(!v.length)return [];
  const by=new Map();
  v.forEach(x=>{const k=String(x.size||'').trim()||String(x.color||'').trim();if(!k)return;by.set(k,(by.get(k)||0)+n(x.qty));});
  const list=[...by.entries()];
  const num=list.every(([k])=>!isNaN(parseFloat(k)));
  if(num)list.sort((a,b)=>parseFloat(a[0])-parseFloat(b[0]));
  return list;
 }
 // website ad and discount signs (owner 2026-12-19)
 const AD={new:'New in',hot:'Hot deal',pick:'Our pick'};
 const onlineP=p=>n(p.onlinePrice)>0?n(p.onlinePrice):n(p.price);
 const wasLive=p=>{const d=n(p.dealPrice),w=n(p.wasPrice),pr=onlineP(p);if(!(d>0?d<pr:(w>pr&&pr>0)))return false;if(!p.wasUntil)return true;return new Date(Date.now()+3600000).toISOString().slice(0,10)<=p.wasUntil;};
 const dealPct=p=>{const d=n(p.dealPrice),pr=onlineP(p);return Math.round(d>0?(1-d/pr)*100:(1-pr/n(p.wasPrice))*100);};
 function cardHTML(p){
  const sup=p.productType==='supplier';
  const st=state(p),qty=n(p.qty);
  const chip=sup?'<span class="bzs-qty sup">Supplier</span>':st==='out'?'<span class="bzs-qty out">Out</span>':`<span class="bzs-qty ${st==='low'?'low':''}">${qty.toLocaleString('en-NG')} left</span>`;
  const photo=p.photo?`<img src="${esc(p.photo)}" alt="" loading="lazy" decoding="async">`:`<span class="bzs-nophoto">${ic('products')}</span>`;
  const own=owner();
  const flags=`<span class="bzs-flags"><button type="button" class="bzs-flag ${p.onlineVisible?'pub':'hid'}" data-flag="onlineVisible" ${own?'':'disabled'} aria-label="${p.onlineVisible?'Published on the Hub. Tap to hide':'Hidden from the Hub. Tap to publish'}">${p.onlineVisible?'<i></i>Published':'Hidden'}</button>${p.isFeatured||own?`<button type="button" class="bzs-flag ${p.isFeatured?'feat':'nofeat'}" data-flag="isFeatured" ${own?'':'disabled'}>${p.isFeatured?'★ Featured':'☆ Feature'}</button>`:''}${AD[p.hubAd?.label]?`<button type="button" class="bzs-flag ad" ${own?`data-promo="ad" data-id="${esc(p.id)}"`:'disabled'} aria-label="Banner ad on the website: ${AD[p.hubAd.label]}">AD · ${AD[p.hubAd.label]}</button>`:''}${own&&wasLive(p)?`<button type="button" class="bzs-flag deal" data-promo="deal" data-id="${esc(p.id)}" aria-label="Discount on the website">−${dealPct(p)}%</button>`:''}</span>`;
  const sz=sizes(p);
  const sizeRow=sz.length?`<div class="bzs-sizes" data-act="grid" role="button" aria-label="Show stock by size and colour">${sz.slice(0,8).map(([k,qn])=>`<span class="${qn<=0?'gone':''}">${esc(k)}</span>`).join('')}${sz.length>8?`<span>+${sz.length-8}</span>`:''}<em class="bzs-gridbtn">Grid ›</em></div>`:'';
  const w=canWrite();const dis=w?'':' class="locked" aria-disabled="true"';
  const actions=sup
   ?`<div class="bzs-actions two"><button type="button" data-act="editProduct"${dis}>${ic('edit')}<span>Edit</span></button><button type="button" data-act="convertSupplierProduct"${dis}>${ic('restock')}<span>Add to stock</span></button></div>`
   :`<div class="bzs-actions"><button type="button" data-act="restock"${dis}>${ic('restock')}<span>Restock</span></button><button type="button" data-act="adjust"${dis}>${ic('adjust')}<span>Adjust</span></button><button type="button" data-act="historyView">${ic('history')}<span>History</span></button><button type="button" data-act="editProduct"${dis}>${ic('edit')}<span>Edit</span></button></div>`;
  const meta=`${esc(mainCat(p))}${p.category&&p.category!==mainCat(p)?' · '+esc(p.category):''}${own&&!sup?` · Cost ${cash(p.cost)}`:''}`;
  return `<article class="bzs-card ${st==='out'&&!sup?'is-out':''}" data-id="${esc(p.id)}"><div class="bzs-photo" data-act="photo">${photo}${flags}</div><div class="bzs-body" data-act="open"><b class="bzs-name">${window.BURHAN_CODES?.label?.(p)?`<span class="bzx-code">${window.BURHAN_CODES.label(p)}</span> `:''}${esc(p.name)}</b><small class="bzs-meta">${meta}</small><div class="bzs-price"><strong>${cash(p.price)}</strong>${chip}</div>${sizeRow}</div>${actions}</article>`;
 }
 let sub='';
 function render(){
  const sec=$('stock');if(!sec)return;
  let root=$('bzStock');
  if(!root){root=document.createElement('div');root.id='bzStock';sec.insertBefore(root,sec.firstChild);
   root.addEventListener('input',e=>{if(e.target.id==='bzsSearch'){q=e.target.value;list();}});
   root.addEventListener('click',onClick);
   root.addEventListener('change',e=>{if(e.target.id==='bzsSub'){sub=e.target.value;render();mine=true;note();}});}
  sec.classList.add('bzs-on');
  const all=(DB().products||[]);
  const stockable=all.filter(p=>p.productType!=='supplier');
  const counts={};all.forEach(p=>{const c=mainCat(p);counts[c]=(counts[c]||0)+1;});
  const cats=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
  if(cat&&!counts[cat])cat='';
  const low=stockable.filter(p=>state(p)==='low').length,out=stockable.filter(p=>state(p)==='out').length;
  const value=stockable.reduce((a,p)=>a+n(p.qty)*n(p.cost),0);
  const fs=$('filterState')?.value||'';
  const subs={};all.forEach(p=>{const m=mainCat(p);if((!cat||m===cat)&&p.category&&p.category!==m)subs[p.category]=(subs[p.category]||0)+1;});
  if(sub&&!subs[sub])sub='';
  const subPick=Object.keys(subs).length?`<select id="bzsSub" aria-label="Sub category" style="width:auto;max-width:100%;justify-self:start;align-self:flex-start;margin:6px 0;padding:6px 10px;font-size:.85rem"><option value="">All sub categories</option>${Object.keys(subs).sort().map(c=>`<option value="${esc(c)}" ${sub===c?'selected':''}>${esc(c)} (${subs[c]})</option>`).join('')}</select>`:'';
  const head=`<div class="bzs-head"><h2>Stock</h2><div class="bzs-head-btns"><button type="button" class="bzs-ghost" data-act="categories">${ic('tag')}<span>Categories</span></button>${canWrite()?`<button type="button" class="bzs-add" data-act="add" aria-label="Add product">${ic('plus')}</button>`:''}</div></div>
   <label class="bzs-search">${ic('search')}<input id="bzsSearch" type="search" placeholder="Search name, ID, colour, size…" value="${esc(q)}" autocomplete="off"></label>
   <div class="bzs-chips" role="tablist"><button type="button" data-cat="" class="${!cat?'on':''}">All ${all.length}</button>${cats.map(c=>`<button type="button" data-cat="${esc(c)}" class="${cat===c?'on':''}">${esc(c)} ${counts[c]}</button>`).join('')}</div>${subPick}
   <div class="bzs-strip">${owner()?`<div><small>Stock value</small><b>${cash(value)}</b></div>`:''}<button type="button" data-state="low" class="${fs==='low'?'on':''}"><small>Low stock</small><b class="low">${low}</b></button><button type="button" data-state="out" class="${fs==='out'?'on':''}"><small>Out of stock</small><b class="out">${out}</b></button></div>
   <div class="bzs-tools"><button type="button" data-act="buy">${ic('cart')}<span>What to buy</span>${low+out?`<em>${low+out}</em>`:''}</button><button type="button" data-act="slow">${ic('clock')}<span>Slow movers</span></button>${(window.BURHAN_ACCESS||{}).role==='owner'&&window.BURHAN_TRIP?(()=>{const k=window.BURHAN_TRIP.toSort();return `<button type="button" data-act="trip">${ic('bag')}<span>Market trip</span>${k?`<em>${k}</em>`:''}</button>`;})():''}${canWrite()?`<button type="button" data-act="count">${ic('check')}<span>Count stock</span>${localStorage.getItem('burhan_stock_count_v1')?'<em class="go">•</em>':''}</button>`:''}</div>
   ${fs?`<button type="button" class="bzs-filter-note" data-state="">Showing: ${fs==='attention'?'low or out of stock':fs==='low'?'low stock':'out of stock'} · <u>Show all</u></button>`:''}
   <div id="bzsList" class="bzs-grid"></div>`;
  const keep=document.activeElement?.id==='bzsSearch';
  // same page as last time: keep it (rebuilding reloads every photo and flickers)
  if(root.__h===head&&$('bzsList')){list();return;}
  root.__h=head;root.innerHTML=head;if(keep){const i=$('bzsSearch');i.focus();i.setSelectionRange(i.value.length,i.value.length);}
  list();
 }
 function list(){
  const box=$('bzsList');if(!box)return;
  const fs=$('filterState')?.value||'';const qq=q.trim().toLowerCase();
  let ps=(DB().products||[]).filter(p=>{
   if(cat&&mainCat(p)!==cat)return false;
   if(sub&&p.category!==sub)return false;
   if(fs&&(fs==='attention'?state(p)==='ok'||p.productType==='supplier':state(p)!==fs||p.productType==='supplier'))return false;
   if(!qq)return true;
   const cd=window.BURHAN_CODES?.asCode?.(qq);if(cd)return String(window.BURHAN_CODES.num(p))===String(parseInt(cd,10));
   const v=Array.isArray(p.variants)?p.variants.map(x=>`${x.color||''} ${x.size||''}`).join(' '):'';
   return [p.name,p.id,p.productCode,p.sku,p.category,p.mainCategory,p.supplierName,v].map(x=>String(x||'').toLowerCase()).join(' ').includes(qq);
  });
  ps=ps.map((p,i)=>({p,i,t:Date.parse(p.createdAt||p.savedAt||p.timestamp||p.date||'')||0})).sort((a,b)=>(b.t-a.t)||(a.i-b.i)).map(x=>x.p);
  // only a batch of cards is drawn; more appear as the list is scrolled
  const key=[cat,sub,qq,fs].join('|');if(key!==listKey){listKey=key;limit=24;}
  const more=ps.length>limit?`<button type="button" class="bzs-ghost bzs-more" style="grid-column:1/-1;justify-content:center">Show more (${ps.length-limit})</button>`:'';
  const html=ps.length?ps.slice(0,limit).map(cardHTML).join('')+more:'<div class="bzs-empty">No products found. Try another name, colour, size or category.</div>';
  if(box.__h===html&&box.childElementCount)return;box.__h=html;box.innerHTML=html;
  const b=box.querySelector('.bzs-more');if(!b)return;
  const grow=()=>{if(!b.isConnected)return;limit+=24;list();};
  b.addEventListener('click',e=>{e.stopPropagation();grow();});
  if(window.IntersectionObserver){const o=new IntersectionObserver(en=>{if(en.some(x=>x.isIntersecting)){o.disconnect();grow();}},{rootMargin:'900px 0px'});o.observe(b);}
 }
 let limit=24,listKey='';
 function call(name,...a){const f=window[name];if(typeof f==='function')return f(...a);if(typeof window.toast==='function')window.toast('This action is not available.');}
 function onClick(e){
  const c=e.target.closest('[data-cat]');if(c){cat=c.dataset.cat;render();return;}
  const s=e.target.closest('[data-state]');if(s){const f=$('filterState');const v=s.dataset.state;if(f){f.value=f.value===v?'':v;}render();return;}
  const fl=e.target.closest('[data-flag]');
  const card=e.target.closest('.bzs-card');const id=card?.dataset.id;
  if(fl&&id){e.stopPropagation();if(!owner())return;const p=(DB().products||[]).find(x=>String(x.id)===id);if(!p)return;call('setProductHubFlag',p.id,fl.dataset.flag,!p[fl.dataset.flag]);setTimeout(render,50);return;}
  const b=e.target.closest('[data-act]');if(!b)return;const act=b.dataset.act;
  if(act==='categories')return call('showTab','categories');
  if(act==='add')return window.BURHAN_HOME?.product('add');
  if(act==='buy')return window.BURHAN_STOCKTOOLS?.buy();
  if(act==='trip')return window.BURHAN_TRIP?.open();
  if(act==='slow')return window.BURHAN_STOCKTOOLS?.slow();
  if(act==='count')return window.BURHAN_STOCKCOUNT?.open();
  if(!id)return;
  if(b.classList.contains('locked')){if(typeof window.toast==='function')window.toast('Only the owner can do this. Ask the owner to give you "Manage products".');return;}
  if(act==='photo'){const p=(DB().products||[]).find(x=>String(x.id)===id);if(p?.photo)return call('viewProductImage',p.id);return call('openItemInfo',id,'details');}
  if(act==='grid'){e.stopPropagation();return window.BURHAN_STOCKTOOLS?.grid(id);}
  if(act==='open')return call('openItemInfo',id,'details');
  call(act,id);
 }
 function wrap(){
  const r=window.renderStock;
  if(typeof r==='function'&&!r.__bzs){const w=function(){const out=r.apply(this,arguments);try{render();}catch(err){console.warn('BURHAN stock render failed',err);}return out;};w.__bzs=true;window.renderStock=w;}
 }
 function open(){window.BURHAN_HOME?.product('stock');setTimeout(render,80);}
 function start(){wrap();setTimeout(wrap,900);render();window.addEventListener('burhan-stock-updated',()=>render());}
 window.BURHAN_STOCK={open,render};
 // Continue where the owner stopped: the place in the list, the filters, and Stock itself after the app lock.
 const KEY='burhan_stock_place';let place={y:0,cat:'',q:'',inside:false},was=false,busy=false,locked=false,mine=false,hold=0;
 try{Object.assign(place,JSON.parse(localStorage.getItem(KEY))||{});}catch(e){}
 const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(place));}catch(e){}};
 const seen=()=>!!$('bzStock')?.offsetParent;
 const isLocked=()=>document.body.classList.contains('burhan-lock-active')||!!document.getElementById('burhanAndroidLock');
 function note(){if(!mine||busy||isLocked()||!seen()||getComputedStyle(document.body).position==='fixed')return;place.y=window.scrollY;place.n=limit;place.cat=cat;place.sub=sub;place.q=q;place.inside=true;keep();}
 function back(){
  clearInterval(hold);busy=true;mine=false;const y=place.y;if(place.cat)cat=place.cat;if(place.q)q=place.q;if(place.sub)sub=place.sub;render();
  const box=$('bzsSearch');if(box&&q)box.value=q;
  if(place.n>limit){limit=place.n;list();}
  // something scrolls to the top a moment after saving, so keep the place until the owner touches the screen
  const until=Date.now()+4000;
  hold=setInterval(()=>{if(Date.now()>until||!busy){clearInterval(hold);busy=false;return;}if(seen()&&Math.abs(window.scrollY-y)>2)window.scrollTo({top:y,behavior:'instant'});},60);
 }
 const touched=()=>{if(busy){busy=false;clearInterval(hold);}mine=seen();if(mine)note();};
 ['touchstart','pointerdown','wheel'].forEach(k=>window.addEventListener(k,touched,{capture:true,passive:true}));
 function watch(){
  if(isLocked()){locked=true;return;}
  if(locked){locked=false;was=false;if(place.inside){busy=true;open();setTimeout(back,250);was=true;}return;}
  const now=seen();if(!now)mine=false;if(now&&!was)back();
  if(now&&!place.inside){place.inside=true;keep();}
  if(!now&&was&&place.inside){place.inside=false;keep();}
  was=now;
 }
 let t=0;window.addEventListener('scroll',()=>{if(t)return;t=setTimeout(()=>{t=0;note();},120);},{passive:true});
 setInterval(watch,250);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
