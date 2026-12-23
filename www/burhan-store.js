/* BURHAN Online store (owner): one page for the website, catalogue sync and cloud backup,
 * and a proper Orders page. Opened from the Online store card on Home.
 * Everything real still happens in the app's own code:
 *  - orders, products and settings come from BURHAN_ONLINE_STORE (load/state),
 *    an order opens the app's own order window (confirm / reject / payment),
 *  - sync uses BURHAN_RECORD_SYNC, backup taps the app's own "Back up now" button.
 * The status shown is worked out from the real connection, not from old fixed text.
 */
(function(){
 'use strict';
 if(window.BURHAN_STORE)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const cash=v=>'₦'+Math.round(n(v)).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||{};
 const owner=()=>!!(acc().userId&&acc().role!=='staff'&&acc().businessId);
 const API=()=>window.BURHAN_ONLINE_STORE;
 const st=()=>{try{return API()?.state?.()||{};}catch(e){return {};}};
 const when=t=>{const d=new Date(t);if(isNaN(d))return '';return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+', '+d.toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true});};
 const ago=t=>{const d=Date.parse(t);if(!d)return '';const m=Math.round((Date.now()-d)/6e4);return m<1?'just now':m<60?`${m} min ago`:m<1440?`${Math.round(m/60)} h ago`:`${Math.round(m/1440)} day${Math.round(m/1440)===1?'':'s'} ago`;};
 const go=id=>{if(typeof window.showTab==='function')window.showTab(id);};
 let loading=false,loadErr='',open={site:true},filter='all',q='',backupInfo=null,backupRows=null,bkOpen=false;

 function view(id){
  let sec=$(id);if(sec)return sec;
  sec=document.createElement('section');sec.id=id;sec.className='view hidden bzo-page';
  const main=document.querySelector('main'),foot=main?.querySelector(':scope>.foot');if(foot)main.insertBefore(sec,foot);else (main||document.body).appendChild(sec);
  sec.addEventListener('click',onClick);
  sec.addEventListener('input',e=>{if(e.target.id==='bzoSearch'){q=e.target.value;list();}});
  return sec;
 }

 /* ---------- status worked out from the real connection ---------- */
 function siteStatus(){
  if(!navigator.onLine)return ['off','No internet','Connect to the internet to reach your online store.'];
  if(!acc().userId)return ['off','Not signed in','Sign in with the owner account to manage the store.'];
  if(!window.BURHAN_SUPABASE)return ['off','Connection not ready','The secure connection is starting. Try again in a moment.'];
  if(loadErr)return ['warn','Could not reach the store',loadErr];
  const s=st();if(s.loaded)return ['ok','Connected',`${(s.products||[]).filter(p=>p.online_visible).length} products showing online`];
  return ['wait','Checking…','Getting your store details.'];
 }
 function syncState(){
  let s=null;try{s=window.BURHAN_RECORD_SYNC?.getState?.()||null;}catch(e){}
  if(!s)return ['wait','Not started yet','Sync starts after you sign in.',null];
  const pend=s.pending?1:0,conf=(s.conflicts||[]).length;
  const status=String(s.status||'');
  if(conf)return ['warn',`${conf} change${conf===1?'':'s'} need your choice`,'Open sync details to choose which version to keep.',s];
  // One rule for Home and the Sync page (owner saw Home "Syncing…" while Sync said up to date)
  if(status==='queue_limit'||s.needsRebase)return ['warn','Sync needs a look','Open sync details and tap Sync now.',s];
  const waiting=(s.operations||[]).length;
  if(!navigator.onLine)return ['off','Waiting for internet',waiting||pend?'Your latest changes will upload when you are back online.':'Everything was up to date when you went offline.',s];
  if(/error|fail/i.test(status))return ['warn','Last sync had a problem','Tap Sync now to try again.',s];
  // changes the app tried and could not send: say so (Home showed "Syncing…" for ever)
  const stuck=(s.operations||[]).filter(o=>/^(failed|blocked)/.test(String(o.state||''))).length;
  if(waiting&&stuck===waiting)return ['warn',`${stuck} change${stuck===1?'':'s'} could not upload`,'See the list below: why, and what you can do.',s];
  if(waiting)return ['wait',`${waiting} change${waiting===1?'':'s'} waiting to upload`,'They upload by themselves in a moment. Tap Sync now to send them now.',s];
  return ['ok',s.lastSyncAt?`Last sync ${ago(s.lastSyncAt)}`:'Up to date',s.lastSyncAt?when(s.lastSyncAt):'Changes upload by themselves.',s];
 }
 async function readBackup(){
  const c=window.BURHAN_SUPABASE;if(!c||!owner()){if(backupRows==null)backupRows=[];backupInfo=backupInfo||null;return;}
  try{const {data,error}=await c.from('business_backups').select('created_at,file_size_bytes,backup_kind').eq('business_id',acc().businessId).order('created_at',{ascending:false}).limit(8);if(!error){const rows=(data||[]).filter(r=>r.backup_kind!=='pre_restore');backupInfo=rows[0]||{none:true};backupRows=rows.slice(0,3);}}catch(e){}
 }

 /* ---------- Online store page ---------- */
 function card(key,icon,title,stat,rows){
  const [lvl,head,sub]=stat;const on=!!open[key];
  return `<section class="bzo-card ${on?'open':''}" data-card="${key}">
   <button type="button" class="bzo-head" data-o="toggle" data-k="${key}" aria-expanded="${on}"><span class="bzo-ic ${key}">${ic(icon)}</span><span class="bzo-ht"><b>${title}</b><em class="bzo-st ${lvl}">${esc(head)}</em><small>${esc(sub)}</small></span><span class="bzo-chev">${ic('chev')}</span></button>
   <div class="bzo-rows">${rows.map(r=>`<button type="button" class="bzo-row${r[4]?' bzo-dd'+(r[4].open?' on':''):''}" data-o="${r[0]}" ${r[4]?`aria-expanded="${!!r[4].open}"`:''}><span>${ic(r[1])}</span><b>${r[2]}</b>${r[3]?`<em>${esc(r[3])}</em>`:''}<i>${ic('chev')}</i></button>${r[4]&&r[4].open?r[4].html:''}`).join('')}</div>
  </section>`;
 }
 function drawStore(){
  const sec=view('bzStore');
  const s=st(),orders=s.orders||[],pending=orders.filter(o=>String(o.status).toLowerCase()==='pending').length;
  const site=siteStatus(),sync=syncState();
  const b=backupInfo,bk=b&&b.created_at?['ok',`Last backup ${ago(b.created_at)}`,when(b.created_at)]:b&&b.none?['warn','No cloud backup yet','Tap Back up now to make the first one.']:['wait','Checking…',owner()?'Looking for your latest backup.':'Sign in to see your backups.'];
  sec.innerHTML=`<div class="bzo-top"><h2>Online store</h2><p>Your website, orders and cloud in one place.</p></div>
   ${owner()?'':`<section class="bzo-note">${ic('user')}<div><b>Sign in as the owner</b><small>The online store, sync and cloud backup need the owner account.</small></div><button type="button" data-o="signin">Sign in</button></section>`}
   ${card('site','cloud','Website',site,[['orders','cart','Orders',pending?`${pending} waiting`:`${orders.length} total`],['products','products','Products online',s.loaded?`${(s.products||[]).filter(p=>p.online_visible).length} showing`:''],['settings','more','Website settings','']])}
   ${card('sync','history','Catalogue sync',sync,[['syncnow','history','Sync now',''],['syncdetails','check','Sync details','']])}
   ${card('backup','backup','Cloud backup',bk,[['backupnow','backup','Back up now',''],['backups','storage','Backup history','',{open:bkOpen,html:bkList()}]])}`;
 }
 function bkList(){
  const rows=backupRows;
  const body=!owner()?'<div class="bzo-bkempty">Sign in to see your backups.</div>':rows==null?'<div class="bzo-bkempty">Checking…</div>':!rows.length?`<div class="bzo-bkempty">${backupInfo&&backupInfo.none?'No cloud backup yet.':navigator.onLine&&window.BURHAN_SUPABASE?'No cloud backup yet.':'Could not check. Connect to the internet and try again.'}</div>`:rows.map(r=>`<div class="bzo-bk"><span>${ic('clock')}</span><div><b>${esc(when(r.created_at))}</b><small>${r.backup_kind==='automatic'?'Automatic backup':'Manual backup'}</small></div><em>${ic('check')}Saved</em></div>`).join('');
  return `<div class="bzo-bklist">${body}<button type="button" class="bzo-bkall" data-o="backupsall">View all backups ${ic('chev')}</button></div>`;
 }
 async function refresh(){
  if(loading)return;loading=true;loadErr='';drawStore();
  try{if(owner()&&window.BURHAN_SUPABASE&&navigator.onLine){const mb=$('bosMessage');if(mb)mb.textContent='';await API()?.load?.();const m=mb?.textContent||'';if(/could not|unavailable|stopped/i.test(m))loadErr=m.replace(/^Could not load store data:\s*/i,'');}}
  catch(e){loadErr='Check your internet and try again.';}
  await readBackup();
  loading=false;
  if(!$('bzStore')?.classList.contains('hidden'))drawStore();
  if(!$('bzOrderList')?.classList.contains('hidden'))drawOrders();
  window.BURHAN_HOME?.refresh?.();
 }
 function openStore(){view('bzStore');drawStore();go('bzStore');window.scrollTo({top:0,behavior:'instant'});refresh();}

 /* ---------- Orders page ---------- */
 const GROUP={pending:'Pending',confirmed:'Confirmed',completed:'Completed',complete:'Completed',fulfilled:'Completed',processed:'Completed',closed:'Completed',rejected:'Rejected',cancelled:'Rejected',canceled:'Rejected'};
 const groupOf=o=>GROUP[String(o.status||'').toLowerCase()]||'Pending';
 function photoFor(o){
  const s=st(),line=(s.orderItems||[]).find(x=>x.order_id===o.id);if(!line)return '';
  const p=(s.products||[]).find(x=>String(x.id)===String(line.product_id));return p?.image_url||'';
 }
 function itemsText(o){const ls=(st().orderItems||[]).filter(x=>x.order_id===o.id);if(!ls.length)return '';return ls.slice(0,2).map(x=>`${x.product_name||'Item'}${n(x.quantity)>1?' ×'+n(x.quantity):''}`).join(', ')+(ls.length>2?` +${ls.length-2}`:'');}
 function drawOrders(){
  const sec=view('bzOrderList');
  const all=st().orders||[],counts={all:all.length,Pending:0,Confirmed:0,Completed:0,Rejected:0};all.forEach(o=>counts[groupOf(o)]++);
  sec.innerHTML=`<div class="bzo-top bzo-top2"><button type="button" class="bzo-back" data-o="back" aria-label="Back">${ic('back')}</button><div><h2>Orders</h2><p>${loading?'Checking for new orders…':'From your online store'}</p></div><button type="button" class="bzo-refresh" data-o="reload" aria-label="Check for new orders">${ic('history')}</button></div>
   <div class="bzo-chips">${[['all','All'],['Pending','Pending'],['Confirmed','Confirmed'],['Completed','Completed'],['Rejected','Rejected']].filter(([k])=>k==='all'||k!=='Rejected'||counts.Rejected).map(([k,l])=>`<button type="button" data-o="filter" data-f="${k}" class="${filter===k?'on':''}">${l} (${counts[k]})</button>`).join('')}</div>
   <label class="bzo-search">${ic('search')}<input id="bzoSearch" type="search" placeholder="Search orders, names, phone…" value="${esc(q)}" autocomplete="off"></label>
   <div id="bzoList"></div>`;
  list();
 }
 function list(){
  const box=$('bzoList');if(!box)return;
  if(!owner()){box.innerHTML=`<div class="bzo-empty">${ic('user')}<b>Sign in to see orders</b><small>Orders come from your online store, so the owner account must be signed in.</small><button type="button" class="bzo-btn" data-o="signin">Sign in</button></div>`;return;}
  const qq=q.trim().toLowerCase();
  const rows=(st().orders||[]).filter(o=>(filter==='all'||groupOf(o)===filter)&&(!qq||[o.order_number,o.customer_name,o.customer_phone,itemsText(o)].join(' ').toLowerCase().includes(qq)));
  box.innerHTML=rows.length?rows.map(o=>{const ph=photoFor(o),g=groupOf(o);return `<button type="button" class="bzo-order" data-o="order" data-id="${esc(o.id)}"><span class="bzo-oph">${ph?`<img src="${esc(ph)}" alt="" loading="lazy">`:ic('cart')}</span><span class="bzo-om"><b>${esc(o.order_number||'Online order')}</b><small>${esc(o.customer_name||'Customer')}${itemsText(o)?' · '+esc(itemsText(o)):''}</small><small class="bzo-date">${ic('clock')}${esc(when(o.created_at))}</small></span><span class="bzo-or"><strong>${cash(o.total)}</strong><em class="bzo-pill ${g.toLowerCase()}">${g}</em><small class="bzo-mode ${/pickup/i.test(String(o.delivery_address||''))?'pickup':'delivery'}">${/pickup/i.test(String(o.delivery_address||''))?'PICKUP':'DELIVERY'}</small></span></button>`;}).join('')
   :`<div class="bzo-empty">${ic('check')}<b>${loading?'Checking…':qq?'No orders match':filter==='all'?'No orders yet':`No ${filter.toLowerCase()} orders`}</b><small>${loadErr?esc(loadErr):'When a customer orders from your online store, it shows here and on the bell.'}</small></div>`;
 }
 function openOrders(f){if(f)filter=f;view('bzOrderList');drawOrders();go('bzOrderList');window.scrollTo({top:0,behavior:'instant'});refresh();}

 /* ---------- actions ---------- */
 function legacy(tabName){go('websiteCloud');setTimeout(()=>document.querySelector(`#burhanOnlineWorkspace [data-bos-tab="${tabName}"]`)?.click(),200);}
 function onClick(e){
  const b=e.target.closest('[data-o]');if(!b)return;const a=b.dataset.o;
  if(a==='toggle'){const k=b.dataset.k;open[k]=!open[k];const c=b.closest('.bzo-card');c?.classList.toggle('open',!!open[k]);b.setAttribute('aria-expanded',!!open[k]);return;}
  if(a==='orders')return openOrders('all');
  if(a==='products')return window.BURHAN_STORE2?window.BURHAN_STORE2.openProducts():legacy('products');
  if(a==='settings')return go('websiteCloud');
  if(a==='syncdetails')return window.BURHAN_STORE2?window.BURHAN_STORE2.openSync():legacy('overview');
  if(a==='syncnow'){const r=window.BURHAN_RECORD_SYNC;if(!r?.run){window.toast?.('Sync is not ready yet. Sign in first.');return;}b.classList.add('busy');Promise.resolve(r.run()).then(()=>window.toast?.('Sync finished')).catch(err=>window.toast?.('Sync stopped: '+(err?.message||'try again'))).finally(()=>{b.classList.remove('busy');drawStore();});return;}
  if(a==='backupnow'){go('backup');setTimeout(()=>{const x=$('burhanCloudBackupNow');if(x&&!x.disabled)x.click();else window.toast?.('Cloud backup is not ready. Sign in and connect to the internet.');},250);return;}
  if(a==='backups'){bkOpen=!bkOpen;drawStore();if(bkOpen&&backupRows==null)readBackup().then(()=>{if(!$('bzStore')?.classList.contains('hidden'))drawStore();});return;}
  if(a==='backupsall'){go('backup');setTimeout(()=>$('burhanCloudBackupPanel')?.scrollIntoView({behavior:'smooth',block:'start'}),250);return;}
  if(a==='signin'){window.BURHAN_SIGNIN_MODAL?.open?.();return;}
  if(a==='back'){if(typeof window.BURHAN_NAV_BACK==='function')window.BURHAN_NAV_BACK();else openStore();return;}
  if(a==='reload')return refresh();
  if(a==='filter'){filter=b.dataset.f;drawOrders();return;}
  if(a==='order'){const o=(st().orders||[]).find(x=>String(x.id)===b.dataset.id);if(o&&API()?.showOrderDetails)API().showOrderDetails(o);return;}
 }
 window.addEventListener('online',()=>{if(!$('bzStore')?.classList.contains('hidden'))refresh();});
 window.addEventListener('offline',()=>{if(!$('bzStore')?.classList.contains('hidden'))drawStore();});
 window.BURHAN_STORE={openStore,openOrders,siteStatus,syncState,_test:{groupOf}};
})();
