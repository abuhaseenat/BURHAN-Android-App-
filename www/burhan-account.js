/* BURHAN sign-in on new and used phones.
 *  1. Signed out: the sign-in window opens by itself (once per app start). Owner or staff is
 *     decided by the account's email; nobody chooses a role.
 *  2. New phone (no records here): after sign-in a banner shows while the cloud sync brings the
 *     business records to this phone.
 *  3. Used phone: the phone remembers which business its records belong to. If a different
 *     business signs in while those records are still here, sync is stopped (nothing uploads,
 *     nothing mixes) and the person chooses: keep a copy and clear the phone, or sign out.
 */
(function(){
 'use strict';
 if(window.BURHAN_DEVICE_GUARD)return;
 const $=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const MARK='burhan_device_business_v1';
 const DATA_KEY='burhan_business_build1';
 const acc=()=>window.BURHAN_ACCESS||null;
 const toast=t=>{if(typeof window.toast==='function')window.toast(t);};

 function mark(){try{const m=JSON.parse(localStorage.getItem(MARK)||'null');return m&&m.id?m:null;}catch(e){return null;}}
 function setMark(a){try{localStorage.setItem(MARK,JSON.stringify({id:a.businessId,name:a.businessName||'',at:new Date().toISOString()}));}catch(e){}}
 function localDb(){try{return typeof db!=='undefined'&&db?db:null;}catch(e){return window.db||null;}}
 function recordCount(){
  const d=localDb();if(!d)return 0;
  const len=x=>Array.isArray(x)?x.length:0,ml=d.moneyLent||{};
  return len(d.products)+len(d.sales)+len(d.expenses)+len(d.debts)+len(d.posRecords)+len(d.chargingRecords)+len(ml.loans)+len(ml.borrowers);
 }
 // true when this phone still holds another business's records
 function blocked(){
  const a=acc();if(!a?.businessId)return false;
  const m=mark();return !!(m&&m.id!==a.businessId&&recordCount()>0);
 }

 /* ---------- used phone ---------- */
 function showGuard(){
  if($('bzAccGuard'))return;
  const a=acc(),m=mark();
  const el=document.createElement('div');el.id='bzAccGuard';
  el.innerHTML=`<div class="bzag-card" role="dialog" aria-modal="true" aria-labelledby="bzagT">
   <div class="bzag-ic">!</div>
   <h2 id="bzagT">This phone has another business's records</h2>
   <p>Records from <b>${esc(m?.name||'another business')}</b> are saved on this phone. You signed in to <b>${esc(a?.businessName||'a different business')}</b>.</p>
   <p>To keep both businesses safe, nothing will sync until you choose.</p>
   <button type="button" class="bzag-main" data-g="clear">Keep a copy, then clear this phone</button>
   <button type="button" class="bzag-sec" data-g="out">Sign out</button>
   <small class="bzag-msg" role="status"></small>
  </div>`;
  el.addEventListener('click',onGuard);
  document.body.appendChild(el);
 }
 async function saveCopy(){
  const d=localDb();const name='BURHAN_'+String(mark()?.name||'Business').replace(/[^a-z0-9]+/gi,'_')+'_Copy_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  const text=JSON.stringify({app:'BURHAN Business',version:3,schemaVersion:3,exportedAt:new Date().toISOString(),backupType:'device-change-copy',business:mark(),data:d},null,2);
  if(typeof window.BURHAN_ANDROID_SHARE_FILE==='function'){await window.BURHAN_ANDROID_SHARE_FILE({filename:name,text,title:'Save this copy'});return;}
  if(typeof window.exportBackup==='function'){window.exportBackup({safetyCopy:true,silent:true});return;}
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const x=document.createElement('a');x.href=url;x.download=name;document.body.appendChild(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
 function clearPhone(){
  const keep=new Set([MARK]);
  try{Object.keys(localStorage).filter(k=>(k===DATA_KEY||k.startsWith(DATA_KEY+'_'))&&!keep.has(k)).forEach(k=>localStorage.removeItem(k));}catch(e){}
  setMark(acc());
 }
 async function onGuard(e){
  const b=e.target.closest('[data-g]');if(!b)return;const msg=$('bzAccGuard')?.querySelector('.bzag-msg');
  if(b.dataset.g==='out'){$('burhanAuthSignOut')?.click();$('bzAccGuard')?.remove();return;}
  if(b.dataset.g==='clear'){
   b.disabled=true;if(msg)msg.textContent='Preparing the copy…';
   try{await saveCopy();}catch(err){b.disabled=false;if(msg)msg.textContent='The copy was not saved. Try again before clearing.';return;}
   const ok=typeof window.burhanConfirm==='function'?await window.burhanConfirm({title:'Clear this phone now?',message:'Did you save the copy? The other business\'s records will be removed from this phone. Your new business records will then come from the cloud.',confirmText:'Clear this phone',danger:true}):window.confirm('Clear this phone now?');
   if(!ok){b.disabled=false;if(msg)msg.textContent='Nothing was cleared.';return;}
   clearPhone();if(msg)msg.textContent='Cleared. Restarting…';
   setTimeout(()=>location.reload(),400);
  }
 }

 /* ---------- new phone ---------- */
 let bannerTimer=null;
 function syncDone(a){try{const s=window.BURHAN_SYNC_QUEUE?.getState?.()||{};return s.bootstrappedBusinessId===a.businessId;}catch(e){return false;}}
 function showBanner(a){
  if($('bzAccBanner'))return;
  const el=document.createElement('div');el.id='bzAccBanner';el.setAttribute('role','status');
  el.innerHTML='<span class="bzab-spin"></span><div><b>Bringing your records to this phone…</b><small>Keep the app open. This can take a minute.</small></div>';
  document.body.appendChild(el);
  const started=Date.now();clearInterval(bannerTimer);
  bannerTimer=setInterval(()=>{
   const box=$('bzAccBanner');if(!box){clearInterval(bannerTimer);return;}
   if(acc()?.businessId!==a.businessId){box.remove();clearInterval(bannerTimer);return;}
   if(syncDone(a)){clearInterval(bannerTimer);box.classList.add('done');box.innerHTML='<span class="bzab-ok">✓</span><div><b>Your records are here</b><small>'+recordCount()+' records on this phone</small></div>';setTimeout(()=>box.remove(),2600);try{window.renderAll?.();window.BURHAN_HOME?.refresh?.();}catch(e){}return;}
   const sm=box.querySelector('small');
   if(!navigator.onLine){if(sm)sm.textContent='Connect to the internet to get your records.';}
   else if(Date.now()-started>180000){if(sm)sm.textContent='Still working. Open Sync details if this takes too long.';}
  },1500);
 }

 /* ---------- after every verified sign-in ---------- */
 function onReady(){
  const a=acc();if(!a?.businessId)return;
  const m=mark(),n=recordCount();
  if(m&&m.id!==a.businessId&&n>0){showGuard();return;}
  $('bzAccGuard')?.remove();
  if(!m||m.id!==a.businessId)setMark(a);
  if(n===0&&!syncDone(a))showBanner(a);
 }
 window.addEventListener('burhan-owner-ready',()=>setTimeout(onReady,0));
 window.addEventListener('burhan-staff-access-ready',()=>setTimeout(onReady,0));

 /* ---------- signed out: open the sign-in window by itself ---------- */
 let autoOpened=false;
 function autoSignIn(){
  if(autoOpened||acc()?.userId)return;
  const badge=($('burhanAuthBadge')?.textContent||'').toLowerCase();
  if(!/not signed in/.test(badge))return;
  if(document.body.classList.contains('burhan-lock-active')||$('burhanAndroidReveal')||$('burhanAndroidLock'))return;
  const modal=$('burhanSignInModal');if(modal&&!modal.hidden)return;
  autoOpened=true;window.BURHAN_SIGNIN_MODAL?.open?.();
 }
 function watchSignedOut(){
  const badge=$('burhanAuthBadge');
  if(badge)new MutationObserver(()=>{if(/not signed in/i.test(badge.textContent||''))setTimeout(autoSignIn,700);}).observe(badge,{childList:true,subtree:true,characterData:true});
  let tries=0;const t=setInterval(()=>{tries++;autoSignIn();if(autoOpened||acc()?.userId||tries>30)clearInterval(t);},1000);
 }
 // after signing out, offer the sign-in window again next time the page shows
 window.addEventListener('burhan-owner-ready',()=>{autoOpened=false;});
 window.addEventListener('burhan-staff-access-ready',()=>{autoOpened=false;});

 window.BURHAN_DEVICE_GUARD={blocked,mark,recordCount,_test:{onReady,showGuard,showBanner,clearPhone}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watchSignedOut);else watchSignedOut();
})();
