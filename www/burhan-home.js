/* BURHAN Stage 2: new Home, bottom bar, Money page and hide-amounts.
 * A clean layer on top of the existing app. It only reads data and calls the
 * app's own functions (showTab, BURHAN_LUX, BURHAN_TOP, workspace). Nothing in
 * the old dashboard is deleted: its activity history stays on Home and the old
 * cards are only hidden from view.
 */
(function(){
 'use strict';
 if(window.BURHAN_HOME)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const arr=k=>Array.isArray(DB()[k])?DB()[k]:[];
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const access=()=>window.BURHAN_ACCESS||{};
 const isStaff=()=>access().role==='staff';
 const perms=()=>access().permissions||{};
 const can=(read,write)=>!isStaff()||perms()[read]===true||(write&&perms()[write]===true);
 const ic=(k,cls)=>{const r=window.BURHAN_ICONS?.raw(k)||'';return `<svg class="bzi ${cls||''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${r}</svg>`;};
 /* Solid, shiny filled icons (Stage 2). Each has its own colour fade and a light highlight. */
 const GL={moon:['#E3DBFF','#9C88F2','#5B47C2'],cart:['#B8F5E8','#2EC4A6','#16826E'],pos:['#BDF0FF','#4AB3E0','#1E6F9A'],charging:['#FFF0A8','#FFC13D','#E08A12'],products:['#FFE1B0','#F0A345','#B9661C'],expenses:['#FFC2C2','#F26D6D','#B83A3A'],lending:['#B8F5D8','#3BCB8B','#1C8A5A'],credit:['#E4D4FF','#B48CF2','#7A4FCF'],reports:['#BDF0FF','#4AB3E0','#1E6F9A'],plus:['#FFE1B0','#F0A345','#B9661C'],dashboard:['#FFE1B0','#F0A345','#B9661C']};
 const GART={
  pos:'<rect x="5" y="2" width="14" height="20" rx="3.2" fill="url(#G)"/><rect x="7.4" y="4.6" width="9.2" height="4.4" rx="1.1" fill="#0B2536" opacity=".85"/><rect x="8.2" y="5.4" width="4.5" height="1.2" rx=".6" fill="#7FE3FF"/><g fill="#0B2536" opacity=".8"><rect x="7.6" y="11" width="2.4" height="2" rx=".6"/><rect x="10.8" y="11" width="2.4" height="2" rx=".6"/><rect x="14" y="11" width="2.4" height="2" rx=".6"/><rect x="7.6" y="14.2" width="2.4" height="2" rx=".6"/><rect x="10.8" y="14.2" width="2.4" height="2" rx=".6"/><rect x="14" y="14.2" width="2.4" height="2" rx=".6"/><rect x="7.6" y="17.6" width="8.8" height="1.8" rx=".9"/></g>',
  charging:'<path d="M13.9 1.6 4.8 13.3h6.1l-1 9.1 9.3-12.3h-6.2z" fill="url(#G)" stroke="#FFF3C4" stroke-width=".7" stroke-linejoin="round"/>',
  moon:'<path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z" fill="url(#G)"/><circle cx="17.6" cy="5.2" r="1.1" fill="url(#G)"/><circle cx="20.4" cy="9" r=".8" fill="url(#G)"/>',
  cart:'<path d="M2.5 4.2h2.6l2.3 10.9c.1.6.7 1.1 1.4 1.1h9.4c.6 0 1.2-.4 1.3-1l1.8-7.1H6.3" fill="url(#G)" stroke="url(#G)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="9.4" cy="20" r="1.8" fill="url(#G)"/><circle cx="17.6" cy="20" r="1.8" fill="url(#G)"/>',
  products:'<g transform="translate(12 12) scale(1.13) translate(-12 -13.3)"><path d="M2.5 16V9.6c0-.6.5-1 1.1-.9l3.3.6c.5.1.9.5 1 1l.3 1.1c.1.5.7.7 1.1.4l2-1.3c.4-.2.8-.2 1.1 0l5.2 3.7c.4.3.9.5 1.4.5l1.8.3c.8.1 1.4.8 1.4 1.6v1c0 .6-.4 1-1 1H3.5a1 1 0 0 1-1-1z" fill="url(#G)" stroke="#FFE9C4" stroke-width=".6" stroke-linejoin="round"/><path d="M2.7 16.4h18.6" stroke="#6B3A10" stroke-width="1.1" stroke-linecap="round" opacity=".8"/><path d="M12.4 11.4l.9 1.3M14.6 12.9l.9 1.3M10.3 11.8l.7 1" stroke="#6B3A10" stroke-width="1" stroke-linecap="round" opacity=".85"/></g>',
  expenses:'<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H18v3.5" fill="none" stroke="url(#G)" stroke-width="1.8" stroke-linecap="round"/><rect x="2.8" y="7" width="18.4" height="13.5" rx="3" fill="url(#G)"/><rect x="14.2" y="11.4" width="7" height="4.6" rx="2.3" fill="#7A2323" opacity=".75"/><circle cx="16.7" cy="13.7" r="1.1" fill="#FFD7D7"/>',
  lending:'<circle cx="9" cy="7.4" r="3.6" fill="url(#G)"/><circle cx="17" cy="8.6" r="2.8" fill="url(#G)" opacity=".85"/><path d="M2 21c.3-4.3 2.8-6.7 7-6.7s6.7 2.4 7 6.7z" fill="url(#G)"/><path d="M14.8 14.9c3.9-.8 6.8 1.3 7.2 5.4h-5.2" fill="url(#G)" opacity=".85"/>',
  credit:'<rect x="2" y="4.5" width="20" height="15" rx="3" fill="url(#G)"/><rect x="2" y="8" width="20" height="3" fill="#3E2470" opacity=".7"/><rect x="5" y="14.2" width="6" height="1.8" rx=".9" fill="#F3EBFF"/><rect x="15.5" y="13.6" width="3.5" height="2.6" rx=".8" fill="#FFE29A"/>',
  reports:'<rect x="3.5" y="13" width="4" height="7.5" rx="1.2" fill="url(#G)"/><rect x="10" y="8.5" width="4" height="12" rx="1.2" fill="url(#G)"/><rect x="16.5" y="3.5" width="4" height="17" rx="1.2" fill="url(#G)"/>',
  plus:'<circle cx="12" cy="12" r="9.5" fill="url(#G)"/><path d="M12 7.5v9M7.5 12h9" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>',
  dashboard:'<path d="M3.2 10.6 12 3.2l8.8 7.4V20a1.5 1.5 0 0 1-1.5 1.5h-4.8v-6h-5v6H4.7A1.5 1.5 0 0 1 3.2 20z" fill="url(#G)"/>'
 };
 let gseq=0;
 function glossy(k){
  const c=GL[k]||GL.products,art=GART[k];if(!art)return ic(k);const id='bzG'+(++gseq);
  return `<svg class="bzgl" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient><linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="${id}c">${art.replace(/url\(#G\)/g,'#000')}</clipPath></defs>${art.replace(/url\(#G\)/g,`url(#${id})`)}<rect x="0" y="0" width="24" height="12" fill="url(#${id}h)" clip-path="url(#${id}c)"/></svg>`;
 }
 const sameHtml=h=>String(h).replace(/bzG\d+/g,'bzG');
 const tile=k=>`<span class="bzg acc-${k}">${glossy(k)}</span>`;

 /* ---------- Dates (phone's local day) ---------- */
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const dayOf=v=>{const s=String(v||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;const d=new Date(s);return isNaN(d)?s.slice(0,10):ymd(d);};
 const addDays=(d,k)=>{const x=new Date(d);x.setDate(x.getDate()+k);return x;};
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

 /* ---------- Figures ---------- */
 const posResult=r=>{if(r?.closing===null||r?.closing===undefined||r?.closing==='')return null;return (typeof window.posResult==='function'?n(window.posResult(r)):n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn));};
 const saleProfit=s=>s.cancelled?0:n(s.total)-(s.items||[]).reduce((a,x)=>a+n(x.qty)*n(x.unitCost),0);
 function daily(){
  const m={};const at=k=>m[k]||(m[k]={p:0,pos:0,ch:0,exp:0,sales:0,paid:0,share:0,posRec:null,chRec:false});
  arr('sales').forEach(s=>{if(s.cancelled)return;const d=at(dayOf(s.date));d.p+=saleProfit(s);d.sales++;d.paid+=n(s.paid);});
  arr('posRecords').forEach(r=>{const d=at(dayOf(r.date));const g=posResult(r);if(g!==null)d.pos+=g;d.posRec=d.posRec||{closed:g!==null};if(g!==null)d.posRec.closed=true;});
  arr('chargingRecords').forEach(r=>{const d=at(dayOf(r.date));d.ch+=n(r.income);d.chRec=true;});
  arr('expenses').forEach(e=>{const d=at(dayOf(e.date));d.exp+=n(e.amount);if(e.category==='Partner share')d.share+=n(e.amount);});
  return m;
 }
 function sum(m,from,to){
  const o={p:0,pos:0,ch:0,exp:0,sales:0,paid:0,share:0};
  for(const k in m){if(k>=from&&k<=to){const d=m[k];o.p+=d.p;o.pos+=d.pos;o.ch+=d.ch;o.exp+=d.exp;o.sales+=d.sales;o.paid+=d.paid;o.share+=d.share;}}
  o.gain=o.p+o.pos+o.ch;o.net=o.gain-o.exp;return o;
 }
 function periodRange(kind,now){
  now=now||new Date();const t=ymd(now);
  if(kind==='week'){const back=(now.getDay()+6)%7;const mon=addDays(now,-back);return {from:ymd(mon),to:t,prevFrom:ymd(addDays(mon,-7)),prevTo:ymd(addDays(now,-7)),label:'THIS WEEK',vs:'last week'};}
  if(kind==='month'){const first=new Date(now.getFullYear(),now.getMonth(),1);const pf=new Date(now.getFullYear(),now.getMonth()-1,1);const pl=new Date(now.getFullYear(),now.getMonth(),0);const same=new Date(pf.getFullYear(),pf.getMonth(),Math.min(now.getDate(),pl.getDate()));return {from:ymd(first),to:t,prevFrom:ymd(pf),prevTo:ymd(same),label:'THIS MONTH',vs:'last month'};}
  const y=ymd(addDays(now,-1));return {from:t,to:t,prevFrom:y,prevTo:y,label:"TODAY'S",vs:'yesterday'};
 }
 // below zero only because the partner share was paid: still counted, but not shown as a loss
 const onlyShare=o=>o.net<0&&o.net+o.share>=0;
 const short=v=>{const a=Math.abs(v),sg=v<0?'−':'';if(a>=1e6)return sg+'₦'+(a/1e6).toFixed(a>=1e7?0:1).replace(/\.0$/,'')+'m';if(a>=1e3)return sg+'₦'+(a/1e3).toFixed(a>=1e4?0:1).replace(/\.0$/,'')+'k';return sg+'₦'+Math.round(a);};
 function chart(kind,m,now){
  now=now||new Date();const bars=[];const barOf=(a,b)=>{const o=sum(m,a,b);if(kind!=='week'&&kind!=='month')return {v:o.net+o.share};return {v:o.net,calm:onlyShare(o)};};
  if(kind==='week'){const back=(now.getDay()+6)%7;const mon=addDays(now,-back);for(let i=0;i<7;i++){const d=addDays(mon,i),k=ymd(d);bars.push({label:'MTWTFSS'[i],...(k<=ymd(now)?barOf(k,k):{v:null}),cur:k===ymd(now)});}}
  else if(kind==='month'){for(let i=5;i>=0;i--){const f=new Date(now.getFullYear(),now.getMonth()-i,1),l=new Date(f.getFullYear(),f.getMonth()+1,0);bars.push({label:MON[f.getMonth()][0],...barOf(ymd(f),ymd(l)),cur:i===0});}}
  else{for(let i=6;i>=0;i--){const d=addDays(now,-i),k=ymd(d);bars.push({label:WD[d.getDay()][0],...barOf(k,k),cur:i===0});}}
  const max=Math.max(1,...bars.map(b=>Math.abs(b.v||0)));
  return `<div class="bzh-bars2" aria-hidden="true">${bars.map((b,i)=>`<span class="${b.cur?'cur':''}${(b.v||0)<0&&!b.calm?' neg':''}${b.v===null||!b.v||b.calm?' zero':''}"><i style="height:${b.v===null?10:Math.max(14,Math.round(Math.abs(b.v)/max*100))}%;animation-delay:${i*70}ms"></i><em>${b.label}</em></span>`).join('')}</div>`;
 }
 const tone=v=>v>0?'gain':v<0?'loss':'zero';
 const balance=k=>typeof window.BURHAN_financeBalance==='function'?n(window.BURHAN_financeBalance(k)):0;
 const productBalance=()=>typeof window.BURHAN_productAvailableBalance==='function'?n(window.BURHAN_productAvailableBalance()):0;
 const lentOutstanding=()=>{try{return window.ML?n(window.ML._test.totalOutstanding()):0;}catch(e){return 0;}};
 const creditOutstanding=()=>arr('debts').reduce((a,d)=>a+Math.max(0,n(d.balance)),0);
 const stockAlerts=()=>arr('products').filter(p=>p.productType!=='supplier'&&typeof window.stockState==='function'&&window.stockState(p)!=='ok');
 const newest=rows=>(rows||[]).slice().sort((a,b)=>String(b.savedAt||b.updatedAt||b.date||'').localeCompare(String(a.savedAt||a.updatedAt||a.date||'')))[0]||null;

 /* ---------- Sync label ---------- */
 function syncState(){
  if(!access().userId)return {cls:'off',txt:'Not signed in'};
  if(!navigator.onLine)return {cls:'loss',txt:'Offline'};
  // same rule as the Sync page (BURHAN_STORE.syncState)
  const ss=window.BURHAN_STORE?.syncState?.();
  if(ss&&ss[3]){const [lvl,head]=ss;
   if(lvl==='warn')return {cls:'loss',txt:'Sync needs a look',act:'sync'};
   if(lvl==='off')return {cls:'loss',txt:'Offline'};
   if(lvl==='wait')return {cls:'wait',txt:'Syncing…',act:'sync'};
   return {cls:'ok',txt:'Synced',act:'sync'};
  }
  let ops=[],st={};try{st=window.BURHAN_SYNC_QUEUE?.getState()||{};ops=st.operations||[];}catch(e){}
  // records that cannot sync by themselves (conflict, blocked, queue full): say so, so it never looks stuck
  const stuck=ops.filter(o=>/^(conflict|blocked)/.test(String(o.state||''))).length;
  if(st.status==='queue_limit'||st.needsRebase)return {cls:'loss',txt:'Sync needs a look',act:'sync'};
  if(stuck&&stuck===ops.length)return {cls:'loss',txt:`Sync needs a look · ${stuck}`,act:'sync'};
  return ops.length?{cls:'wait',txt:'Syncing…'}:{cls:'ok',txt:'Synced'};
 }
 function name(){const a=access();if(a.role==='staff')return a.displayName||'Staff';const d=String(a.displayName||'').trim();if(d&&!/^admin$/i.test(d)&&d!==a.businessName)return d;const e=String(a.email||'').split('@')[0];return e?e.charAt(0).toUpperCase()+e.slice(1):'Owner';}

 /* ---------- Routing helpers (use the app's own paths) ---------- */
 function go(id){if(typeof window.BURHAN_LUX?.go==='function')window.BURHAN_LUX.go(id);else if(typeof window.showTab==='function')window.showTab(id);}
 function product(tab){if(typeof window.showTab!=='function')return;window.showTab('productOverview');const run=()=>{const w=window.BURHAN_PRODUCT_WORKSPACE_V4;if(w&&typeof w.activate==='function')w.activate(tab);else setTimeout(()=>window.BURHAN_PRODUCT_WORKSPACE_V4?.activate(tab),120);};requestAnimationFrame(run);}
 function record(kind,day){go(kind==='pos'?'posOverview':'chargingOverview');setTimeout(()=>{if(window.BURHAN_RECORDS_V3?.openDay)window.BURHAN_RECORDS_V3.openDay(kind,day);else window.BURHAN_STAGE36_RECORDS?.openForm?.(kind);},140);}
 const ACT={
  breakdown:()=>breakdown(),pos:()=>go('posOverview'),charging:()=>go('chargingOverview'),products:()=>go('productOverview'),expenses:()=>go('expenses'),
  lent:()=>go('moneyLent'),credit:()=>go('creditOverview'),money:()=>showMoney(),reports:()=>go('summary'),storage:()=>go('storageManager'),activity:()=>window.BURHAN_ACTIVITY?.open?.(),customers:()=>window.BURHAN_SEARCH?.openCustomers?.(),suppliers:()=>window.BURHAN_SUPPLIERS?.open?.(),marketTrip:()=>window.BURHAN_TRIP?.open?.(),requests:()=>window.BURHAN_REQUESTS?.open?.(),addExpense:()=>{go('expenses');setTimeout(()=>window.BURHAN_EXPENSES_V3?.open?.('new'),60);},target:()=>targetSheet(),health:()=>window.BURHAN_HEALTH?.open(),closeDay:()=>window.BURHAN_CLOSEDAY?.open(),orders:()=>window.BURHAN_STORE?window.BURHAN_STORE.openStore():window.BURHAN_MENU_V3?.openOrders?.(),
  lowstock:()=>window.BURHAN_TOP?.reviewStock?.(),recordPos:()=>record('pos'),closeYesterday:()=>record('pos',ymd(addDays(new Date(),-1))),recordCharging:()=>record('charging'),addProduct:()=>product('add'),
  sell:()=>openSell(),stock:()=>openStock(),home:()=>go('home'),more:()=>go('more'),signin:()=>window.BURHAN_SIGNIN_MODAL?.open?.(),syncfix:()=>{if(window.BURHAN_STORE2?.openSync)window.BURHAN_STORE2.openSync();else window.BURHAN_SIGNIN_MODAL?.open?.();},
  funds:()=>product('overview'),staffWatch:()=>window.BURHAN_STAFFWATCH?.open?.()
 };
 function openSell(){if(typeof window.BURHAN_SALE?.open==='function')return window.BURHAN_SALE.open();product('sale');}
 function openStock(){if(typeof window.BURHAN_STOCK?.open==='function')return window.BURHAN_STOCK.open();product('stock');}

 /* ---------- Home ---------- */
 let period=localStorage.getItem('burhan_home_period')||'today';if(!['today','week','month'].includes(period))period='today';
 function card(key,icon,title,amount,label,today,tn,act,amt){
  return `<button type="button" class="bzh-card acc-${icon}" data-bzh="${act}" data-card="${key}"><span class="bzh-card-ico">${tile(icon)}</span><b class="bzh-ct">${title}</b><small class="bzh-cl">${label}</small><span class="bzh-crow"><strong class="bzh-money bzh-pill ${amt||''}">${amount}</strong><span class="bzh-go">${ic('chev')}</span></span>${today?`<em class="bzh-today ${tn||''}">${today}</em>`:''}</button>`;
 }
 function signed(v){return (v>0?'+':'')+cash(v);}
 // Monthly target: a slim progress bar under the main card (owner only, kept on this phone)
 const TKEY='burhan_month_target_v1';
 function target(m,now){
  const tg=Number(localStorage.getItem(TKEY))||0;
  if(!tg)return `<button type="button" class="bzh-target set" data-bzh="target"><span>🎯</span><b>Set a monthly target</b><small>See how close you are each day</small></button>`;
  const first=ymd(new Date(now.getFullYear(),now.getMonth(),1)),mo=sum(m,first,ymd(now)).net;
  const dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(),day=now.getDate(),left=dim-day;
  const pct=Math.max(0,Math.min(100,Math.round(mo/tg*100))),pace=Math.round(tg*day/dim),diff=Math.round(mo-pace);
  const note=mo>=tg?'Target reached 🎉':diff>=0?`On track · ${cash(diff)} ahead`:`${cash(-diff)} behind pace · ${left} day${left===1?'':'s'} left`;
  return `<button type="button" class="bzh-target" data-bzh="target"><div class="bzh-tg-top"><span>${MON[now.getMonth()]} target</span><b><span class="bzh-money ${tone(mo)}">${cash(mo)}</span> <small>of ${cash(tg)}</small></b></div><div class="bzh-tg-bar"><i style="width:${pct}%" class="${mo>=tg?'done':diff>=0?'ok':'behind'}"></i><em style="left:${Math.round(day/dim*100)}%"></em></div><small class="bzh-tg-note ${mo>=tg||diff>=0?'gain':'wait'}">${pct}% · ${note}</small></button>`;
 }
 function targetSheet(){
  const old=$('bzTarget');if(old)old.remove();const tg=Number(localStorage.getItem(TKEY))||0;
  const el=document.createElement('div');el.id='bzTarget';
  el.innerHTML=`<div class="bzd-sheet" role="dialog" aria-modal="true" aria-label="Monthly target"><div class="bzd-grab"></div><div class="bzd-head"><div><small>Monthly target</small><b>How much gain do you aim for each month?</b></div><button type="button" class="bzd-x" data-t="close" aria-label="Close">✕</button></div>
   <label class="bzt-amt"><span>Target (₦)</span><input id="bzTargetIn" inputmode="numeric" value="${tg||''}" placeholder="e.g. 300,000" autocomplete="off"></label>
   <div class="bzt-chips">${[100000,200000,300000,500000].map(v=>`<button type="button" data-v="${v}">${cash(v)}</button>`).join('')}</div>
   <small class="bzt-note">Gain means Products profit + POS + Charging, after expenses. Kept on this phone only.</small>
   <div class="bzd-quick">${tg?'<button type="button" class="ghost" data-t="off">Remove target</button>':''}<button type="button" class="bzt-save" data-t="save">Save target</button></div></div>`;
  el.addEventListener('click',e=>{
   if(e.target===el)return el.remove();const v=e.target.closest('[data-v]');const inp=el.querySelector('#bzTargetIn');
   if(v){inp.value=window.BURHAN_NUMBERS?window.BURHAN_NUMBERS.fmt(v.dataset.v):v.dataset.v;return;}
   const t=e.target.closest('[data-t]')?.dataset.t;if(!t)return;
   if(t==='close')return el.remove();
   if(t==='off'){localStorage.removeItem(TKEY);el.remove();render();return;}
   if(t==='save'){const n=Number(String(inp.value).replace(/[^0-9.]/g,''));if(!(n>0)){window.toast?.('Enter a target amount.');return;}localStorage.setItem(TKEY,String(Math.round(n)));el.remove();render();window.toast?.('Monthly target saved');}
  });
  document.body.appendChild(el);setTimeout(()=>el.querySelector('#bzTargetIn')?.focus(),250);
 }
 function render(){
  const home=$('home');if(!home)return;
  let root=$('bzHome');
  if(!root){root=document.createElement('div');root.id='bzHome';const h=home.querySelector('h2');(h||home.firstChild)?home.insertBefore(root,home.firstChild):home.appendChild(root);}
  home.classList.add('bzh-on');
  const now=new Date(),T=ymd(now),Y=ymd(addDays(now,-1)),m=daily(),staff=isStaff(),P=perms();
  const td=m[T]||{},yd=m[Y]||{};
  const hr=now.getHours(),greet=hr<12?'Good morning':hr<17?'Good afternoon':'Good evening';
  const role=staff?(access().roleLabel||'Staff'):'Owner';const sync=syncState();
  const dateTxt=`${WD[now.getDay()]}, ${now.getDate()} ${MON[now.getMonth()]} ${now.getFullYear()}`;
  let html=`<section class="bzh-greet"><div><span class="bzh-hello">${greet},</span><div class="bzh-name"><b>${esc(name())}</b><span class="bzh-role">${esc(role)}</span></div></div><div class="bzh-greet-right"><button type="button" class="bzh-sync ${sync.cls}" data-bzh="${sync.act==='sync'?'syncfix':'signin'}"><i></i>${sync.txt}</button><span class="bzh-date">${dateTxt}</span></div></section>`;
  if(!staff){
   const r=periodRange(period,now),cur=sum(m,r.from,r.to),prev=sum(m,r.prevFrom,r.prevTo);
   const sent=period==='today'?cur.share:0;if(period==='today'){cur.net+=cur.share;prev.net+=prev.share;cur.exp-=cur.share;cur.share=0;}
   const calm=onlyShare(cur),other=cur.exp-cur.share,after=[other?`${cash(other)} expenses`:'',cur.share?`${cash(cur.share)} brother's share`:''].filter(Boolean).join(' and ');
   let badge='';if(!calm&&(prev.net!==0||cur.net!==0)){if(prev.net===0)badge='';else{const pct=Math.round((cur.net-prev.net)/Math.abs(prev.net)*100);badge=`<span class="bzh-trend ${pct>=0?'up':'down'}">${pct>=0?'▲':'▼'} ${Math.abs(pct)}% <small>vs ${r.vs}</small></span>`;}}
   html+=`<div class="bzh-period" role="tablist">${[['today','Today'],['week','This week'],['month','This month']].map(([k,l])=>`<button type="button" role="tab" aria-selected="${k===period}" class="${k===period?'on':''}" data-period="${k}">${l}</button>`).join('')}</div>
   <button type="button" class="bzh-hero" data-bzh="breakdown"><span class="bzh-fx" aria-hidden="true"></span><span class="bzh-shine" aria-hidden="true"></span><div class="bzh-hero-top"><span class="bzh-kicker">${r.label} GAIN · ALL 3 BUSINESSES</span><span class="bzh-live"><i></i>LIVE</span></div>
    <div class="bzh-hero-main"><div class="bzh-hero-left"><strong class="bzh-big bzh-money ${calm?'zero':tone(cur.net)}">${cash(cur.net)}</strong><small>${prev.net||cur.net?`${cash(prev.net)} ${r.vs}`:'No records yet'}${after?` · after ${after}`:''}</small>${sent?`<small>Brother's share sent: ${cash(sent)}</small>`:''}${badge}</div>${chart(period,m,now)}</div>
    <div class="bzh-split"><span><small>Products</small><b class="bzh-money ${tone(cur.p)}">${cash(cur.p)}</b></span><span><small>POS</small><b class="bzh-money ${tone(cur.pos)}">${cash(cur.pos)}</b></span><span><small>Charging</small><b class="bzh-money ${tone(cur.ch)}">${cash(cur.ch)}</b></span></div><small class="bzh-tap">Tap for full breakdown ›</small></button>`;
   html+=target(m,now);
  }
  // 2x2 cards
  const cards=[];
  // order: Products, POS, Charging, Expenses (owner's choice 2026-12-18)
  const held=k=>staff?0:Math.max(0,n(window.BURHAN_fundsHeldBySource?.(k)));
  if(can('products.read','products.write')){
   const tdy=td.sales?`${signed(td.paid)} today · ${td.sales} sale${td.sales===1?'':'s'}`:'No sales yet today';
   cards.push(card('products','products','Products / Shoes',cash(productBalance()+held('products')),'Available balance',tdy,td.sales?'gain':'muted','products'));
  }
  if(can('pos.read','pos.write')){
   let amt=cash(balance('pos')+held('pos')),lab='Current float',tdy='Not recorded today',tone='muted';
   if(td.posRec){if(td.posRec.closed){tdy=signed(td.pos)+' today';tone=td.pos<0?'loss':'gain';}else{tdy='Opened · not closed';tone='wait';}}
   if(staff&&P['pos.read']!==true){const r=newest(arr('posRecords'));const closed=r&&posResult(r)!==null;amt=r?cash(closed?r.closing:r.opening):'No entry';lab=r?(closed?'Last closing':'Last opening'):'Last saved entry';}
   cards.push(card('pos','pos','POS Float',amt,lab,tdy,tone,'pos'));
  }
  if(can('charging.read','charging.write')){
   let amt=cash(balance('charging')+held('charging')),lab='Available balance',tdy=td.chRec?signed(td.ch)+' today':'Not recorded today',tone=td.chRec?'gain':'muted';
   if(staff&&P['charging.read']!==true){const r=newest(arr('chargingRecords'));amt=r?cash(r.income):'No entry';lab='Last saved income';}
   cards.push(card('charging','charging','Charging',amt,lab,tdy,tone,'charging'));
  }
  if(can('expenses.read','expenses.write')){
   const mo=sum(m,T.slice(0,8)+'01',T);cards.push(card('expenses','expenses','Expenses',cash(mo.exp),'This month',`${cash(td.exp||0)} today`,td.exp?'loss':'muted','expenses',mo.exp?'loss':''));
  }
  if(cards.length)html+=`<div class="bzh-grid${cards.length===1?' one':''}">${cards.join('')}</div>`;
  // Money
  const money=[];
  if(!staff)money.push(`<button type="button" class="bzh-mini acc-lending" data-bzh="lent"><small>Money lent · outstanding</small><b class="bzh-money">${cash(lentOutstanding())}</b></button>`);
  if(can('debts.read','debts.write'))money.push(`<button type="button" class="bzh-mini acc-credit" data-bzh="credit"><small>Credit given · outstanding</small><b class="bzh-money">${cash(creditOutstanding())}</b></button>`);
  if(money.length)html+=`<section class="bzh-sec"><div class="bzh-sec-head"><h3>Money</h3><button type="button" class="bzh-link" data-bzh="money">Open Money ›</button></div>${staff?'':(window.BURHAN_WORTH?.homeCard?.()||'')}<div class="bzh-money-row${money.length===1?' one':''}">${money.join('')}</div></section>`;
  // Close the day: a card in the evening while today's records are still open
  const cd=window.BURHAN_CLOSEDAY?.pending?.();
  if(cd&&cd.any&&now.getHours()>=16)html+=`<button type="button" class="bzh-closeday" data-bzh="closeDay"><span class="bzh-cdico">${tile('moon')}</span><span class="bzh-otx"><b>Close the day</b><small>${[cd.posOpen?'POS closing':'',cd.chOpen?'charging income':''].filter(Boolean).join(' and ')} still to record · 1 minute</small></span><span class="bzh-ogo">›</span></button>`;
  // Staff changes made on another phone, to check or undo (owner)
  if(!staff)html+=window.BURHAN_STAFFWATCH?.cardHTML?.()||'';
  // Online orders: its own place on Home (owner)
  if(!staff){const od=Array.isArray(window.BURHAN_PENDING_ORDERS)?window.BURHAN_PENDING_ORDERS:[];const ot=od.reduce((a,o)=>a+(Number(o.total)||0),0);
   html+=`<button type="button" class="bzh-orders${od.length?' has':''}" data-bzh="orders"><span class="bzh-oico">${tile('cart')}${od.length?`<em>${od.length}</em>`:''}</span><span class="bzh-otx"><b>Online store</b><small>${od.length?`${od.length} order${od.length===1?'':'s'} waiting · ${cash(ot)}`:'Orders, website, sync and backup'}</small></span><span class="bzh-ogo">›</span></button>`;}
  // Quick actions (keeps every old dashboard shortcut reachable)
  const qa=[];
  if(can('products.write'))qa.push(['addProduct','plus','Add product']);
  if(can('pos.write'))qa.push(['recordPos','pos','Record POS']);
  if(can('charging.write'))qa.push(['recordCharging','charging','Record charging']);
  if(can('expenses.write'))qa.push(['addExpense','expenses','Add expense']);
  if(!staff&&(window.BURHAN_ACCESS||{}).role==='owner'&&window.BURHAN_TRIP)qa.push(['marketTrip','bag','Market trip']);
  if(!staff&&(window.BURHAN_ACCESS||{}).role==='owner'&&window.BURHAN_REQUESTS)qa.push(['requests','user','Requests & needs']);
  if(qa.length)html+=`<section class="bzh-sec"><div class="bzh-sec-head"><h3>Quick actions</h3></div><div class="bzh-qa">${qa.map(([a,k,l])=>`<button type="button" data-bzh="${a}"><span>${tile(k)}</span><b>${l}</b></button>`).join('')}</div></section>`;
  // glossy icons get a fresh gradient id each time; ignore it, or Home is rebuilt (icons reload, bars regrow) on every visit
  const same=sameHtml(html);if(root._html!==same){root.innerHTML=html;root._html=same;}
  // bars grow once; after that, coming back to Home must not replay it (a hidden page restarts its CSS animations)
  // looping glows follow one clock, so they carry on where they were instead of jumping back to the start
  root.style.setProperty('--bzh-t',(-(Date.now()%840000)/1000).toFixed(2)+'s');
  if(!root.classList.contains('bzh-seen')&&!root.__seenT&&root.getClientRects().length)root.__seenT=setTimeout(()=>{root.classList.add('bzh-seen');requestAnimationFrame(()=>window.BURHAN_CLOCK_SYNC?.(root.closest('section.view')||root));},1200);
 }

 function breakdown(){
  const now=new Date(),r=periodRange(period,now),m=daily(),t=sum(m,r.from,r.to);
  const title=period==='week'?"This Week's Business Breakdown":period==='month'?"This Month's Business Breakdown":"Today's Business Breakdown";
  $('burhanTodayBreakdown')?.remove();
  const el=document.createElement('div');el.id='burhanTodayBreakdown';
  el.innerHTML=`<div class="lux-break-card"><div style="display:flex;justify-content:space-between;align-items:center"><h3>${title}</h3><button class="btn secondary small" type="button" data-close>✕</button></div>
  <div class="lux-list">${[['Product Sales Profit',t.p],['POS Service Gain / Loss',t.pos],['Charging Income',t.ch],['Business Expenses',-t.exp]].map(([k,v])=>`<div class="lux-list-row"><span>${k}</span><b>${cash(v)}</b></div>`).join('')}
  <div class="lux-list-row"><strong>Total Net Gain</strong><strong>${cash(t.net)}</strong></div></div><p class="bzh-note">Figures use the saved business records for this period. POS float gains exclude recorded additions and withdrawals; enter POS-paid expenses as float withdrawals so each expense is counted once.</p>
  <button type="button" class="bzh-wide" data-go-reports>Open full reports ›</button></div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-close]'))el.remove();if(e.target.closest('[data-go-reports]')){el.remove();go('summary');}});
  document.body.appendChild(el);
 }

 /* ---------- Money page ---------- */
 function ensureMoney(){
  let sec=$('bzMoney');if(sec)return sec;
  sec=document.createElement('section');sec.id='bzMoney';sec.className='view hidden';
  const main=document.querySelector('main'),foot=main?.querySelector(':scope>.foot');if(foot)main.insertBefore(sec,foot);else main?.appendChild(sec);return sec;
 }
 /* Money Overview (owner's reference picture, APK 384): loans, money kept for
  * others and customer credit in one place, each person with their balance. All
  * numbers come from the app's own Money Lent and Credit records; every action
  * opens the app's own window (ML.*, Credit page). */
 let mtab=localStorage.getItem('burhan_money_tab')||'loans';
 const fmtD=v=>{const d=new Date(String(v||'').length===10?v+'T12:00:00':v);return isNaN(d)?'':d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});};
 const ageDays=v=>{const d=new Date(String(v||'').length===10?v+'T12:00:00':v);return isNaN(d)?0:Math.max(0,Math.floor((Date.now()-d)/864e5));};
 const initials=nm=>esc(String(nm||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?');
 function moneyData(){
  const d=DB(),ml=d.moneyLent||{},T=window.ML?._test||{};
  const out=k=>{try{return n(T.loanOutstanding?T.loanOutstanding(k):0);}catch(e){return 0;}};
  const loans=[],held=[];
  (ml.borrowers||[]).forEach(b=>{
   const ls=(ml.loans||[]).filter(l=>l.borrowerId===b.id);
   if(ls.length){
    const open=ls.filter(l=>out(l)>0),bal=open.reduce((a,l)=>a+out(l),0);
    const reps=(ml.repayments||[]).filter(r=>r.borrowerId===b.id).map(r=>String(r.date||'')).sort();
    const lastPaid=reps[reps.length-1]||'';
    const since=open.map(l=>String(l.date||'')).sort()[0]||'';
    if(bal>0)loans.push({b,bal,lent:open.reduce((a,l)=>a+n(l.amount),0),since,paid:false});
    else if(lastPaid&&ageDays(lastPaid)<=60)loans.push({b,bal:0,lent:ls.reduce((a,l)=>a+n(l.amount),0),since:'',paid:true,lastPaid});
   }
   const lots=(b.creditLots||[]).filter(x=>x.fundsHeldId&&n(x.remaining)>0),h=lots.reduce((a,x)=>a+n(x.remaining),0);
   if(h>0){const recs=(ml.fundsHeld||[]).filter(f=>f.borrowerId===b.id).map(f=>String(f.date||'')).sort();held.push({b,amt:h,lots,since:recs[0]||''});}
  });
  loans.sort((a,b)=>(a.paid-b.paid)||(b.bal-a.bal));held.sort((a,b)=>b.amt-a.amt);
  const credit=arr('debts').filter(x=>n(x.balance)>0).map(x=>({x,bal:n(x.balance),total:n(x.total||x.amount||x.balance),due:x.dueDate||'',late:!!x.dueDate&&x.dueDate<ymd(new Date())})).sort((a,b)=>(b.late-a.late)||String(a.due||'9').localeCompare(String(b.due||'9'))||(b.bal-a.bal));
  return {loans,held,credit,lentTotal:loans.reduce((a,r)=>a+r.bal,0),heldTotal:held.reduce((a,r)=>a+r.amt,0),creditTotal:credit.reduce((a,r)=>a+r.bal,0)};
 }
 function renderMoney(){
  const sec=ensureMoney();const staff=isStaff(),m=daily(),T=ymd(new Date()),mo=sum(m,T.slice(0,8)+'01',T);
  const canLent=!staff,canCredit=can('debts.read','debts.write');
  const D=moneyData();
  const tabs=[];if(canLent){tabs.push(['loans','Loans',D.loans.filter(r=>!r.paid).length]);tabs.push(['held','Funds held',D.held.length]);}if(canCredit)tabs.push(['credit','Credit',D.credit.length]);
  const BK=window.BURHAN_BANK,canMoves=!staff&&!!BK?.moves;
  if(canMoves){const mm=T.slice(0,7);tabs.push(['moves','Moves',BK.moves().filter(t=>String(t.date||'').slice(0,7)===mm).length]);}
  if(!tabs.some(t=>t[0]===mtab))mtab=tabs[0]?.[0]||'';
  const tiles=[];
  if(canLent)tiles.push(['loans','lending','Loans given',D.lentTotal]);
  if(canLent)tiles.push(['held','storage','Funds held',D.heldTotal]);
  if(canCredit)tiles.push(['credit','credit','Credit given',D.creditTotal]);
  const tileHtml=tiles.length?`<div class="bzm-tiles n${tiles.length}">${tiles.map(([k,i,l,v])=>`<button type="button" class="bzm-tile t-${k} ${mtab===k?'on':''}" data-mt="${k}"><span class="bzm-tic">${ic(i)}</span><small>${l}</small><b class="bzh-money">${cash(v)}</b></button>`).join('')}</div>`:'';
  const tabHtml=tabs.length>1?`<div class="bzm-tabs" role="tablist">${tabs.map(([k,l,c])=>`<button type="button" role="tab" data-mt="${k}" class="${mtab===k?'on':''}" aria-selected="${mtab===k}">${l} <span>${c}</span></button>`).join('')}</div>`:'';
  const dots=`<span class="bzm-dots" data-mact aria-label="More actions">${'<i></i>'.repeat(3)}</span>`;
  let list='',cta='';
  if(mtab==='loans'){
   list=D.loans.length?D.loans.map(r=>`<div class="bzm-row ${r.paid?'paid':''}" role="button" tabindex="0" data-mp="${esc(r.b.id)}"><span class="bzm-av">${initials(r.b.name)}</span><span class="bzm-who"><b>${esc(r.b.name)}</b>${r.paid?`<small class="ok">Fully paid</small>`:`<small>Balance: <span class="bzh-money">${cash(r.bal)}</span></small>`}</span><span class="bzm-amt"><b class="bzh-money">${cash(r.lent)}</b>${r.paid?`<small class="ok">✓ Paid on ${esc(fmtD(r.lastPaid))}</small>`:`<small class="${ageDays(r.since)>30?'late':''}">Since ${esc(fmtD(r.since))}</small>`}</span>${r.paid?'':dots}</div>`).join(''):`<div class="bzm-empty">${ic('lending')}<b>No money lent out</b><small>Loans you give appear here with what is still owed.</small></div>`;
   cta=`<button type="button" class="bzm-cta" data-ma="newLoan">${ic('plus')}New loan</button>`;
  }else if(mtab==='held'){
   list=D.held.length?D.held.map(r=>`<div class="bzm-row" role="button" tabindex="0" data-mp="${esc(r.b.id)}"><span class="bzm-av held">${initials(r.b.name)}</span><span class="bzm-who"><b>${esc(r.b.name)}</b><small>Their money with you</small></span><span class="bzm-amt"><b class="bzh-money held">${cash(r.amt)}</b><small>Since ${esc(fmtD(r.since))}</small></span>${dots}</div>`).join(''):`<div class="bzm-empty">${ic('backup')}<b>No money kept for anyone</b><small>When someone leaves money with you to keep, it shows here.</small></div>`;
   cta=`<button type="button" class="bzm-cta" data-ma="newHeld">${ic('plus')}Keep money for someone</button>`;
  }else if(mtab==='credit'){
   list=D.credit.length?D.credit.slice(0,30).map((r,i)=>`<div class="bzm-row" role="button" tabindex="0" data-mc="${i}"><span class="bzm-av cr">${initials(r.x.customer||'Customer')}</span><span class="bzm-who"><b>${esc(r.x.customer||'Customer')}</b><small>Balance: <span class="bzh-money">${cash(r.bal)}</span></small></span><span class="bzm-amt"><b class="bzh-money">${cash(r.total)}</b><small class="${r.late?'late':''}">${r.due?`${r.late?'Was due':'Due'}: ${esc(fmtD(r.due))}`:'No due date'}</small></span></div>`).join(''):`<div class="bzm-empty">${ic('credit')}<b>Nobody owes you</b><small>Sales on credit appear here until they are paid.</small></div>`;
   cta=`<button type="button" class="bzm-cta" data-ma="credit">${ic('credit')}Open Credit given</button>`;
  }else if(mtab==='moves'&&canMoves){
   // money moves only: Product, POS, Charging, Personal
   const P=BK.POTS||{},pb=BK.personalBalance(),mv=BK.moves().slice(0,80);
   const tm=v=>{const d=new Date(v);if(isNaN(d))return '';let h=d.getHours(),mi=String(d.getMinutes()).padStart(2,'0');const ap=h<12?'AM':'PM';h=h%12||12;return `${h}:${mi} ${ap}`;};
   let last='',rowsMv='';
   mv.forEach(t=>{const day=fmtD(String(t.date||'').slice(0,10));if(day!==last){rowsMv+=`<div class="bzm-day">${esc(day)}</div>`;last=day;}
    rowsMv+=`<div class="bzm-row" role="button" tabindex="0" data-mv="${esc(t.id)}"><span class="bzm-av mv">⇄</span><span class="bzm-who"><b>${esc(P[t.from]||t.from)} → ${esc(P[t.to]||t.to)}</b><small>${esc([tm(t.date),t.note,t.by||t.actorName||''].filter(Boolean).join(' · '))}</small></span><span class="bzm-amt"><b class="bzh-money">${cash(t.amount)}</b></span></div>`;});
   list=`<button type="button" class="bzm-prow bzm-personal" data-ma="personal"><span class="bzh-card-ico">${tile('lending')}</span><span><b>Personal money</b><small>${pb===null?'Not set · tap to add your balance':'Tap to change'}</small></span><strong class="bzh-money">${pb===null?'Set':cash(pb)}</strong><span class="bzm-chev">›</span></button>`+
    (rowsMv||'<div class="empty">No money moves yet. Moves between Product, POS, Charging and Personal show here.</div>');
   cta=`<button type="button" class="bzm-cta" data-ma="move">${ic('plus')}Move money</button>`;
  }
  // everything else that lives under Money (all old shortcuts stay reachable)
  const rows=[];
  if(can('expenses.read','expenses.write'))rows.push(['expenses','expenses','Expenses',cash(mo.exp),'Spent this month',mo.exp?'loss':'']);
  if(!staff)rows.push(['funds','products','Product Funds',cash(productBalance()),'Product money: add, adjust, history','']);
  if(!staff)rows.push(['lent','lending','Money Lent page',cash(lentOutstanding()),'Sources, people and full history','']);
  if(canCredit)rows.push(['credit','credit','Credit page',cash(creditOutstanding()),'Payments, late customers, reports','']);
  const more=rows.map(([a,k,t,v,s2,amt])=>`<button type="button" class="bzm-prow" data-bzh="${a}"><span class="bzh-card-ico">${tile(k)}</span><span><b>${t}</b><small>${s2}</small></span><strong class="bzh-money ${amt}">${v}</strong><span class="bzm-chev">›</span></button>`).join('');
  const cust=can('sales.read')?(window.BURHAN_SEARCH?.customers?.()||[]):[];
  const ppl=[];
  if(can('sales.read'))ppl.push(['customers','lending','Customers',`${cust.length} customer${cust.length===1?'':'s'} · who bought what`]);
  if(!staff)ppl.push(['suppliers','cart','Suppliers','Who you buy from · what to reorder']);
  const rep=ppl.length?`<h3 class="bzm-sub">People</h3><div class="bzm-people">${ppl.map(([a,k,t,s2])=>`<button type="button" class="bzm-prow" data-bzh="${a}"><span class="bzh-card-ico">${tile(k)}</span><span><b>${t}</b><small>${s2}</small></span><span class="bzm-chev">›</span></button>`).join('')}</div>`:'';
  const html=`<div class="bzm-head"><h2>Money Overview</h2><p>${staff?'Credit and expenses in one place.':'Loans, funds held, credit and money moves in one place.'}</p></div>
   ${tileHtml}${tabHtml}${mtab?`<div class="bzm-list">${list}</div>${cta}`:''}
   ${more?`<h3 class="bzm-sub">More money</h3><div class="bzm-people">${more}</div>`:''}${rep}
   ${!tiles.length&&!more&&!rep?'<div class="empty">You do not have access to money records.</div>':''}`;
  const same=sameHtml(html);if(sec.__html!==same){sec.innerHTML=html;sec.__html=same;}
  sec.__data=D;
 }
 function moneyAction(bid){
  const D=$('bzMoney')?.__data,b=(DB().moneyLent?.borrowers||[]).find(x=>x.id===bid);if(!b)return;
  const h=D?.held.find(r=>r.b.id===bid),l=D?.loans.find(r=>r.b.id===bid&&!r.paid);
  const acts=[];
  if(l)acts.push(['repay','check','Record repayment',`Still owes ${cash(l.bal)}`]);
  if(h)acts.push(['collect','back','Give back kept money',`${cash(h.amt)} is theirs`]);
  acts.push(['loan','plus','New loan','Lend more to '+b.name.split(' ')[0]]);
  acts.push(['person','user','Open person','Loans, money kept, history']);
  if(b.phone)acts.push(['call','user','Call',b.phone]);
  $('bzMAct')?.remove();
  const el=document.createElement('div');el.id='bzMAct';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="${esc(b.name)}"><div class="bzd-grab"></div><div class="bzd-head"><div class="bzm-shead"><span class="bzm-av${h&&!l?' held':''}">${initials(b.name)}</span><b>${esc(b.name)}</b></div><button type="button" class="bzd-x" data-x aria-label="Close">✕</button></div><div class="bzm-acts">${acts.map(([a,i,t,s2])=>`<button type="button" data-a="${a}"><span>${ic(i)}</span><b>${esc(t)}</b><small>${esc(s2)}</small></button>`).join('')}</div></div>`;
  el.addEventListener('click',e=>{
   if(e.target===el||e.target.closest('[data-x]')){el.remove();return;}
   const a=e.target.closest('[data-a]')?.dataset.a;if(!a)return;el.remove();
   if(a==='repay')window.ML?.openRepaymentFor?.(bid);
   if(a==='collect'){if(h&&h.lots.length===1)window.ML?.collectCredit?.(bid,h.lots[0].id);else window.ML?.borrowerDetail?.(bid);}
   if(a==='loan')window.ML?.openLoan?.(bid);
   if(a==='person')window.ML?.borrowerDetail?.(bid);
   if(a==='call')window.location.href='tel:'+encodeURIComponent(b.phone);
  });
  document.body.appendChild(el);
 }
 document.addEventListener('click',e=>{
  const sec=e.target.closest('#bzMoney');if(!sec)return;
  const t=e.target.closest('[data-mt]');
  // a summary tile selects its tab through the tab bar, so Back can undo it
  if(t&&t.classList.contains('bzm-tile')){const tb=sec.querySelector(`.bzm-tabs [data-mt="${t.dataset.mt}"]`);if(tb&&!tb.classList.contains('on')){tb.click();return;}}
  if(t){mtab=t.dataset.mt;try{localStorage.setItem('burhan_money_tab',mtab);}catch(err){}renderMoney();return;}
  const dot=e.target.closest('[data-mact]');if(dot){e.stopPropagation();moneyAction(dot.closest('[data-mp]')?.dataset.mp);return;}
  const p=e.target.closest('[data-mp]');if(p){window.ML?.borrowerDetail?.(p.dataset.mp);return;}
  const c=e.target.closest('[data-mc]');if(c){const r=sec.__data?.credit[+c.dataset.mc];const nm=r?.x.customer||'';const cu=(window.BURHAN_SEARCH?.customers?.()||[]).find(k=>k.name===nm||(r?.x.phone&&String(k.phone).replace(/\D/g,'').slice(-10)===String(r.x.phone).replace(/\D/g,'').slice(-10)));if(cu&&window.BURHAN_SEARCH?.openCustomer)window.BURHAN_SEARCH.openCustomer(cu.key);else ACT.credit?.();return;}
  const a=e.target.closest('[data-ma]')?.dataset.ma;
  if(a==='newLoan')window.ML?.openLoan?.();
  if(a==='newHeld')window.ML?.openFundsHeld?.();
  if(a==='credit')ACT.credit?.();
  if(a==='move'){window.BURHAN_BANK?.open?.();return;}
  if(a==='personal'){Promise.resolve(window.BURHAN_BANK?.setPersonal?.()).then(()=>renderMoney());return;}
  const mvr=e.target.closest('[data-mv]');
  if(mvr){const t=(window.BURHAN_BANK?.moves?.()||[]).find(x=>String(x.id)===mvr.dataset.mv);if(t)window.BURHAN_BANK.openFix?window.BURHAN_BANK.openFix('move',t.id):Promise.resolve(window.BURHAN_BANK.undoMove(t.id)).then(()=>renderMoney());}
 });
 // Money Lent / Credit windows change the numbers: redraw the page when they close
 new MutationObserver(ms=>{if($('bzMoney')&&!$('bzMoney').classList.contains('hidden')&&ms.some(m=>[...m.removedNodes].some(x=>x.id==='mlModal'||x.id==='bzBankFix')))renderMoney();}).observe(document.body,{childList:true});
 function showMoney(){renderMoney();if(typeof window.showTab==='function')window.showTab('bzMoney');}

 /* ---------- Bottom bar ---------- */
 function buildNav(){
  if($('bzNav'))return;
  const nav=document.createElement('nav');nav.id='bzNav';nav.setAttribute('aria-label','Main navigation');
  nav.innerHTML=[['home','dashboard','Home'],['stock','inventory','Stock'],['sell','cart','Sell'],['money','lending','Money'],['reports','reports','Reports'],['more','more','More']].map(([k,i,l])=>`<button type="button" data-nav="${k}" class="${k==='sell'?'bzn-sell':''}"><span class="bzn-ico">${ic(i)}</span><span class="bzn-label">${l}</span></button>`).join('');
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-nav]');if(!b)return;b.classList.remove('bz-pop');void b.offsetWidth;b.classList.add('bz-pop');setTimeout(()=>b.classList.remove('bz-pop'),500);const k=b.dataset.nav;({home:ACT.home,sell:ACT.sell,stock:ACT.stock,money:ACT.money,reports:ACT.reports,more:ACT.more})[k]();});
  document.body.appendChild(nav);document.documentElement.classList.add('bz-stage2');
 }
 function navState(){
  const nav=$('bzNav');if(!nav)return;
  const v=[...document.querySelectorAll('section.view')].find(x=>!x.classList.contains('hidden'));const id=v?.id||'home';
  const ws=window.BURHAN_PRODUCT_WORKSPACE_V4?.activeTab;
  let k='more';
  if(id==='home')k='home';
  else if(id==='bzSale'||(id==='productOverview'&&ws==='sale'))k='sell';
  else if(id==='bzStock'||id==='productOverview'||id==='stock'||id==='add'||id==='categories')k='stock';
  else if(id==='summary')k='reports';
  else if(['bzMoney','moneyLent','creditOverview','expenses'].includes(id))k='money';
  else if(['posOverview','chargingOverview'].includes(id))k='home';
  nav.querySelectorAll('[data-nav]').forEach(b=>b.classList.toggle('on',b.dataset.nav===k));
  const staff=isStaff(),P=perms();
  nav.querySelector('[data-nav="sell"]').hidden=staff&&P['sales.create']!==true;
  nav.querySelector('[data-nav="stock"]').hidden=staff&&!P['products.read']&&!P['products.write'];
  // owner: Reports takes the last place; staff (no reports) keep More
  nav.querySelector('[data-nav="reports"]').hidden=staff;
  nav.querySelector('[data-nav="more"]').hidden=!staff;
  nav.querySelector('[data-nav="money"]').hidden=staff&&!P['debts.read']&&!P['debts.write']&&!P['expenses.read']&&!P['expenses.write'];
  const hide=id==='websiteCloud'&&!access().userId;nav.classList.toggle('bz-gone',hide);
 }

 /* ---------- Hide amounts: one eye on each money card (owner, 23 Dec) ---------- */
 // Each card remembers its own choice, also after the app is closed. Nothing hides or shows by itself.
 const EKEY='burhan_card_eyes';
 const CARDS='.bzh-hero,.bzh-card,.bzh-mini,.bzh-target,.bza-home,.bz3-hero,.bz3-card,.bz3-pair>*,.bzr-tile,.bzm-tile,.bzm-list,.bzm-prow';
 const TITLES=['.bzh-kicker','.bz3-kicker','.bzh-cl','.bzh-ct','h3','small','b'];
 let shut={};try{shut=JSON.parse(localStorage.getItem(EKEY))||{};}catch(e){}
 // amounts show as ₦**** like a bank app. Only the text on screen changes, never the records; typing boxes are never touched.
 const MASKED=new Map();const MRE=/([−\-+]?\s?₦)\s?\d[\d,]*(\.\d+)?(?:[kKmM]\b)?/g;
 const titleOf=c=>{for(const q of TITLES){const t=c.querySelector(q);if(t)return t;}return null;};
 const cardOf=el=>{let c=null;for(let x=el;x&&x!==document.body;x=x.parentElement)if(x.matches(CARDS))c=x;return c&&!c.querySelector('.bzx-receipt')?c:null;};
 // The same money shown in two places (Home card, business page, Money page) shares one eye (owner, 23 Dec).
const PAGE={posOverview:'pos',chargingOverview:'charging',productOverview:'products',expenses:'expenses',moneyLent:'lent',creditOverview:'credit'};
const CARDKEY={pos:'pos',charging:'charging',products:'products',funds:'products',expenses:'expenses',lent:'lent',credit:'credit',loans:'lent'};
function moneyOf(c){
  if(c.matches('.bz3-hero'))return PAGE[c.closest('section.view')?.id]||'';
  if(c.matches('.bzm-tile'))return CARDKEY[c.dataset.mt]||'';
  if(c.matches('.bzm-list'))return CARDKEY[mtab]||'';
  if(c.matches('.bzh-card,.bzh-mini,.bzm-prow'))return CARDKEY[c.dataset.card||c.dataset.bzh]||'';
  return '';
}
function keyOf(c){
  const money=moneyOf(c);return money?'money|'+money:placeKey(c);
}
function placeKey(c){
  const box=c.closest('section.view,#bzHome,#bzMoney,#bzStock,#bzSale,#bzBiz,#bzOrders');const where=box?box.id:'';
  if(c.matches('.bzm-list'))return where+'|tile|'+mtab; // the list under a Money tile follows that tile's eye
  if(c.matches('.bzm-tile'))return where+'|tile|'+c.dataset.mt;
  const own=c.dataset.bzh||c.dataset.card||c.dataset.worth;if(own)return where+'|'+own;
  const t=titleOf(c);
  const name=(t?t.textContent:c.className).toLowerCase().replace(/january|february|march|april|may\b|june|july|august|september|october|november|december|today|this week|this month|[\d₦*,.]+/g,'').replace(/\s+/g,' ').trim();
  return where+'|'+name;
 }
 const isHidden=el=>{const c=cardOf(el);return !!(c&&shut[keyOf(c)]);};
 function mask(c){
  const w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT,{acceptNode:t=>/₦\s?\d/.test(t.nodeValue)&&t.parentElement&&!t.parentElement.closest('script,style,textarea,option,select,[contenteditable]')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
  const list=[];while(w.nextNode())list.push(w.currentNode);
  list.forEach(t=>{const o=t.nodeValue,m=o.replace(MRE,'$1****');if(m!==o){MASKED.set(t,o);t.nodeValue=m;}});
 }
 function syncEyes(){
  MASKED.forEach((o,t)=>{if(!t.isConnected){MASKED.delete(t);return;}if(!isHidden(t.parentElement)){if(/₦\*{4}/.test(t.nodeValue))t.nodeValue=o;MASKED.delete(t);}});
  document.querySelectorAll(CARDS).forEach(c=>{
   if(cardOf(c)!==c||!/₦/.test(c.textContent))return;
   const title=c.matches('.bzm-list')?null:titleOf(c),h=!!shut[keyOf(c)];
   if(title){
    let b=title.querySelector(':scope>.bz-eyein');
    if(!b){b=document.createElement('span');b.className='bz-eyein';b.setAttribute('role','button');b.tabIndex=0;title.appendChild(b);}
    if(b.dataset.h!==String(h)){b.dataset.h=String(h);b.innerHTML=ic(h?'eyeOff':'eye');b.setAttribute('aria-pressed',String(h));b.setAttribute('aria-label',h?'Show amounts':'Hide amounts');}
   }
   if(h)mask(c);
  });
 }
 // caught first, so tapping an eye never also opens the card under it
 const eyeTap=e=>{
  const b=e.target.closest?.('.bz-eyein');if(!b||(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' '))return;
  e.preventDefault();e.stopImmediatePropagation();
  const c=cardOf(b);if(!c)return;const k=keyOf(c);if(shut[k])delete shut[k];else shut[k]=1;
  try{localStorage.setItem(EKEY,JSON.stringify(shut));}catch(err){}
  syncEyes();
 };
 // keep what was hidden before the eyes were joined: hidden in either place stays hidden in both
{const OLD={'bzHome|pos':'pos','bzHome|charging':'charging','bzHome|products':'products','bzHome|expenses':'expenses','bzHome|lent':'lent','bzHome|credit':'credit','bzMoney|tile|loans':'lent','bzMoney|tile|credit':'credit','bzMoney|expenses':'expenses','bzMoney|funds':'products','bzMoney|lent':'lent','bzMoney|credit':'credit','posOverview|current float':'pos','chargingOverview|available balance':'charging','productOverview|product balance':'products','expenses|spent in':'expenses','moneyLent|people owe you':'lent','creditOverview|customers owe you':'credit'};
 let moved=false;for(const k in OLD)if(shut[k]){shut['money|'+OLD[k]]=1;delete shut[k];moved=true;}
 if(moved)try{localStorage.setItem(EKEY,JSON.stringify(shut));}catch(err){}}
window.addEventListener('click',eyeTap,true);window.addEventListener('keydown',eyeTap,true);
 window.BURHAN_EYES={isHidden};
 let eyePending=false;
 new MutationObserver(()=>{if(eyePending)return;eyePending=true;requestAnimationFrame(()=>{eyePending=false;syncEyes();});}).observe(document.documentElement,{childList:true,subtree:true,characterData:true});

 /* ---------- Clicks, wiring ---------- */
 document.addEventListener('click',e=>{
  const p=e.target.closest('#bzHome [data-period]');if(p){period=p.dataset.period;localStorage.setItem('burhan_home_period',period);render();return;}
  const b=e.target.closest('#bzHome [data-bzh],#bzMoney [data-bzh]');if(!b)return;const f=ACT[b.dataset.bzh];if(f){e.preventDefault();f();}
 });

 // Things to do today: shown inside the bell (with the app's own order and stock alerts)
 // only remind about yesterday's charging if charging is normally recorded (any record in the past week)
 function ydHadWork(m){const now=new Date();for(let i=2;i<=8;i++){if(m[ymd(addDays(now,-i))]?.chRec)return true;}return false;}
 function todos(){
  const now=new Date(),m=daily(),td=m[ymd(now)]||{},yd=m[ymd(addDays(now,-1))]||{},hr=now.getHours(),out=[];
  if(yd.posRec&&!yd.posRec.closed&&can('pos.read','pos.write'))out.push(['closeYesterday','loss',"Yesterday's POS closing is missing",'Tap to record it']);
  if(!td.posRec&&can('pos.read','pos.write'))out.push(['recordPos','wait',"Today's POS opening not recorded",'Tap to record it']);
  if(!yd.chRec&&ydHadWork(m)&&can('charging.read','charging.write'))out.push(['recordCharging','wait',"Yesterday's charging income is missing",'Tap to record it']);
  // POS money short and not settled yet: stays here until found, saved as a loss or as missing
  if(can('pos.read','pos.write'))(window.BURHAN_POSDAY?.toCheck?.()||[]).forEach(r=>{const d=new Date(String(r.date).slice(0,10)+'T12:00:00');out.unshift(['posShort:'+r.id,'loss',`POS money short ${cash(r.missingAmount)}`,`${d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})} · tap to check and settle it`]);});
  if(window.BURHAN_ACCESS?.role==='owner'){const w=window.BURHAN_REQUESTS?.waiting?.();if(w&&w.count)out.push(['requests','wait',w.here?`${w.here} customer item${w.here>1?'s':''} not collected`:`${w.count} customer request${w.count>1?'s':''} waiting`,w.here?'The item is here. Tap to tell the customer':'Waiting 3 days or more · tap to see']);}
  {const hn=window.BURHAN_HEALTH?.bellNote?.();if(hn)out.push(['health','wait','Weekly health check',`${hn} thing${hn===1?'':'s'} in your records to look at`]);}
  {let sl=null;try{sl=JSON.parse(localStorage.getItem('burhan_storage_level')||'null');}catch(e){}if(sl&&sl.pct>=70&&window.BURHAN_ACCESS?.role==='owner')out.push(['storage',sl.pct>=90?'loss':'wait',sl.pct>=90?'Cloud space almost full':'Cloud space getting full',`${sl.pct}% used · tap to free up space`]);}
  if(hr>=18&&window.BURHAN_CLOSEDAY?.pending?.().any)out.unshift(['closeDay','wait','Close the day','POS closing and charging income, in one minute']);
  if(!td.chRec&&hr>=17&&can('charging.read','charging.write'))out.push(['recordCharging','wait',"Today's charging income not recorded",'Tap to record it']);
  return out;
 }
 let bellBusy=false;
 function bell(){
  {
   const list=todos();
   const panel=$('burhanTopNotifications');
   if(panel&&!panel.hidden&&panel.querySelector('.burhan-notify-head')){
    panel.querySelector('.bzn-todo')?.remove();
    const sec=document.createElement('div');sec.className='bzn-todo';
    sec.innerHTML=`<div class="burhan-notify-section-title">TO DO TODAY</div>`+(list.length?list.map(([a,t,txt,sub])=>`<button type="button" class="bzn-todo-row" data-todo="${a}"><i class="${t}"></i><span><b>${txt}</b><small>${sub}</small></span></button>`).join(''):`<div class="burhan-notify-item"><b>All records done</b><small>Nothing to record right now.</small></div>`);
    panel.querySelector('.burhan-notify-head').after(sec);
   }
   const badge=$('burhanNotificationBadge');
   if(badge){const base=badge.dataset.bzBase!==undefined&&badge.textContent===badge.dataset.bzShown?Number(badge.dataset.bzBase):(parseInt(badge.textContent,10)||0)*(badge.hidden?0:1);
    const total=base+list.length,txt=total>99?'99+':String(total);badge.dataset.bzBase=String(base);badge.dataset.bzShown=txt;if(badge.textContent!==txt)badge.textContent=txt;if(badge.hidden!==(total===0))badge.hidden=total===0;}
  }
 }
 function watchBell(){
  const panel=$('burhanTopNotifications'),badge=$('burhanNotificationBadge');
  if(panel&&!panel.__bzn){panel.__bzn=true;new MutationObserver(()=>{if(!panel.querySelector('.bzn-todo'))bell();}).observe(panel,{childList:true,attributes:true,attributeFilter:['hidden']});
   panel.addEventListener('click',e=>{const r=e.target.closest('[data-todo]');if(!r)return;window.BURHAN_TOP?.toggleNotifications?.(false);const k=r.dataset.todo;if(k.startsWith('posShort:'))return window.BURHAN_POSDAY?.openShort?.(k.slice(9));ACT[k]?.();});}
  if(badge&&!badge.__bzn){badge.__bzn=true;new MutationObserver(()=>{if(bellBusy)return;bellBusy=true;try{bell();}finally{Promise.resolve().then(()=>{bellBusy=false;});}}).observe(badge,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden']});}
  bell();
 }

 // One back rule for the new screens, used by the phone's back button.
 // Returns true when it handled the press.
 function appBack(){
  const vis=el=>!!el&&el.isConnected&&el.offsetParent!==null;
  const click=sel=>{const b=document.querySelector(sel);if(b&&vis(b)){b.click();return true;}return false;};
  if(window.BURHAN_ZOOM_BACK?.())return true;
  if(window.BURHAN_DATE_BACK?.())return true;
  if(window.BURHAN_ORDER_WA_BACK?.())return true;
  if($('bzPhotoView')){$('bzPhotoView').remove();return true;}
  if($('bzlRec')){$('bzlRec').remove();return true;}
  { const sm=$('burhanStaffManagementModal'); if(sm&&!sm.hidden){ window.BURHAN_STAFF_MODAL?.close?.(); return true; } }
  { const sg=$('burhanSignInModal'); if(sg&&!sg.hidden&&sg.offsetParent!==null){ window.BURHAN_SIGNIN_MODAL?.close?.(); return true; } }
  { const od=document.querySelector('.bos-order-detail-backdrop'); if(od){ const x=od.querySelector('button[aria-label*="lose" i],[data-close],.bos-close'); if(x)x.click(); else od.remove(); return true; } }
  if(window.BURHAN_GUARD_BACK?.())return true;
  if(window.BURHAN_CHANGELOG_BACK?.())return true;
  if(window.BURHAN_SUPPLIERS_BACK?.())return true;
  if(window.BURHAN_STOCKCOUNT_BACK?.())return true;
  if(window.BURHAN_HEALTH_BACK?.())return true;
  if(window.BURHAN_SEARCH_BACK?.())return true;
  if(window.BURHAN_CLOSEDAY_BACK?.())return true;
  if(window.BURHAN_STOCKTOOLS_BACK?.())return true;
  if($('bzTarget')){$('bzTarget').remove();return true;}
  { const sh=[...document.querySelectorAll('.bzk-back:not(.closing):not(.bzh2-away)')].pop(); if(sh){ const x=sh.querySelector('.bzd-x'); if(x)x.click(); else sh.remove(); return true; } }
  if($('mlModal')){if(!window.BURHAN_ML_BACK?.())window.ML?.closeModal?.();return true;}
  const panel=$('burhanTopNotifications');if(panel&&!panel.hidden){window.BURHAN_TOP?.toggleNotifications?.(false);return true;}
  const menu=$('burhanTopMenu');if(menu&&!menu.hidden){window.BURHAN_TOP?.toggleMenu?.(false);return true;}
  if($('bzSheet'))return click('#bzSheet [data-s="close"]')||($('bzSheet').remove(),true);
  if($('bzDone'))return click('#bzDone [data-d="new"]');
  if(click('#bzAdd .bza-prev'))return true;
  if(vis($('bzAdd'))&&window.BURHAN_PRODUCT_WIZARD?.backToTrip?.())return true;
  const sale=$('bzSale');if(vis(sale)&&sale.querySelector('.bzx-paybar')&&click('#bzSale .bzx-top [data-a="pick"]'))return true;
  return false;
 }
 window.BURHAN_BACK=appBack;
 let rq=false;function refresh(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;try{render();window.BURHAN_ACTIVITY?.refresh?.();if(!$('bzMoney')?.classList.contains('hidden'))renderMoney();navState();buildEye();watchBell();}catch(err){console.warn('BURHAN home render failed',err);}});}
 function wrap(){
  const lux=window.BURHAN_LUX;
  if(lux&&typeof lux.refresh==='function'&&!lux.refresh.__bzh){const o=lux.refresh;const w=function(){const r=o.apply(this,arguments);refresh();return r;};w.__bzh=true;lux.refresh=w;}
  const st=window.showTab;
  if(typeof st==='function'&&!st.__bzh){const w=function(tab){const r=st.apply(this,arguments);refresh();return r;};w.__bzh=true;window.showTab=w;}
  const ra=window.renderAll;
  if(typeof ra==='function'&&!ra.__bzh){const w=function(){const r=ra.apply(this,arguments);refresh();return r;};w.__bzh=true;window.renderAll=w;}
 }
 function start(){
  buildNav();ensureMoney();wrap();setTimeout(wrap,800);refresh();
  ['burhan-sync-state','burhan-orders-updated','burhan-owner-ready','burhan-staff-access-ready','online','offline','focus','burhan-stock-updated'].forEach(ev=>window.addEventListener(ev,refresh));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>{if(!document.hidden&&!$('home')?.classList.contains('hidden'))refresh();},30000);
  // tap feedback everywhere: the pressed button dips for a moment, even on a quick tap
  document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('button:not(:disabled),[role=button],a.bz-btn,.bzx-cartbar');if(!b)return;b.classList.add('bz-press');const off=()=>setTimeout(()=>b.classList.remove('bz-press'),140);b.addEventListener('pointerup',off,{once:true});b.addEventListener('pointercancel',off,{once:true});setTimeout(()=>b.classList.remove('bz-press'),700);},{capture:true,passive:true});
  // workspace tab changes inside Product should update the bottom bar
  document.addEventListener('click',()=>setTimeout(navState,60),true);
 }
 window.BURHAN_HOME={_record:record,refresh,render,showMoney,openSell,openStock,product,go,glossy,_test:{daily,sum,periodRange,dayOf}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
