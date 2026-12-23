/* BURHAN settings, rebuilt:
 *  - the ☰ menu becomes a short settings panel (account, appearance, settings)
 *  - "Business & receipt" is its own page with a live receipt
 *  - "Online orders" is its own page
 *  - the Staff window explains itself when the staff list is not loaded
 * Everything drives the app's own functions: receipt settings are saved by the
 * app's own receipt-settings save, orders come from BURHAN_ONLINE_STORE,
 * sign-in and staff use BURHAN_SIGNIN_MODAL / BURHAN_STAFF_MODAL.
 */
(function(){
 'use strict';
 if(window.BURHAN_MENU_V3)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||null;
 const isStaff=()=>acc()?.role==='staff';
 const signedIn=()=>!!acc()?.userId;
 const closeMenu=()=>window.BURHAN_TOP?.toggleMenu?.(false);
 const go=id=>{if(typeof window.showTab==='function')window.showTab(id);window.scrollTo(0,0);};
 const orders=()=>Array.isArray(window.BURHAN_PENDING_ORDERS)?window.BURHAN_PENDING_ORDERS:[];
 const toast=t=>{if(typeof window.toast==='function')window.toast(t);};

 // ---- ☰ menu ----------------------------------------------------------------
 function menuHTML(){
  const a=acc(),st=isStaff();
  const name=a?.displayName||a?.email||'Not signed in',sub=a?(a.businessName||'BURHAN Business Store'):'Sign in to back up and use staff accounts';
  const role=!a?'Signed out':st?'Staff':'Owner';
  const m=window.BURHAN_DESIGN?.mode?.()||'auto';
  const row=(act,icon,t,s,extra)=>`<button type="button" class="bzu-row" data-mact="${act}"><span class="bzu-ic">${ic(icon)}</span><span class="bzu-tx"><b>${t}</b><small>${s}</small></span>${extra||''}${ic('chev')}</button>`;
  const biz=!st?[row('biz','receipt','Business & receipt','Shop phone, address and receipt message'),row('customers','user','Customers','Who buys from you, what they bought, who owes'),row('suppliers','restock','Suppliers','Who you buy from, what you spent, what to reorder'),row('staff','staff','Staff accounts','Invite staff and choose what they can do'),row('categories','tag','Categories','Product groups for your stock')]:[];
  const data=[].concat(!st?[row('health','check','Health check','Find mistakes in stock, POS, credit and more'),row('changes','edit','Change log','Old and new value of every edit and delete'),row('lock','history','Month lock','Stop changes to months you have checked')]:[]).concat(!st?[row('backup','backup','Backup & restore','Cloud backup and a copy on this phone'),row('storage','storage','Storage','Space used by records and photos')]:[]);
  return `<div class="bzu-head"><b>Settings</b><button type="button" class="bzu-x" data-mact="close" aria-label="Close menu">${ic('close')}</button></div>
   <button type="button" class="bzu-acc" data-mact="account"><span class="bzu-av">${esc((String(a?.displayName||a?.email||'B').trim()[0]||'B').toUpperCase())}</span><span class="bzu-tx"><b>${esc(name)}</b><small>${esc(sub)}</small></span><span class="bzu-role ${!a?'off':''}">${role}</span></button>
   ${a?`<button type="button" class="bzu-row bzu-namerow" data-mact="myName"><span class="bzu-ic">${ic('edit')}</span><span class="bzu-tx"><b>Your name</b><small>${a.displayName?esc(a.displayName)+' · tap to change':'Not set · tap to add your name'}</small></span>${ic('chev')}</button>`:''}
   <div class="bzu-label">Appearance</div>
   <div class="bzu-seg" role="group" aria-label="Appearance">${[['day','sun','Day'],['night','moon','Night'],['auto','auto','Auto']].map(([k,i,l])=>`<button type="button" class="${m===k?'on':''}" data-theme="${k}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
   <small class="bzu-hint">Auto uses Day from 6 am to 6 pm.</small>
   ${biz.length?`<div class="bzu-label">Business</div><div class="bzu-group">${biz.join('')}</div>`:''}
   <div class="bzu-label">Reminders</div><div class="bzu-group"><button type="button" class="bzu-row" data-mact="notify"><span class="bzu-ic">${ic('bell')}</span><span class="bzu-tx"><b>Phone reminders</b><small>${window.BURHAN_NOTIFY?.isOff?.()?'Off · tap to turn on':'On · morning 7:30, orders, stock, close the day 9:30, summary 10 pm'}</small></span>${ic('chev')}</button>${window.BURHAN_NOTIFY?.isOff?.()?'':`<button type="button" class="bzu-row" data-mact="notifyCheck"><span class="bzu-ic">${ic('bell')}</span><span class="bzu-tx"><b>Reminders check</b><small>See the next reminders and test that they ring</small></span>${ic('chev')}</button>`}${pushRows()}</div>
   <div class="bzu-label">Records and data</div><div class="bzu-group">${data.join('')}</div>
   ${signedIn()&&$('burhanAuthSignOut')?`<button type="button" class="bzu-out" data-mact="signout">${ic('back')}Sign out</button>`:`<button type="button" class="bzu-out bzu-in" data-mact="account">${ic('user')}Sign in</button>`}
   <p class="bzu-foot">BURHAN Business Store</p>`;
 }
 function renderMenu(){
  const menu=$('burhanTopMenu');if(!menu||menu.hidden)return;
  let box=$('bzMenu');if(!box){box=document.createElement('div');box.id='bzMenu';menu.prepend(box);menu.classList.add('bzu-on');}
  box.innerHTML=menuHTML();
 }
 // ---- your name (shown on Home and on staff changes) -----------------------------------
 function openMyName(){
  const a=acc();if(!a)return;
  document.getElementById('bzMyName')?.remove();
  const el=document.createElement('div');el.id='bzMyName';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-labelledby="bzMyNameT"><div class="bzd-grab"></div><div class="bzd-head"><div><small>Your account</small><b id="bzMyNameT">Your name</b></div><button type="button" class="bzd-x" data-n="close" aria-label="Close">✕</button></div>
   <div class="bzk-body"><p class="bzk-intro">This name shows on Home and on the changes your staff see. It is saved with your account, so it shows on every phone you sign in to.</p>
   <label class="bzsu-f">Full name<input id="bzMyNameIn" maxlength="60" autocomplete="name" placeholder="e.g. Abdulsalim Khalifa" value="${esc(a.displayName||'')}"></label>
   <small class="bzk-note" id="bzMyNameMsg"></small></div>
   <div class="bzd-quick"><button type="button" class="bzt-save" data-n="save">${ic('check')}Save name</button></div></div>`;
  const shut=()=>{el.classList.add('closing');setTimeout(()=>el.remove(),180);};
  el.addEventListener('click',async e=>{
   if(e.target===el||e.target.closest('[data-n="close"]'))return shut();
   if(!e.target.closest('[data-n="save"]'))return;
   const v=String($('bzMyNameIn').value||'').replace(/\s+/g,' ').trim(),msg=$('bzMyNameMsg'),btn=e.target.closest('button');
   if(v.length<2){msg.textContent='Please type your name.';return;}
   const c=window.BURHAN_SUPABASE;if(!c?.auth?.updateUser){msg.textContent='Sign in first, then try again.';return;}
   btn.disabled=true;msg.textContent='Saving…';
   try{const {error}=await c.auth.updateUser({data:{display_name:v}});if(error)throw error;
    if(window.BURHAN_ACCESS)window.BURHAN_ACCESS.displayName=v;
    try{window.BURHAN_HOME?.render?.();}catch(_){}
    if(typeof window.toast==='function')window.toast('Name saved');shut();
   }catch(err){btn.disabled=false;msg.textContent=navigator.onLine?'Could not save. Please try again.':'You are offline. Connect to the internet and try again.';}
  });
  document.body.appendChild(el);setTimeout(()=>$('bzMyNameIn')?.focus(),250);
 }
 const MACT={
  close:()=>closeMenu(),
  account:()=>{closeMenu();window.BURHAN_SIGNIN_MODAL?.open?.();},
  biz:()=>{closeMenu();openBiz();},
  orders:()=>{closeMenu();openOrders();},
  customers:()=>{closeMenu();window.BURHAN_SEARCH?.openCustomers?.();},
  suppliers:()=>{closeMenu();window.BURHAN_SUPPLIERS?.open?.();},
  staff:()=>{closeMenu();window.BURHAN_STAFF_MODAL?.open?.();},
  categories:()=>{closeMenu();go('categories');},
  health:()=>{closeMenu();window.BURHAN_HEALTH?.open?.();},
  changes:()=>{closeMenu();window.BURHAN_CHANGELOG?.open?.();},
  lock:()=>{closeMenu();window.BURHAN_GUARD?.open?.();},
  history:()=>{closeMenu();window.BURHAN_V3_NAV?.history?.();},
  backup:()=>{closeMenu();go('backup');},
  storage:()=>{closeMenu();go('storageManager');},
  website:()=>{closeMenu();if(window.BURHAN_STORE)window.BURHAN_STORE.openStore();else go('websiteCloud');},
  myName:()=>{closeMenu();openMyName();},
  notify:()=>{const n=window.BURHAN_NOTIFY;if(!n)return;n.setOff(!n.isOff());renderMenu();},
  push:()=>{pushToggle();},
  pushTest:()=>{pushTest();},
  notifyTest:()=>{notifyTest();},
  notifyCheck:()=>{openNotifyCheck();},
  signout:()=>{closeMenu();$('burhanAuthSignOut')?.click();setTimeout(renderMenu,800);}
 };

 // Order alerts (cloud push): only in the Android app built with Firebase, for people who see orders.
 function pushRows(){
  const P=window.BURHAN_PUSH;if(!P?.ready?.())return '';
  const st=P.isOff()?'off':P.state();
  const sub={on:'On · new website orders ring this phone',linking:'Turning on…',denied:'Blocked in phone settings · tap for help',error:'Not working · tap to try again',off:'Off · tap to turn on'}[st]||'Off · tap to turn on';
  return `<button type="button" class="bzu-row" data-mact="push"><span class="bzu-ic">${ic('cart')}</span><span class="bzu-tx"><b>Order alerts</b><small>${sub}</small></span>${ic('chev')}</button>`+
   (st==='on'?`<button type="button" class="bzu-row" data-mact="pushTest"><span class="bzu-ic">${ic('bell')}</span><span class="bzu-tx"><b>Send a test alert</b><small>Rings this phone in a few seconds</small></span>${ic('chev')}</button>`:'');
 }
 async function pushToggle(){
  const P=window.BURHAN_PUSH;if(!P)return;
  const st=P.isOff()?'off':P.state();
  if(st==='denied'){toast('Notifications are blocked. Open your phone Settings, then Apps, BURHAN Business Store, Notifications, and allow them.');await P.setup(true);renderMenu();return;}
  if(st==='on'){await P.setOff(true);toast('Order alerts are off on this phone.');renderMenu();return;}
  toast('Turning on order alerts…');const r=await P.setOff(false);renderMenu();
  if(r==='on')toast('Order alerts are on. New website orders will ring this phone.');
  else if(r==='denied')toast('Allow notifications for BURHAN to get order alerts.');
  else if(r==='linking')setTimeout(renderMenu,3000);
  else toast('Order alerts could not start. Check your internet and try again.');
 }
 // Reminder test: the phone rings by itself (no cloud). Says what blocks it, if anything.
 // ---- Reminders check: what the phone allows and the reminders it has saved ----------------------
 async function openNotifyCheck(){
  document.getElementById('bzNotifyCheck')?.remove();
  const el=document.createElement('div');el.id='bzNotifyCheck';el.className='bzk-back';
  const shut=()=>{el.classList.add('closing');setTimeout(()=>el.remove(),180);};
  const pad=x=>String(x).padStart(2,'0');
  const when=t=>{const d=new Date(t),n=new Date(),k=Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/864e5);
   const h=d.getHours(),time=`${(h%12)||12}:${pad(d.getMinutes())} ${h<12?'AM':'PM'}`;
   return (k===0?'Today':k===1?'Tomorrow':d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}))+' · '+time;};
  async function draw(){
   try{await window.BURHAN_NOTIFY?.refresh?.(true);}catch(_){}
   const st=window.BURHAN_NOTIFY_STATUS?await window.BURHAN_NOTIFY_STATUS().catch(()=>null):null;
   const line=(ok,t,fix)=>`<div class="bznc-line ${ok?'ok':'bad'}"><b>${ok?'✓':'✕'}</b><span>${t}${fix?`<small>${fix}</small>`:''}</span></div>`;
   let body;
   if(!st)body=`<p class="bzk-intro">This check works in the phone app only.</p>`;
   else{
    const perm=st.permission==='granted',exact=st.exact==='granted',ch=!st.blocked.length;
    body=line(perm,'Notifications allowed',perm?'':'Phone Settings → Apps → BURHAN Business Store → Notifications → allow.')
     +line(exact,'On-time reminders (Alarms and reminders)',exact?'':'Tap "Allow on-time" below and turn it on for BURHAN.')
     +line(ch,'Reminder sound turned on',ch?'':`"${esc(st.blocked.join('", "'))}" is off for BURHAN in phone Settings → Notifications.`)
     +`<p class="bzk-intro" style="margin-top:10px">If a reminder still doesn't ring: phone Settings → Battery → BURHAN Business Store → No restrictions (on Tecno, Infinix and itel also allow Auto-start).</p>`
     +`<div class="bzu-label" style="margin-top:6px">Next reminders saved on this phone (${st.pending.length})</div>`
     +(st.pending.length?`<div class="bznc-list">${st.pending.slice(0,14).map(n=>`<div class="bznc-item"><small>${when(n.at)}</small><b>${esc(n.title||'')}</b></div>`).join('')}</div>`:`<p class="bzk-intro">None saved. Tap "Ring a test now", then open this check again.</p>`);
   }
   el.querySelector('.bzk-body').innerHTML=body;
   const ex=el.querySelector('[data-n="exact"]');if(ex)ex.hidden=!st||st.exact==='granted';
  }
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-labelledby="bzNotifyCheckT"><div class="bzd-grab"></div><div class="bzd-head"><div><small>Reminders</small><b id="bzNotifyCheckT">Reminders check</b></div><button type="button" class="bzd-x" data-n="close" aria-label="Close">✕</button></div>
   <div class="bzk-body"><p class="bzk-intro">Checking…</p></div>
   <div class="bzd-quick"><button type="button" class="bzt-save" data-n="test">${ic('bell')}Ring a test now</button><button type="button" class="bzt-save" data-n="exact" hidden>Allow on-time</button></div></div>`;
  document.body.appendChild(el);
  el.addEventListener('click',async e=>{
   if(e.target===el||e.target.closest('[data-n="close"]'))return shut();
   if(e.target.closest('[data-n="test"]')){await notifyTest();setTimeout(draw,1500);return;}
   if(e.target.closest('[data-n="exact"]')){await window.BURHAN_NOTIFY_EXACT_SETTINGS?.();setTimeout(draw,1200);return;}
  });
  document.addEventListener('visibilitychange',function v(){if(!el.isConnected)return document.removeEventListener('visibilitychange',v);if(!document.hidden)setTimeout(draw,600);});
  draw();
 }
 async function notifyTest(){
  const N=window.BURHAN_NOTIFY;if(!N?.test)return;
  const r=await N.test().catch(e=>({error:e?.message||String(e)}));
  if(r?.permission&&r.permission!=='granted'){toast('Notifications are blocked. Open phone Settings, Apps, BURHAN Business Store, Notifications, and allow them.');return;}
  if(r?.error){toast('Test reminder failed: '+r.error);return;}
  if(r?.blocked?.length){toast('"'+r.blocked.join('" and "')+'" is turned off for BURHAN. Open phone Settings, Apps, BURHAN Business Store, Notifications, and turn it on.');return;}
  toast('Wait 5 seconds. If nothing rings, check Do not disturb and the phone\'s battery saver for BURHAN.');
  if(r?.exact&&r.exact!=='granted')setTimeout(async()=>{const ok=await(window.burhanConfirm?window.burhanConfirm({title:'Allow on-time reminders?',message:'Your phone may ring reminders late. On the next screen, turn on "Alarms and reminders" for BURHAN.',confirmText:'Open settings'}):Promise.resolve(true));if(ok)window.BURHAN_NOTIFY_EXACT_SETTINGS?.();},6500);
 }
 async function pushTest(){
  const P=window.BURHAN_PUSH;if(!P)return;
  toast('Sending a test alert…');
  const r=await P.test().catch(e=>({error:e?.message||String(e)}));
  if(r?.sent>0)toast('Test alert sent. It should ring in a few seconds. If not, check Do not disturb, and that "Website orders" notifications are on for BURHAN in phone Settings.');
  else if(r?.configured===false)toast('Alerts are not set up in the cloud yet. Tell Claude: the Firebase key in Supabase is missing.');
  else if(r?.phones===0)toast('This phone is not linked yet. Turn Order alerts off and on, then try again.');
  else if(r?.errors?.length)toast('Google did not send it: '+r.errors[0]);
  else toast('Test alert not sent'+(r?.error?': '+r.error:'. Check your internet and try again.'));
  renderMenu();
 }

 // ---- page helpers --------------------------------------------------------------
 function page(id,icon,title,sub){
  let sec=$(id);if(sec)return sec;
  sec=document.createElement('section');sec.id=id;sec.className='view hidden bzu-page';
  sec.innerHTML=`<div class="lux-module-head bz3-pagehead"><div class="lux-module-icon bz-module-icon">${window.BURHAN_ICONS?.svg?window.BURHAN_ICONS.svg(icon,{tile:false}):''}</div><div><h2>${title}</h2><p>${sub}</p></div></div><div class="bzu-body bz3"></div>`;
  const ref=$('home')?.parentElement||document.querySelector('main')||document.body;ref.appendChild(sec);
  return sec;
 }

 // ---- Business & receipt page -------------------------------------------------------
 let biz=null;
 function bizVals(){const g=window.BURHAN_RECEIPT_SETTINGS?.get?.()||{};return {heading:g.heading||'Official Sales Receipt',phone:g.phone||'',address:g.address||'',footer:g.footer||'Thank you for shopping with us.',showPhone:g.showPhone!==false,showAddress:g.showAddress!==false};}
 function receipt(v){
  const contact=[v.showPhone&&v.phone?esc(v.phone):'',v.showAddress&&v.address?esc(v.address):''].filter(Boolean);
  let logo='';try{if(typeof BURHAN_LOGO!=='undefined')logo=`<img src="${BURHAN_LOGO}" alt="">`;}catch(e){}
  const d=new Date();
  return `<div class="bzu-paper">${logo}<b class="bzu-store">BURHAN BUSINESS STORE</b><span class="bzu-rhead">${esc(v.heading||'Official Sales Receipt')}</span>${contact.length?`<span class="bzu-contact">${contact.join('<br>')}</span>`:'<span class="bzu-contact muted">No phone or address shown</span>'}
   <div class="bzu-rule"></div><div class="bzu-rl"><span>Receipt R1024</span><span>${d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</span></div>
   <div class="bzu-rule"></div><div class="bzu-rl"><span>Leather slides ×2</span><span>₦14,000</span></div><div class="bzu-rl"><span>Chain handbag ×1</span><span>₦5,000</span></div>
   <div class="bzu-rule"></div><div class="bzu-rl tot"><span>TOTAL</span><span>₦19,000</span></div><div class="bzu-rl"><span>Paid · Cash</span><span>₦19,000</span></div>
   <div class="bzu-rule"></div><span class="bzu-thanks">${esc(v.footer||'Thank you for shopping with us.')}</span></div>`;
 }
 function bizForm(){
  const v=biz;
  return `<section class="bz3-card bzu-prev"><div class="bzu-ptitle"><b>Your receipt</b><small>Changes show here as you type</small></div>${receipt(v)}</section>
   <section class="bz3-card bzu-form">
    <h3>Shop details</h3>
    <label class="bzu-f"><span>Phone number</span><input id="bzuPhone" type="tel" inputmode="tel" maxlength="30" value="${esc(v.phone)}" placeholder="e.g. 0906 570 8765"></label>
    <label class="bzu-sw"><input type="checkbox" id="bzuShowPhone" ${v.showPhone?'checked':''}><i></i><span>Show phone on receipt</span></label>
    <label class="bzu-f"><span>Shop address</span><textarea id="bzuAddress" maxlength="180" rows="2" placeholder="Enter your shop address">${esc(v.address)}</textarea></label>
    <label class="bzu-sw"><input type="checkbox" id="bzuShowAddress" ${v.showAddress?'checked':''}><i></i><span>Show address on receipt</span></label>
   </section>
   <section class="bz3-card bzu-form">
    <h3>Receipt words</h3>
    <label class="bzu-f"><span>Title under the shop name</span><input id="bzuHeading" maxlength="50" value="${esc(v.heading)}" placeholder="Official Sales Receipt"></label>
    <label class="bzu-f"><span>Thank-you message</span><textarea id="bzuFooter" maxlength="160" rows="2" placeholder="Thank you for shopping with us.">${esc(v.footer)}</textarea></label>
    <small class="bzu-note">The shop name and logo stay the same on every receipt.</small>
   </section>
   <button type="button" class="bze-save bzu-save" data-bact="save">${ic('check')}Save changes</button>`;
 }
 function readBiz(){const g=id=>$(id);if(!g('bzuHeading'))return;biz={heading:g('bzuHeading').value,phone:g('bzuPhone').value,address:g('bzuAddress').value,footer:g('bzuFooter').value,showPhone:g('bzuShowPhone').checked,showAddress:g('bzuShowAddress').checked};}
 function drawBiz(){const sec=page('bzBiz','receipt','Business & receipt','What customers see on their receipt');const body=sec.querySelector('.bzu-body');body.innerHTML=bizForm();
  body.querySelectorAll('input,textarea').forEach(el=>el.addEventListener(el.type==='checkbox'?'change':'input',()=>{readBiz();const p=body.querySelector('.bzu-paper');if(p)p.outerHTML=receipt(biz);body.querySelector('.bzu-save')?.classList.add('dirty');}));}
 function openBiz(){biz=bizVals();go('bzBiz');drawBiz();}
 function saveBiz(){
  readBiz();const api=window.BURHAN_RECEIPT_SETTINGS;if(!api?.open)return;
  // save through the app's own receipt window, so its rules and storage are used
  api.open();const root=$('burhanReceiptSettingsBackdrop');if(!root)return;root.style.display='none';
  const set=(id,v)=>{const el=root.querySelector('#'+id);if(!el)return;if(el.type==='checkbox')el.checked=!!v;else el.value=v;};
  set('rsHeading',biz.heading.trim());set('rsPhone',biz.phone.trim());set('rsAddress',biz.address.trim());set('rsFooter',biz.footer.trim());set('rsShowPhone',biz.showPhone);set('rsShowAddress',biz.showAddress);
  root.querySelector('#rsSave')?.click();
  if($('burhanReceiptSettingsBackdrop')){$('burhanReceiptSettingsBackdrop').remove();return;}
  biz=bizVals();drawBiz();
 }

 // ---- Online orders page ------------------------------------------------------------
 let loading=false,loadErr='';
 function ago(t){const d=new Date(t);if(isNaN(d))return '';const m=Math.round((Date.now()-d)/6e4);return m<1?'just now':m<60?`${m} min ago`:m<1440?`${Math.round(m/60)} h ago`:`${Math.round(m/1440)} day${Math.round(m/1440)===1?'':'s'} ago`;}
 function ordersHTML(){
  const list=orders(),tot=list.reduce((a,o)=>a+n(o.total),0);
  const top=`<section class="bz3-hero bzu-ohero"><div class="bz3-hero-top"><span class="bz3-kicker">WAITING FOR YOU</span>${loading?'<span class="bzl-count">Checking…</span>':''}</div><strong class="bz3-big">${list.length} order${list.length===1?'':'s'}</strong><small class="bz3-sub">${list.length?`${cash(tot)} in total`:'New online orders show here'}</small></section>`;
  if(!signedIn())return top+`<section class="bz3-card bzu-empty">${ic('user')}<b>Sign in to see online orders</b><small>Orders come from your online store, so the owner account must be signed in.</small><button type="button" class="bze-save" data-oact="signin">Sign in</button></section>`;
  const rows=list.length?`<section class="bz3-card"><div class="bz3-head"><h3>New orders</h3></div><div class="bzl-list">${list.map(o=>`<button type="button" class="bzl-person" data-oact="review"><span class="bzl-av">${esc((String(o.customer_name||'C').trim()[0]||'C').toUpperCase())}</span><span class="bzl-pmain"><b>${esc(o.order_number||'Online order')}</b><small>${esc(o.customer_name||'Customer')} · ${esc(ago(o.created_at))}</small></span><span class="bzl-pamt"><b>${cash(o.total)}</b><small>to confirm</small></span></button>`).join('')}</div></section>`
   :`<section class="bz3-card bzu-empty">${ic('check')}<b>No new orders</b><small>${loadErr?esc(loadErr):'When a customer orders from your online store, it shows here and on the bell.'}</small></section>`;
  return top+rows+`<button type="button" class="bzu-wide" data-oact="manage">${ic('cart')}Manage all orders</button><button type="button" class="bzu-wide ghost" data-oact="store">${ic('cloud')}Online store & cloud settings</button><button type="button" class="bzu-wide ghost" data-oact="refresh">${ic('history')}Check again</button>`;
 }
 function drawOrders(){const sec=page('bzOrders','cart','Online orders','Orders from your online store');sec.querySelector('.bzu-body').innerHTML=ordersHTML();}
 async function loadOrders(){
  const api=window.BURHAN_ONLINE_STORE;if(!signedIn()||!api?.getPendingOrderNotifications){drawOrders();return;}
  loading=true;loadErr='';drawOrders();
  try{const r=await api.getPendingOrderNotifications();if(Array.isArray(r))window.BURHAN_PENDING_ORDERS=r;}catch(e){loadErr='Could not check orders. Check your internet and try again.';}
  loading=false;drawOrders();
 }
 function openOrders(){if(window.BURHAN_STORE)return window.BURHAN_STORE.openOrders('Pending');go('bzOrders');loadOrders();}

 // ---- Staff window: explain an empty window ---------------------------------------------
 function staffNote(){
  const content=$('burhanStaffModalContent');if(!content)return;
  const visible=[...content.children].some(c=>c.id!=='bzuStaffNote'&&!c.hidden&&!c.classList.contains('hidden')&&c.offsetParent!==null&&(c.textContent||'').trim());
  let note=$('bzuStaffNote');
  if(visible){note?.remove();return;}
  if(!note){note=document.createElement('div');note.id='bzuStaffNote';content.prepend(note);}
  note.innerHTML=`<span class="bzu-ic">${ic('staff')}</span><b>${signedIn()?'Staff list is not loaded yet':'Sign in to manage staff'}</b><small>${signedIn()?'The staff list needs an internet connection to the BURHAN cloud. Check your internet, then open this again.':'Staff accounts are kept in the BURHAN cloud, so the owner account must be signed in first.'}</small>${signedIn()?'':'<button type="button" class="bze-save" id="bzuStaffSignin">Sign in</button>'}`;
  $('bzuStaffSignin')?.addEventListener('click',()=>{window.BURHAN_STAFF_MODAL?.close?.();window.BURHAN_SIGNIN_MODAL?.open?.();});
 }

 // ---- wiring -------------------------------------------------------------------------
 function onClick(e){
  const t=e.target;
  if(t.closest('#bzMenu')){
   const th=t.closest('[data-theme]');if(th){window.BURHAN_DESIGN?.setMode?.(th.dataset.theme);renderMenu();return;}
   const a=t.closest('[data-mact]');if(a&&MACT[a.dataset.mact]){if(!['close','signout'].includes(a.dataset.mact))window.BURHAN_NAV_MENU_MARK?.();MACT[a.dataset.mact]();}return;
  }
  if(t.closest('#bzBiz [data-bact="save"]')){saveBiz();return;}
  const o=t.closest('#bzOrders [data-oact]');if(o){const k=o.dataset.oact;
   if(k==='signin')window.BURHAN_SIGNIN_MODAL?.open?.();
   else if(k==='refresh')loadOrders();
   else if(k==='store'){if(window.BURHAN_STORE)window.BURHAN_STORE.openStore();else go('websiteCloud');}
   else{if(window.BURHAN_STORE)window.BURHAN_STORE.openOrders('all');else{go('websiteCloud');setTimeout(()=>window.BURHAN_ONLINE_STORE?.openOrders?.(),180);}}
  }
 }
 function hook(){
  const menu=$('burhanTopMenu');
  if(menu&&!menu.__bzu){menu.__bzu=true;new MutationObserver(()=>{if(!menu.hidden&&!$('bzMenu')?.isConnected)renderMenu();else if(!menu.hidden&&!menu.__drawn){renderMenu();}menu.__drawn=!menu.hidden;}).observe(menu,{attributes:true,attributeFilter:['hidden']});}
  const top=window.BURHAN_TOP;
  if(top?.toggleMenu&&!top.toggleMenu.__bzu){const o=top.toggleMenu;const w=function(){const r=o.apply(this,arguments);renderMenu();return r;};w.__bzu=true;top.toggleMenu=w;}
  const sm=window.BURHAN_STAFF_MODAL;
  if(sm?.open&&!sm.open.__bzu){const o=sm.open;const w=function(){const r=o.apply(this,arguments);setTimeout(staffNote,0);return r;};w.__bzu=true;sm.open=w;}
  // receipt shortcut from older places now opens the page
  const more=window.BURHAN_MORE_ACT;void more;
 }
 function wrapTab(){
  const st=window.showTab;if(typeof st!=='function'||st.__bzu)return;
  const w=function(tab){const r=st.apply(this,arguments);if(tab==='bzBiz'){if(!biz)biz=bizVals();drawBiz();}else if(tab==='bzOrders'){drawOrders();}return r;};
  Object.assign(w,st);w.__bzu=true;window.showTab=w;
 }
 function start(){
  page('bzBiz','receipt','Business & receipt','What customers see on their receipt');page('bzOrders','cart','Online orders','Orders from your online store');
  wrapTab();setTimeout(wrapTab,900);
  hook();document.addEventListener('click',onClick);
  window.addEventListener('burhan-orders-updated',()=>{if(!$('bzOrders')?.classList.contains('hidden'))drawOrders();if(!$('burhanTopMenu')?.hidden)renderMenu();});
  setTimeout(hook,800);setTimeout(hook,2500);
 }
 window.BURHAN_MENU_V3={render:renderMenu,openBiz,openOrders,_test:{saveBiz,staffNote}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
