/* BURHAN Online store, part 2: Products online, Website settings, Sync details, sign-in page.
 *  - Products online: publish / hide products on the website (same rules as the old dialog:
 *    a product needs an online price before it can be published).
 *  - Website settings: lives in the old "websiteCloud" route, so every old link and the
 *    signed-out landing still work. Signed out it is the sign-in page.
 *  - Sync details: the record-sync status, "check and sync" and conflict choices that used to
 *    sit inside the sign-in window.
 *  Nothing is removed: the old workspace stays in the page (hidden) because the store code
 *  writes its messages there.
 */
(function(){
 'use strict';
 if(window.BURHAN_STORE2)return;
 const $=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const n=v=>Number(v)||0;
 const cash=v=>'₦'+n(v).toLocaleString('en-NG',{maximumFractionDigits:2});
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||{};
 const signedIn=()=>!!acc().userId;
 const owner=()=>!!(acc().userId&&acc().role==='owner'&&acc().businessId);
 const API=()=>window.BURHAN_ONLINE_STORE;
 const st=()=>{try{return API()?.state?.()||{};}catch(e){return {};}};
 const go=id=>{if(typeof window.showTab==='function')window.showTab(id);};
 const toast=t=>{if(typeof window.toast==='function')window.toast(t);};
 const visible=id=>{const s=$(id);return !!s&&!s.classList.contains('hidden');};
 const when=t=>{const d=new Date(t);if(isNaN(d))return '';return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+', '+d.toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true});};
 const ago=t=>{const d=Date.parse(t);if(!d)return '';const m=Math.round((Date.now()-d)/6e4);return m<1?'just now':m<60?`${m} min ago`:m<1440?`${Math.round(m/60)} h ago`:`${Math.round(m/1440)} day${Math.round(m/1440)===1?'':'s'} ago`;};
 const back=()=>{if(typeof window.BURHAN_NAV_BACK==='function')window.BURHAN_NAV_BACK();else window.BURHAN_STORE?.openStore?.();};

 function page(id,cls){
  let sec=$(id);if(sec)return sec;
  sec=document.createElement('section');sec.id=id;sec.className='view hidden bzo-page '+(cls||'');
  const main=document.querySelector('main'),foot=main?.querySelector(':scope>.foot');if(foot)main.insertBefore(sec,foot);else (main||document.body).appendChild(sec);
  return sec;
 }
 function top(title,sub,extra){
  return `<div class="bzo-top bzo-top2"><button type="button" class="bzo-back" data-w="back" aria-label="Back">${ic('back')}</button><div><h2>${title}</h2><p>${sub}</p></div>${extra||''}</div>`;
 }
 /* small bottom sheet, same look as the Money action sheet */
 function sheet(id,title,body,onClick){
  $(id)?.remove();
  const el=document.createElement('div');el.id=id;el.className='bzk-back bzw-sheet';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="bzd-grab"></div><div class="bzd-head"><b class="bzw-sh">${esc(title)}</b><button type="button" class="bzd-x" data-x aria-label="Close">✕</button></div><div class="bzk-body">${body}</div></div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]')){el.remove();return;}onClick&&onClick(e,el);});
  document.body.appendChild(el);return el;
 }

 /* ======================= Products online ======================= */
 let pf='all',pq='';const busy=new Set();
 function prodCounts(){const ps=st().products||[];const pub=ps.filter(p=>p.online_visible).length;return {all:ps.length,pub,hid:ps.length-pub};}
 function drawProducts(){
  const sec=page('bzProdOnline');
  if(!sec.dataset.w){sec.dataset.w='1';sec.addEventListener('click',onProdClick);sec.addEventListener('input',e=>{if(e.target.id==='bzpoSearch'){pq=e.target.value;prodList();}});sec.addEventListener('change',onToggle);}
  const c=prodCounts();
  sec.innerHTML=`${top('Products online','Choose what customers see on your website.',`<span class="bzw-headic">${ic('products')}</span>`)}
   <div class="bzw-seg" role="tablist">${[['all','All',c.all],['pub','Published',c.pub],['hid','Unpublished',c.hid]].map(([k,l,v])=>`<button type="button" role="tab" data-w="pf" data-f="${k}" class="${pf===k?'on':''}">${l} (${v})</button>`).join('')}</div>
   <label class="bzo-search">${ic('search')}<input id="bzpoSearch" type="search" placeholder="Search products…" value="${esc(pq)}" autocomplete="off"></label>
   <div id="bzpoList" class="bzw-list"></div>
   <p class="bzw-foot">Only published products show on the website. Turn one on and customers can order it.</p>`;
  prodList();
 }
 function prodList(){
  const box=$('bzpoList');if(!box)return;
  if(!owner()){box.innerHTML=`<div class="bzo-empty">${ic('user')}<b>Sign in as the owner</b><small>Only the owner account can choose what shows on the website.</small><button type="button" class="bzo-btn" data-w="signin">Sign in</button></div>`;return;}
  const s=st();
  if(!s.loaded){box.innerHTML=[0,1,2,3].map(()=>`<div class="bzw-prow bzw-skel"><span class="bzw-pph"></span><span class="bzw-pm"><b></b><small></small></span></div>`).join('');return;}
  const qq=pq.trim().toLowerCase();
  const rows=(s.products||[]).filter(p=>(pf==='all'||(pf==='pub')===!!p.online_visible)&&(!qq||[p.name,p.category_name].join(' ').toLowerCase().includes(qq)));
  if(!rows.length){box.innerHTML=`<div class="bzo-empty">${ic('products')}<b>${qq?'No products match':pf==='pub'?'Nothing published yet':pf==='hid'?'Every product is published':'No products online yet'}</b><small>${pf==='hid'?'All your products show on the website.':'Products you add in the app show here after they upload.'}</small></div>`;return;}
  box.innerHTML=rows.map(p=>{
   const on=!!p.online_visible,price=n(p.online_price??p.price),q=n(p.qty),b=busy.has(String(p.id));
   return `<div class="bzw-prow${b?' busy':''}" data-id="${esc(p.id)}">
    <span class="bzw-pph">${p.image_url?`<img src="${esc(p.image_url)}" alt="" loading="lazy">`:ic('products')}</span>
    <span class="bzw-pm"><b>${esc(p.name)}</b><small>${esc(p.category_name||'Uncategorised')}</small><small class="bzw-pmeta">${price>0?cash(price):'<em class="warn">No online price</em>'} · <em class="${q<=0?'out':''}">${q<=0?'Out of stock':q+' in stock'}</em></small></span>
    <label class="bzw-tg"><input type="checkbox" data-w="vis" data-id="${esc(p.id)}" ${on?'checked':''} ${b?'disabled':''} aria-label="Show ${esc(p.name)} on the website"><span class="bzw-sw"></span><em class="${on?'on':''}">${on?'Published':'Hidden'}</em></label>
    <button type="button" class="bzw-dots" data-w="pmenu" data-id="${esc(p.id)}" aria-label="More for ${esc(p.name)}">⋮</button>
   </div>`;}).join('');
 }
 async function setVis(id,on){
  const api=API();if(!api?.setOnlineVisible){toast('The online store is not ready. Try again.');return;}
  busy.add(String(id));prodList();
  try{await api.setOnlineVisible(id,on);toast(on?'Published on the website':'Hidden from the website');}
  catch(e){
   if(e?.message==='NEEDS_PRICE'){toast('Set an online price first.');busy.delete(String(id));prodList();api.editProduct?.(id);return;}
   toast('Not changed: '+(e?.message||'check your internet and try again.'));
  }
  busy.delete(String(id));if(visible('bzProdOnline'))drawProducts();
 }
 function onToggle(e){const t=e.target;if(t?.dataset?.w!=='vis')return;setVis(t.dataset.id,t.checked);}
 function onProdClick(e){
  const b=e.target.closest('[data-w]');if(!b||b.dataset.w==='vis')return;const a=b.dataset.w;
  if(a==='back')return back();
  if(a==='signin')return window.BURHAN_SIGNIN_MODAL?.open?.();
  if(a==='pf'){pf=b.dataset.f;drawProducts();return;}
  if(a==='pmenu'){
   const p=(st().products||[]).find(x=>String(x.id)===b.dataset.id);if(!p)return;const on=!!p.online_visible;
   sheet('bzWAct',p.name,`<div class="bzw-acts">
     <button type="button" data-a="edit"><span>${ic('edit')}</span><b>Online price and description</b><small>Now ${n(p.online_price??p.price)>0?cash(p.online_price??p.price):'not set'}</small></button>
     <button type="button" data-a="vis"><span>${ic(on?'eyeOff':'eye')}</span><b>${on?'Hide from website':'Publish on website'}</b><small>${on?'Customers will not see it':'Customers can see and order it'}</small></button>
     <button type="button" data-a="ad" class="${adOn(p)?'on':''}"><span>${ic(adOn(p)?'starFill':'star')}</span><b>Banner ad on website</b><small>${adText(p)}</small></button>
     <button type="button" data-a="deal"><span>${ic('tag')}</span><b>Discount price</b><small>${dealText(p)}</small></button>
    </div>`,(ev,el)=>{const a=ev.target.closest('[data-a]')?.dataset.a;if(!a)return;el.remove();if(a==='edit')API()?.editProduct?.(p.id);if(a==='vis')setVis(p.id,!on);if(a==='ad')adSheet(p);if(a==='deal')dealSheet(p);});
  }
 }
 /* ---- Banner ad and discount price. Saved on the product in the app; it reaches the website with the
    next sync (inside the product's extra details), so no new cloud table is needed. ---- */
 const AD_LABELS={new:'New in',hot:'Hot deal',pick:'Our pick'};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const localProduct=id=>(DB().products||[]).find(x=>String(x.id)===String(id))||null;
 const lagosDay=(plus=0)=>new Date(Date.now()+3600000+plus*864e5).toISOString().slice(0,10);
 const niceDay=d=>{const t=new Date(d+'T12:00:00');return isNaN(t)?d:t.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});};
 const onlinePrice=p=>n(p.online_price??p.price);
 const inTime=lp=>!lp.wasUntil||lagosDay()<=lp.wasUntil;
 function dealLive(lp,price){if(!lp)return false;const d=n(lp.dealPrice);if(d>0)return d<price&&inTime(lp);const w=n(lp.wasPrice);return w>price&&price>0&&inTime(lp);}
 // Works for any product: the website copy when there is one, else this phone's product
 // (new products that have not uploaded yet, or the Online store list not loaded yet).
 function asP(x){
  const id=String(x&&typeof x==='object'?x.id:x);
  const cloud=(st().products||[]).find(c=>String(c.id)===id);if(cloud)return cloud;
  if(x&&typeof x==='object'&&'online_visible' in x)return x;
  const lp=localProduct(id);if(!lp)return null;
  return {id:lp.id,name:lp.name,online_price:n(lp.onlinePrice)>0?n(lp.onlinePrice):n(lp.price),price:n(lp.price),qty:n(lp.qty),online_visible:!!lp.onlineVisible,local:true};
 }
 const editAny=id=>{const api=API();if(api?.editProduct&&(st().products||[]).some(c=>String(c.id)===String(id)))return api.editProduct(id);window.editProduct?.(id);};
 const adOn=p=>!!AD_LABELS[localProduct(p.id)?.hubAd?.label];
 const dealOn=p=>{const lp=localProduct(p.id);return !!lp&&dealLive(lp,onlinePrice(p));};
 function adText(p){const lp=localProduct(p.id);const l=lp?.hubAd?.label;return AD_LABELS[l]?`On · ${AD_LABELS[l]}`:'Off · Show it in the top banner';}
 function dealText(p){const lp=localProduct(p.id),price=onlinePrice(p);
  if(!lp||!(n(lp.dealPrice)>0||n(lp.wasPrice)>0))return 'No discount';
  if(!dealLive(lp,price))return lp.wasUntil&&lagosDay()>lp.wasUntil?'Ended '+niceDay(lp.wasUntil):'Discount price is not lower than the price now';
  const pay=n(lp.dealPrice)>0?n(lp.dealPrice):price,was=n(lp.dealPrice)>0?price:n(lp.wasPrice);
  return `On · ${cash(was)} → ${cash(pay)}${lp.wasUntil?' · ends '+niceDay(lp.wasUntil):''}`;}
 function saveLocal(lp,apply,undo,msg){
  if(!owner()){toast('Only the owner can change the website.');return false;}
  apply();
  if(typeof window.save==='function'&&window.save()===false){undo();toast('Not saved. Try again.');return false;}
  toast(msg);if(visible('bzProdOnline'))prodList();
  try{if(document.querySelector(`[data-bzpromo="${CSS.escape(String(lp.id))}"]`))window.openItemInfo?.(lp.id,'details');}catch(e){}
  try{if(document.querySelector('#bzAdd [data-bzpromo-edit]'))window.BURHAN_PRODUCT_WIZARD?.render?.();}catch(e){}
  return true;
 }
 function adSheet(x){
  const p=asP(x);const lp=p&&localProduct(p.id);if(!lp){toast('This product is not on this phone yet. Sync first.');return;}
  const cur=lp.hubAd?.label;let pick=AD_LABELS[cur]?cur:(dealLive(lp,onlinePrice(p))?'hot':'new');
  const others=(DB().products||[]).filter(x=>x!==lp&&AD_LABELS[x.hubAd?.label]).length;
  const draw=()=>`<div class="bzw-adsh"><p class="bzw-adp">Your product shows as a slide in the top banner of the website, after your main banner.</p>
   <b class="bzw-adl">Label</b>
   <div class="bzo-chips">${Object.entries(AD_LABELS).map(([k,l])=>`<button type="button" data-l="${k}" class="${pick===k?'on':''}">${l}</button>`).join('')}</div>
   <p class="bzw-adp">You can pick as many as you like. The banner shows 3 at a time and mixes them each time a customer opens the website. If you pick fewer than 3, your newest products fill the rest.${others?` You have ${others} other pick${others===1?'':'s'}.`:''}</p>
   ${onlinePrice(p)>0&&p.online_visible&&n(p.qty)>0?'':'<p class="bzw-adp warn">It shows only when it is published, has a price and is in stock.</p>'}
   <div class="bzw-btns${cur?'':' bzw-one'}">${cur?'<button type="button" class="bzo-btn bzo-btn2" data-s="off">Remove ad</button>':''}<button type="button" class="bzo-btn" data-s="on">${cur?'Save':'Show as ad'}</button></div></div>`;
  sheet('bzWAd','Banner ad · '+p.name,draw(),(ev,el)=>{
   const c=ev.target.closest('[data-l]');if(c){pick=c.dataset.l;el.querySelector('.bzk-body').innerHTML=draw();return;}
   const btn=ev.target.closest('[data-s]');if(!btn)return;const before=lp.hubAd;
   if(btn.dataset.s==='off'){if(saveLocal(lp,()=>{delete lp.hubAd;},()=>{lp.hubAd=before;},'Ad removed from the website banner'))el.remove();return;}
   const at=cur===pick&&before?.at?before.at:new Date().toISOString();
   if(saveLocal(lp,()=>{lp.hubAd={label:pick,at};},()=>{if(before)lp.hubAd=before;else delete lp.hubAd;},'Saved. The ad shows on the website after sync.'))el.remove();
  });
 }
 function dealSheet(x){
  const p=asP(x);const lp=p&&localProduct(p.id);if(!lp){toast('This product is not on this phone yet. Sync first.');return;}
  const price=onlinePrice(p);
  if(price<=0){toast('Set a price first.');editAny(p.id);return;}
  // owner 2026-12-19: type the price the customer pays. The normal price is not changed;
  // the website shows and charges the discount price until the end day, then the normal price comes back.
  const has=n(lp.dealPrice)>0||n(lp.wasPrice)>0;
  let until=has?String(lp.wasUntil||''):lagosDay(7),choice=has?(lp.wasUntil?'date':'none'):'7';
  const opts=[['3','3 days'],['7','1 week'],['14','2 weeks'],['30','1 month'],['none','No end date'],['date','Pick a date']];
  const start=n(lp.dealPrice)>0?String(lp.dealPrice):'';
  const body=`<div class="bzw-adsh bzw-form"><p class="bzw-adp">Normal price on the website: <b>${cash(price)}</b>. Customers see it crossed out next to your discount price.</p>
   <label>Discount price (what the customer pays)<input id="bzDealNew" type="text" inputmode="decimal" autocomplete="off" placeholder="Lower than ${esc(cash(price))}" value="${esc(start)}"></label>
   <div class="bzo-chips bzw-pct"><small>Or take off</small>${[10,15,20,30].map(k=>`<button type="button" data-pct="${k}">${k}%</button>`).join('')}</div>
   <b class="bzw-adl">How long</b>
   <div class="bzo-chips">${opts.map(([k,l])=>`<button type="button" data-d="${k}" class="${choice===k?'on':''}">${l}</button>`).join('')}</div>
   <label id="bzDealDateL" ${choice==='date'?'':'hidden'}>Last day of the offer<input id="bzDealDate" type="date" min="${lagosDay()}" value="${esc(until&&choice==='date'?until:lagosDay(7))}"></label>
   <p class="bzw-adp" id="bzDealSay"></p>
   <div class="bzw-btns${has?'':' bzw-one'}">${has?'<button type="button" class="bzo-btn bzo-btn2" data-s="off">Remove discount</button>':''}<button type="button" class="bzo-btn" data-s="on">Save discount</button></div></div>`;
  const el=sheet('bzWDeal','Discount · '+p.name,body,(ev,el)=>{
   const pc=ev.target.closest('[data-pct]');
   if(pc){el.querySelector('#bzDealNew').value=String(Math.round(price*(100-Number(pc.dataset.pct))/100/50)*50);say();return;}
   const d=ev.target.closest('[data-d]');
   if(d){choice=d.dataset.d;el.querySelectorAll('[data-d]').forEach(b=>b.classList.toggle('on',b===d));el.querySelector('#bzDealDateL').hidden=choice!=='date';say();return;}
   const btn=ev.target.closest('[data-s]');if(!btn)return;
   const keys=['dealPrice','wasPrice','wasUntil'],before={};keys.forEach(k=>before[k]=lp[k]);
   const undo=()=>keys.forEach(k=>{if(before[k]===undefined)delete lp[k];else lp[k]=before[k];});
   const clear=()=>keys.forEach(k=>delete lp[k]);
   if(btn.dataset.s==='off'){if(saveLocal(lp,clear,undo,'Discount removed'))el.remove();return;}
   const r=read();if(r.err){toast(r.err);return;}
   if(saveLocal(lp,()=>{clear();lp.dealPrice=r.d;lp.wasUntil=r.u;},undo,'Saved. The discount shows on the website after sync.'))el.remove();
  });
  const read=()=>{
   const d=Number(String(el.querySelector('#bzDealNew').value).replace(/[₦,\s]/g,''));
   if(!String(el.querySelector('#bzDealNew').value).trim())return {err:'Type the discount price.',empty:true};
   if(!Number.isFinite(d)||d<=0||d>=price)return {err:`The discount price must be lower than ${cash(price)}.`};
   let u='';if(choice==='date'){u=el.querySelector('#bzDealDate').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(u)||u<lagosDay())return {err:'Pick a day from today on.'};}
   else if(choice!=='none')u=lagosDay(Number(choice)-1);
   return {d:Math.round(d*100)/100,u};
  };
  const say=()=>{const r=read(),box=el.querySelector('#bzDealSay');if(!box)return;
   box.innerHTML=r.err?(r.empty?'':`<span class="warn">${esc(r.err)}</span>`):`Customers pay <b>${cash(r.d)}</b> <s>${cash(price)}</s> · <b>${Math.round((1-r.d/price)*100)}% off</b>${r.u?`, until the end of ${niceDay(r.u)}`:', until you remove it'}. Then the normal price comes back by itself.`;};
  el.addEventListener('input',say);el.addEventListener('change',say);say();
 }
 // The two rows shown inside a product (its page and its Edit screen). Owner only.
 function promoRows(id,edit){
  if(!owner())return '';const p=asP(id);if(!p||!localProduct(p.id))return '';
  return `<div class="bzw-acts bzw-promo" ${edit?'data-bzpromo-edit="1"':''} data-bzpromo="${esc(p.id)}">
   <button type="button" data-promo="ad" data-id="${esc(p.id)}" class="${adOn(p)?'on':''}"><span>${ic(adOn(p)?'starFill':'star')}</span><b>Banner ad on website</b><small>${adText(p)}</small></button>
   <button type="button" data-promo="deal" data-id="${esc(p.id)}" class="${dealOn(p)?'on':''}"><span>${ic('tag')}</span><b>Discount price</b><small>${dealText(p)}</small></button>
  </div>`;
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-promo]');if(!b)return;e.preventDefault();e.stopPropagation();(b.dataset.promo==='ad'?adSheet:dealSheet)(b.dataset.id);},true);
 // product page (Item information → Details): add the rows above Restock / Adjust
 function wrapDetails(){
  const f=window.itemDetailsContent;if(typeof f!=='function'||f.__promo)return;
  const w=function(p){const html=f.apply(this,arguments);try{const rows=promoRows(p?.id,false);if(!rows)return html;const at=html.indexOf('<div class="row">');return at<0?html+rows:html.slice(0,at)+rows+html.slice(at);}catch(e){return html;}};
  w.__promo=true;window.itemDetailsContent=w;
 }
 wrapDetails();setTimeout(wrapDetails,1500);
 function openProducts(){drawProducts();go('bzProdOnline');window.scrollTo({top:0,behavior:'instant'});if(owner()&&navigator.onLine)API()?.load?.();}

 /* ======================= Sync details ======================= */
 const queue=()=>{try{return window.BURHAN_SYNC_QUEUE?.getState?.()||{};}catch(e){return {};}};
 const WHAT=[['products','Products and stock','Products, categories'],['sale','Sales and receipts','Sales, items, payments'],['credit','Credit and repayments','Debts, debt payments'],['expenses','Expenses and daily records','Expenses, POS, charging'],['history','Activity and staff','Activity history, staff access']];
 let syncBusy=false,syncKey='';
 // ---- Changes waiting to upload: what each one is, why it waits, and a way out ----
 const TBL={products:'Product',categories:'Category',sales:'Sale',debts:'Credit',expenses:'Expense',pos_records:'POS day',charging_records:'Charging day',activity_history:'Activity line',debt_payments:'Credit payment'};
 const OPW={INSERT:'new',UPDATE:'changed',DELETE:'deleted'};
 function opName(o){const r=o.record_data||{};const t=r.name||r.customerName||r.customer||r.description||r.note||r.category||r.date||'';return String(t).slice(0,40);}
 function opWhy(o){
  const e=String(o.last_error||''),st=String(o.state||'');
  if(/Sale deletion/i.test(e))return ['A deleted sale. The cloud never deletes sales, so this cannot upload. Remove it from this list. The sale stays in the cloud.',true];
  if(/photos are still loading/i.test(e))return ['Its photos were still loading. Tap Sync now again.',false];
  if(/permission|not allow|Only the business owner/i.test(e)||st==='blocked_permission')return ['This account is not allowed to send this change.',true];
  if(st==='blocked_stock')return ['Waiting for a stock change that goes with it.',false];
  if(st==='conflict')return ['Waiting for your choice above.',false];
  if(st==='failed')return ['The cloud did not accept it'+(e?': '+e.slice(0,140):'.'),true];
  return ['Waiting to upload.',false];
 }
 function waitList(q){
  const ops=(q.operations||[]).slice(0,30);if(!ops.length)return '';
  return `<h3 class="bzw-h">Waiting to upload</h3>${ops.map(o=>{const [why,stuck]=opWhy(o),nm=opName(o);
   return `<div class="bzw-conf${stuck?' hold':''}"><b>${esc(TBL[o.table_name]||label2(o.table_name))} · ${OPW[o.operation]||'changed'}${nm?' · '+esc(nm):''}</b><small>${esc(why)}</small>${o.captured_at?`<small class="bzw-id">Saved ${esc(ago(o.captured_at))}</small>`:''}${stuck?`<div class="bzw-cbtn"><button type="button" data-w="drop" data-op="${esc(o.operation_id)}" class="alt">Remove from list</button></div>`:''}</div>`;}).join('')}`;
 }
 const label2=t=>String(t||'record').replace(/_/g,' ').replace(/^\w/,m=>m.toUpperCase());
 function dropOp(id){
  const o=(queue().operations||[]).find(x=>x.operation_id===id);if(!o)return;
  sheet('bzWDrop','Remove from upload list?',`<div class="bzw-adsh"><p class="bzw-adp">This change stays on this phone but will <b>not</b> go to the cloud. Your other records are not touched.</p><div class="bzw-btns"><button type="button" class="bzo-btn bzo-btn2" data-x>Keep it</button><button type="button" class="bzo-btn" data-s="drop">Remove</button></div></div>`,(ev,el)=>{
   if(!ev.target.closest('[data-s="drop"]'))return;
   try{window.BURHAN_SYNC_QUEUE.discardOperations([id]);window.dispatchEvent(new Event('burhan-sync-state'));toast('Removed from the upload list');}catch(e){toast('Not removed. Try again.');}
   el.remove();drawSync(true);});
 }
 // ---- "Check first": plain comparison of this phone and the cloud ----
 const CHK=[['products','Products'],['categories','Categories'],['sales','Sales'],['debts','Credit'],['expenses','Expenses'],['pos_records','POS days'],['charging_records','Charging days'],['activity_history','Activity lines']];
 async function checkFirst(){
  const r=window.BURHAN_RECORD_SYNC;if(!r?.preview){toast('Sync is not ready yet. Sign in first.');return;}
  const el=sheet('bzWCheck','Phone and cloud check',`<div class="bzw-adsh"><p class="bzw-adp">Checking your records…</p></div>`);
  let rep;try{rep=await r.preview();}catch(err){el.querySelector('.bzk-body').innerHTML=`<div class="bzw-adsh"><p class="bzw-adp warn">Could not check: ${esc(err?.message||'check your internet')}</p></div>`;return;}
  const lo=rep.localOnly||{},phoneOnly=Object.values(lo).reduce((a,v)=>a+(Number(v)||0),0),q=rep.queued||0;
  const ok=!phoneOnly&&!q&&!rep.conflicts;
  const head=ok?'Your phone and the cloud match.':[q?`${q} change${q===1?'':'s'} waiting to upload`:'',phoneOnly?`${phoneOnly} record${phoneOnly===1?' is':'s are'} only on this phone`:'',rep.conflicts?`${rep.conflicts} need your choice`:''].filter(Boolean).join(' · ');
  el.querySelector('.bzk-body').innerHTML=`<div class="bzw-adsh">
   <section class="bzw-hero ${ok?'ok':'wait'}"><span class="bzw-hic">${ic(ok?'check':'history')}</span><div><b>${esc(head)}</b><small>${esc(rep.business||'')} · ${rep.role==='owner'?'Owner account':'Staff account'}</small></div></section>
   <div class="bzw-card bzw-chk"><div class="bzw-line bzw-chkh"><b>Record</b><small>In the cloud</small><small>Only on phone</small></div>
   ${CHK.map(([k,l])=>`<div class="bzw-line"><b>${l}</b><small>${Number(rep.cloud?.[k])||0}</small><small class="${Number(lo[k])?'warn':''}">${Number(lo[k])||0}</small></div>`).join('')}</div>
   <p class="bzw-adp">"Only on phone" means saved here but not in the cloud yet. Sync now sends them. Nothing is deleted.</p>
   <div class="bzw-btns"><button type="button" class="bzo-btn bzo-btn2" data-x>Close</button><button type="button" class="bzo-btn" data-s="sync">Sync now</button></div></div>`;
  el.addEventListener('click',ev=>{if(ev.target.closest('[data-s="sync"]')){el.remove();syncNow();}});
 }
 function syncHTML(){
  const s=window.BURHAN_STORE?.syncState?.()||['wait','Not started yet','Sync starts after you sign in.',null];
  let [lvl,head,sub,raw]=s;const q=queue(),waiting=(q.operations||[]).length,conf=(raw?.conflicts||q.conflicts||[]);
  if(conf.length)sub='Pick the version to keep below.';
  const last=raw?.lastSyncAt||q.lastSyncAt;
  const holds=conf.filter(c=>c?.reason==='insufficient_stock_after_concurrent_sales');
  const choices=conf.filter(c=>c?.reason!=='insufficient_stock_after_concurrent_sales');
  const label=t=>String(t||'record').replace(/_/g,' ').replace(/^\w/,m=>m.toUpperCase());
  return `${top('Sync details','Keeps this phone and your cloud records the same.')}
   <section class="bzw-hero ${lvl}"><span class="bzw-hic">${ic(lvl==='ok'?'check':lvl==='off'?'alert':'history')}</span><div><b>${esc(head)}</b><small>${esc(sub)}</small></div></section>
   <div class="bzw-stats">
    <div><small>Waiting to upload</small><b>${waiting}</b></div>
    <div><small>Last sync</small><b class="sm">${last?esc(ago(last)):'—'}</b></div>
    <div class="${conf.length?'warn':''}"><small>Need your choice</small><b>${conf.length}</b></div>
   </div>
   <div class="bzw-btns"><button type="button" class="bzw-main" data-w="syncnow" ${syncBusy||!signedIn()?'disabled':''}>${ic('history')}${syncBusy?'Syncing…':'Sync now'}</button><button type="button" class="bzw-sec" data-w="review" ${!signedIn()?'disabled':''}>${ic('search')}Check first</button></div>
   ${signedIn()?'':`<section class="bzo-note">${ic('user')}<div><b>Sign in to sync</b><small>Your records stay safe on this phone until you sign in.</small></div><button type="button" data-w="signin">Sign in</button></section>`}
   ${choices.length?`<h3 class="bzw-h">Changes that need your choice</h3><p class="bzw-p">The same record was changed on this phone and in the cloud. Pick the one to keep.</p>${choices.map(c=>`<div class="bzw-conf"><b>${esc(label(c.table_name))}</b><small>${esc(String(c.reason||'Different versions found').replace(/_/g,' '))}</small><small class="bzw-id">${esc(String(c.record_id||'').slice(0,32))}</small><div class="bzw-cbtn"><button type="button" data-w="keep" data-c="${esc(c.conflict_id)}" data-v="local">Keep this phone</button><button type="button" data-w="keep" data-c="${esc(c.conflict_id)}" data-v="cloud" class="alt">Use cloud version</button></div></div>`).join('')}`:''}
   ${holds.length?`<h3 class="bzw-h">Sales held back</h3>${holds.map(c=>`<div class="bzw-conf hold"><b>Sale not uploaded</b><small>Cloud stock was not enough for this sale, so the sale and its stock change were kept on this phone. Check the sale and the stock.</small>${(c.atomic_batch_records||[]).filter(r=>r.table_name==='sales').map(r=>`<small class="bzw-id">Sale ${esc(r.record_id)}</small>`).join('')}</div>`).join('')}`:''}
   ${waitList(q)}
   <h3 class="bzw-h">What syncs</h3>
   <div class="bzw-card">${WHAT.map(([i,t,s2])=>`<div class="bzw-line"><span>${ic(i)}</span><div><b>${t}</b><small>${s2}</small></div><i class="ok">${ic('check')}</i></div>`).join('')}</div>
   <p class="bzw-foot">Changes upload by themselves when you are online. If the same record changed in two places, it waits here for you.</p>`;
 }
 function drawSync(force){
  const sec=page('bzSync');
  if(!sec.dataset.w){sec.dataset.w='1';sec.addEventListener('click',onSyncClick);}
  const h=syncHTML();if(!force&&h===syncKey)return;syncKey=h;sec.innerHTML=h;
 }
 async function syncNow(){const r=window.BURHAN_RECORD_SYNC;if(!r?.run){toast('Sync is not ready yet. Sign in first.');return;}if(syncBusy)return;syncBusy=true;drawSync();
   try{const res=await r.run({allowUpload:true});const left=(queue().operations||[]).length;toast(res&&typeof res==='object'&&'uploaded' in res?`Sync finished · ${res.uploaded} uploaded${left?` · ${left} still waiting (see the list)`:''}`:'Sync finished');}catch(err){toast('Sync stopped: '+(err?.message||'try again'));}
   syncBusy=false;drawSync(true);}
 async function onSyncClick(e){
  const b=e.target.closest('[data-w]');if(!b)return;const a=b.dataset.w;
  if(a==='back')return back();
  if(a==='signin')return window.BURHAN_SIGNIN_MODAL?.open?.();
  if(a==='syncnow')return syncNow();
  if(a==='review'){if(!signedIn()){toast('Sign in first.');return;}checkFirst();return;}
  if(a==='drop'){dropOp(b.dataset.op);return;}
  if(a==='keep'){const r=window.BURHAN_RECORD_SYNC;if(!r?.resolveConflict)return;b.closest('.bzw-conf')?.querySelectorAll('button').forEach(x=>x.disabled=true);
   try{await r.resolveConflict(b.dataset.c,b.dataset.v);}catch(err){toast(err?.message||'Could not save your choice.');}drawSync(true);return;}
 }
 let syncTimer=null;
 function openSync(){drawSync(true);go('bzSync');window.scrollTo({top:0,behavior:'instant'});clearInterval(syncTimer);syncTimer=setInterval(()=>{if(!visible('bzSync')){clearInterval(syncTimer);return;}drawSync();},2500);}

 /* ======================= Website settings / sign-in page (websiteCloud route) ======================= */
 let wsDirty=false;
 function hubMsg(){return ($('bosMessage')?.textContent||'').trim();}
 function signedOutHTML(){
  const logo=document.querySelector('img.brand-logo')?.src||'';
  const pend=/pending/i.test($('burhanAuthBadge')?.textContent||'');
  return `<div class="bzw-in">
   <div class="bzw-logo">${logo?`<img src="${esc(logo)}" alt="">`:'<b>B</b>'}</div>
   <h2>${pend?'Almost there':'Sign in to BURHAN'}</h2>
   <p>${pend?'Your account is signed in, but the business check did not finish. Check your internet and try again.':'Use your owner or staff email to open your business.'}</p>
   <button type="button" class="bzw-main bzw-big" data-w="signin">${ic('user')}${pend?'Try again':'Sign in'}</button>
   <div class="bzw-card bzw-why">
    <div class="bzw-line"><span>${ic('cloud')}</span><div><b>Online store and orders</b><small>See and manage website orders</small></div></div>
    <div class="bzw-line"><span>${ic('backup')}</span><div><b>Cloud backup</b><small>Your records saved safely online</small></div></div>
    <div class="bzw-line"><span>${ic('staff')}</span><div><b>Staff accounts</b><small>Let staff record sales on their phones</small></div></div>
   </div>
   <p class="bzw-foot">Signing in does not change the records on this phone.</p>
  </div>`;
 }
 function staffHTML(){
  return `${top('Website settings','Only the owner can change the website.')}
   <div class="bzw-card bzw-rows">
    <button type="button" class="bzo-row" data-w="sync"><span>${ic('history')}</span><b>Sync details</b><i>${ic('chev')}</i></button>
   </div>`;
 }
 function ownerHTML(){
  const s=st(),set=s.settings||{},ps=s.products||[],pub=ps.filter(p=>p.online_visible).length,pend=(s.orders||[]).filter(o=>String(o.status).toLowerCase()==='pending').length;
  const env=($('bosConnectionState')?.textContent||'Test · not live').trim();
  return `${top('Website settings','Your online store and its details.')}
   <section class="bzw-brand"><span class="bzw-bm">B</span><div><small>Your website name</small><b>BURHAN Style Hub</b><em>Shoes · Bags · Accessories</em></div><span class="bzw-env">${esc(/not live/i.test(env)?'Test · not live':env)}</span></section>
   <div class="bzw-stats" id="bzwStats">${statsHTML(s,ps,pub,pend)}</div>
   <h3 class="bzw-h">Store details</h3>
   <div class="bzw-card bzw-form">
    <label>About your store<textarea id="bzwDesc" maxlength="1000" rows="3" placeholder="Tell customers what makes your collection special.">${esc(set.description||'')}</textarea></label>
    <label>WhatsApp number<input id="bzwWa" type="tel" maxlength="30" placeholder="e.g. 2348012345678" value="${esc(set.whatsapp_phone||'')}"></label>
    <label>Contact number<input id="bzwPhone" type="tel" maxlength="30" placeholder="e.g. 08012345678" value="${esc(set.contact_phone||'')}"></label>
    <label>Delivery information<textarea id="bzwDel" maxlength="700" rows="3" placeholder="Where you deliver, how long it takes, delivery fee.">${esc(set.delivery_information||'')}</textarea></label>
    <label class="bzw-file">${ic('plus')}<span id="bzwLogoName">${set.logo_path?'Change store logo':'Add store logo'}</span><input id="bzwLogo" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <button type="button" class="bzw-main" data-w="save" ${s.loaded?'':'disabled'}>${ic('check')}Save store details</button>
    <small class="bzw-status" id="bzwSaveMsg">${s.loaded?'':'Loading your store details…'}</small>
   </div>
   <h3 class="bzw-h">Website</h3>
   <div class="bzw-card bzw-rows">
    <button type="button" class="bzo-row" data-w="products"><span>${ic('products')}</span><b>Products online</b><em>${s.loaded?pub+' showing':''}</em><i>${ic('chev')}</i></button>
    <button type="button" class="bzo-row" data-w="orders"><span>${ic('cart')}</span><b>Orders</b><em>${s.loaded?(pend?pend+' waiting':(s.orders||[]).length+' total'):''}</em><i>${ic('chev')}</i></button>
    <button type="button" class="bzo-row" data-w="preview"><span>${ic('eye')}</span><b>See what customers see</b><i>${ic('chev')}</i></button>
    <button type="button" class="bzo-row" data-w="push"><span>${ic('restock')}</span><b>Send products to website</b><em>Photos too</em><i>${ic('chev')}</i></button>
    <button type="button" class="bzo-row" data-w="reload"><span>${ic('history')}</span><b>Refresh store data</b><i>${ic('chev')}</i></button>
   </div>
   <small class="bzw-status" id="bzwHubMsg">${esc(hubMsg())}</small>
   <details class="bzw-more"><summary>About the test website</summary>
    <p>The website is still in testing. Customers cannot find it yet. It shows only the products you publish and the store details above.</p>
    <p>Product changes, restocks and sales upload by themselves when you are online. If the same record changed in two places, it waits in Sync details for your choice.</p>
    <p class="bzw-id">BURHAN testing · ${esc(acc().businessId||'')}</p>
   </details>`;
 }
 function statsHTML(s,ps,pub,pend){
  return `<div><small>Showing online</small><b>${s.loaded?pub:'—'}</b></div><div><small>Hidden</small><b>${s.loaded?ps.length-pub:'—'}</b></div><div class="${pend?'warn':''}"><small>Orders waiting</small><b>${s.loaded?pend:'—'}</b></div>`;
 }
 function drawWeb(){
  const sec=$('websiteCloud');if(!sec)return;
  let box=sec.querySelector(':scope>.bzw');
  if(!box){box=document.createElement('div');box.className='bzw';sec.prepend(box);sec.classList.add('bzw-on');
   box.addEventListener('click',onWebClick);
   box.addEventListener('input',e=>{if(e.target.closest('.bzw-form'))wsDirty=true;});
   box.addEventListener('change',e=>{if(e.target.id==='bzwLogo'){wsDirty=true;const f=e.target.files?.[0];const l=$('bzwLogoName');if(l)l.textContent=f?f.name:'Add store logo';e.target.closest('.bzw-file')?.classList.toggle('has',!!f);}});
  }
  const mode=!signedIn()?'out':owner()?'owner':'staff';
  sec.dataset.bzw=mode;
  box.innerHTML=mode==='out'?signedOutHTML():mode==='staff'?staffHTML():ownerHTML();
  wsDirty=false;
 }
 function updateWeb(){
  // refresh the live numbers without wiping what the owner is typing
  if(!visible('websiteCloud'))return;
  const mode=!signedIn()?'out':owner()?'owner':'staff';
  if($('websiteCloud').dataset.bzw!==mode||(!wsDirty&&!document.activeElement?.closest?.('.bzw-form'))){drawWeb();return;}
  const s=st(),ps=s.products||[],pub=ps.filter(p=>p.online_visible).length,pend=(s.orders||[]).filter(o=>String(o.status).toLowerCase()==='pending').length;
  const x=$('bzwStats');if(x)x.innerHTML=statsHTML(s,ps,pub,pend);
  const m=$('bzwHubMsg');if(m)m.textContent=hubMsg();
 }
 async function onWebClick(e){
  const b=e.target.closest('[data-w]');if(!b)return;const a=b.dataset.w;
  if(a==='back')return back();
  if(a==='signin')return window.BURHAN_SIGNIN_MODAL?.open?.();
  if(a==='signout'){$('burhanAuthSignOut')?.click();setTimeout(drawWeb,600);return;}
  if(a==='products')return openProducts();
  if(a==='orders')return window.BURHAN_STORE?.openOrders?.('all');
  if(a==='sync')return openSync();
  if(a==='staff')return window.BURHAN_STAFF_MODAL?.open?.();
  if(a==='backup')return go('backup');
  if(a==='reload'){b.classList.add('busy');try{await API()?.load?.();}catch(err){}b.classList.remove('busy');updateWeb();return;}
  if(a==='push'){
   if(!window.confirm('Send all products and photos from this phone to the website now? This can take a minute.'))return;
   b.classList.add('busy');const em=b.querySelector('em');if(em)em.textContent='Sending…';
   try{await API()?.syncLocalInventory?.();}catch(err){}
   b.classList.remove('busy');if(em)em.textContent='Photos too';const m=$('bzwHubMsg');if(m)m.textContent=hubMsg();toast(hubMsg()||'Done');return;}
  if(a==='preview'){
   const sh=sheet('bzWPrev','What customers see',`<div class="bzk-empty">Loading…</div>`);
   try{const d=await API().previewData();const ps=d.products||[];
    sh.querySelector('.bzk-body').innerHTML=`<p class="bzk-intro"><b>${esc(d.store?.name||'BURHAN Style Hub')}</b> · ${ps.length} product${ps.length===1?'':'s'} on the website</p>${ps.length?ps.map(p=>`<div class="bzk-row"><div><b>${esc(p.name)}</b><small>${esc(p.category_name||p.category||'')}</small></div><strong>${p.price!=null||p.online_price!=null?cash(p.online_price??p.price):''}</strong></div>`).join(''):'<div class="bzk-empty">No products are published yet.</div>'}`;
   }catch(err){const body=sh.querySelector('.bzk-body');if(body)body.innerHTML=`<div class="bzk-empty">Could not load the website. ${esc(err?.message||'Check your internet.')}</div>`;}
   return;}
  if(a==='save'){
   const api=API();if(!api?.saveStoreSettings)return;const msg=$('bzwSaveMsg');b.disabled=true;if(msg)msg.textContent='Saving…';
   try{await api.saveStoreSettings({description:$('bzwDesc')?.value,whatsapp_phone:$('bzwWa')?.value,contact_phone:$('bzwPhone')?.value,delivery_information:$('bzwDel')?.value,file:$('bzwLogo')?.files?.[0]||null});
    wsDirty=false;if(msg)msg.textContent='Saved.';toast('Store details saved');}
   catch(err){if(msg)msg.textContent='Not saved: '+(err?.message||'try again.');}
   b.disabled=false;return;}
 }

 /* ---------- sign-in window: account card and links when signed in ---------- */
 function signinTidy(){
  const panel=$('burhanCloudAuthPanel'),sess=$('burhanAuthSession');if(!panel||!sess)return;
  panel.classList.add('bzw-si');
  const em=$('burhanAuthEmail');if(em&&/supabase/i.test(em.placeholder))em.placeholder='Email address';
  const row=panel.querySelector(':scope>.row');
  if(row&&!$('bzwSiHint')){const h=document.createElement('p');h.id='bzwSiHint';h.className='bzw-sihint';row.after(h);}
  const set=()=>{const inn=!sess.classList.contains('hidden');const t=document.querySelector('#burhanSignInModal .burhan-signin-welcome');if(t)t.textContent=inn?'Your account':'Sign in to your account';const h=$('bzwSiHint');if(h)h.textContent=inn?'You are signed in. Your records on this phone stay as they are.':'Use your owner or staff email. Your records on this phone stay as they are.';};
  set();if(!sess.__bzw){sess.__bzw=true;new MutationObserver(set).observe(sess,{attributes:true,attributeFilter:['class']});}
  const M=window.BURHAN_SIGNIN_MODAL;if(M&&M.open&&!M.open.__bzw){try{const o=M.open;const w=function(){const r=o.apply(this,arguments);set();return r;};w.__bzw=true;M.open=w;}catch(e){}}
 }
 function signinExtras(){
  signinTidy();
  const sess=$('burhanAuthSession');if(!sess||$('bzwSiLinks'))return;
  const d=document.createElement('div');d.id='bzwSiLinks';d.className='bzw-silinks';
  d.innerHTML=`<button type="button" data-si="sync">${ic('history')}<span>Sync details</span></button><button type="button" data-si="web">${ic('cloud')}<span>Website</span></button>`;
  d.addEventListener('click',e=>{const k=e.target.closest('[data-si]')?.dataset.si;if(!k)return;window.BURHAN_SIGNIN_MODAL?.close?.();if(k==='sync')openSync();else go('websiteCloud');});
  const out=$('burhanAuthSignOut');if(out)out.before(d);else sess.appendChild(d);
 }

 /* ---------- hooks ---------- */
 function hook(){
  if(typeof window.showTab==='function'&&!window.showTab.__bzw){const o=window.showTab;const w=function(id){const r=o.apply(this,arguments);if(id==='websiteCloud')setTimeout(()=>{drawWeb();if(owner()&&navigator.onLine&&!st().loaded)API()?.load?.();},0);return r;};w.__bzw=true;Object.keys(o).forEach(k=>{try{w[k]=o[k];}catch(e){}});window.showTab=w;}
 }
 function start(){
  hook();setTimeout(hook,900);signinExtras();setTimeout(signinExtras,1500);
  if(visible('websiteCloud'))drawWeb();
  const badge=$('burhanAuthBadge');if(badge)new MutationObserver(()=>{setTimeout(()=>{if(visible('websiteCloud'))drawWeb();},50);}).observe(badge,{childList:true,subtree:true,characterData:true});
 }
 window.addEventListener('burhan-online-store-loaded',()=>{if(visible('bzProdOnline'))drawProducts();updateWeb();});
 ['burhan-owner-ready','burhan-staff-access-ready'].forEach(ev=>window.addEventListener(ev,()=>{signinExtras();if(visible('websiteCloud'))drawWeb();}));
 window.BURHAN_STORE2={openProducts,openSync,drawWeb,adSheet,dealSheet,promoRows,_test:{prodList,syncHTML}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
