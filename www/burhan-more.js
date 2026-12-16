/* BURHAN Stage 3: new More page.
 * One clean list: the businesses, stock and reports, and every setting
 * (Settings were only in the ☰ menu before). Each row calls the same
 * function the old tile or menu entry called.
 */
(function(){
 'use strict';
 if(window.BURHAN_MORE)return;
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||{};
 const staff=()=>acc().role==='staff';
 const can=(r,w)=>!staff()||acc().permissions?.[r]===true||(w&&acc().permissions?.[w]===true);
 const go=id=>{if(window.BURHAN_LUX?.go)window.BURHAN_LUX.go(id);else window.showTab?.(id);};
 const glossy=k=>window.BURHAN_HOME?.glossy?`<span class="bzg acc-${k}">${window.BURHAN_HOME.glossy(k)}</span>`:`<span class="bzm-ico">${ic(k)}</span>`;
 const line=k=>`<span class="bzm-ico">${ic(k)}</span>`;

 const ACT={
  pos:()=>go('posOverview'),charging:()=>go('chargingOverview'),products:()=>go('productOverview'),
  lending:()=>go('moneyLent'),credit:()=>go('creditOverview'),expenses:()=>go('expenses'),
  reports:()=>go('summary'),history:()=>window.BURHAN_V3_NAV?.history?.(),
  add:()=>window.BURHAN_HOME?.product?.('add'),categories:()=>window.showTab?.('categories'),
  receipt:()=>window.BURHAN_RECEIPT_SETTINGS?.open?.(),
  account:()=>{if(window.BURHAN_SIGNIN_MODAL?.open)window.BURHAN_SIGNIN_MODAL.open();else go('websiteCloud');},
  staff:()=>{if(window.BURHAN_STAFF_MODAL?.open)window.BURHAN_STAFF_MODAL.open();else go('websiteCloud');},
  backup:()=>go('backup'),storage:()=>go('storageManager'),cloud:()=>{if(window.BURHAN_STORE)window.BURHAN_STORE.openStore();else go('websiteCloud');},
  signout:()=>$('burhanAuthSignOut')?.click()
 };
 function rows(){
  const g=[];
  const biz=[];
  if(can('pos.read','pos.write'))biz.push(['pos',glossy('pos'),'POS Float','Opening, closing and daily gain']);
  if(can('charging.read','charging.write'))biz.push(['charging',glossy('charging'),'Charging','Daily income and balance']);
  if(can('products.read','products.write')||can('sales.create'))biz.push(['products',glossy('products'),'Product / Shoe Sales','Sales, stock and product funds']);
  if(!staff())biz.push(['lending',glossy('lending'),'Money Lent','Loans and funds held for others']);
  if(can('debts.read','debts.write'))biz.push(['credit',glossy('credit'),'Credit Given','What customers still owe']);
  if(can('expenses.read','expenses.write'))biz.push(['expenses',glossy('expenses'),'Expenses','Business spending']);
  if(biz.length)g.push(['Businesses',biz]);
  const tools=[];
  if(!staff())tools.push(['reports',line('reports'),'Reports','Daily, weekly and monthly results']);
  tools.push(['history',line('history'),'Activity history','Everything recorded, newest first']);
  if(can('products.write'))tools.push(['add',line('plus'),'Add product','Register a new item'],['categories',line('tag'),'Categories','Main and sub categories']);
  g.push(['Stock and reports',tools]);
  const set=[];
  set.push(['theme',line('sun'),'Appearance','']);
  if(!staff())set.push(['receipt',line('receipt'),'Receipt & business details','Heading, contact and message']);
  set.push(['account',line('user'),'Account & sign-in',acc().email?esc(acc().email):'Sign in to your business account']);
  if(!staff())set.push(['staff',line('staff'),'Staff accounts','Invite staff and set what they can do']);
  if(!staff())set.push(['backup',line('backup'),'Backup & restore','Export or restore your records'],['storage',line('storage'),'Storage','Backups, photos and phone space'],['cloud',line('cloud'),'Website & cloud','Online Hub and cloud account']);
  if(staff()&&$('burhanAuthSignOut'))set.push(['signout',line('back'),'Sign out','Leave this staff account']);
  g.push(['Settings',set]);
  return g;
 }
 function theme(){
  const m=window.BURHAN_DESIGN?.mode?.()||'auto';
  return `<div class="bzm-theme" role="group" aria-label="Appearance">${[['day','sun','Day'],['night','moon','Night'],['auto','auto','Auto']].map(([k,i,l])=>`<button type="button" data-theme="${k}" class="${m===k?'on':''}" aria-pressed="${m===k}">${ic(i)}${l}</button>`).join('')}</div>`;
 }
 function render(){
  const sec=$('more');if(!sec)return;
  let root=$('bzMore');
  if(!root){root=document.createElement('div');root.id='bzMore';sec.insertBefore(root,sec.firstChild);root.addEventListener('click',onClick);}
  sec.classList.add('bzm-on');
  root.innerHTML=`<div class="bzm-head"><h2>More</h2><small>Businesses, reports and settings</small></div>`+rows().map(([title,list])=>`<section class="bzm-group"><h3>${title}</h3><div class="bzm-list">${list.map(([k,icon,t,sub])=>k==='theme'?`<div class="bzm-row static">${icon}<span><b>${t}</b><small>Choose how the app looks</small></span></div>${theme()}`:`<button type="button" class="bzm-row" data-more="${k}">${icon}<span><b>${t}</b>${sub?`<small>${sub}</small>`:''}</span>${ic('chev')}</button>`).join('')}</div></section>`).join('');
 }
 function onClick(e){
  const t=e.target.closest('[data-theme]');if(t){window.BURHAN_DESIGN?.setMode?.(t.dataset.theme);render();return;}
  const b=e.target.closest('[data-more]');if(!b)return;const f=ACT[b.dataset.more];if(f)f();
 }
 function start(){
  render();
  const st=window.showTab;
  if(typeof st==='function'&&!st.__bzm){const w=function(tab){const r=st.apply(this,arguments);if(tab==='more')render();return r;};w.__bzm=true;window.showTab=w;}
  ['burhan-owner-ready','burhan-staff-access-ready'].forEach(ev=>window.addEventListener(ev,render));
 }
 window.BURHAN_MORE={render};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
