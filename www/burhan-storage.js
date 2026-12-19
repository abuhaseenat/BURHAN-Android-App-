/* BURHAN Storage page, rebuilt (owner's request 2026-12-19).
 * Cloud numbers come from the cloud itself (burhan_storage_usage: the real size of every
 * file this business keeps, grouped by kind, and the database size), measured against the
 * free plan (1 GB files, 500 MB database). Phone numbers are measured on this phone:
 * records, product photos and market trip photos (their own photo stores).
 * Read only: nothing is deleted from here. The old page's tools stay reachable
 * (Back up now, Backup history, biggest product photos).
 */
(function(){
 'use strict';
 if(window.BURHAN_STORAGE_V2)return;
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const owner=()=>{const a=window.BURHAN_ACCESS||{};return !!(a.userId&&a.businessId&&a.role==='owner');};
 const size=b=>{b=Math.max(0,Number(b)||0);if(b<1024)return b+' B';if(b<1048576)return Math.round(b/1024)+' KB';if(b<1073741824)return (b/1048576).toFixed(b<10485760?1:0).replace(/\.0$/,'')+' MB';return (b/1073741824).toFixed(2)+' GB';};
 const pct=(a,b)=>b>0?Math.min(100,a/b*100):0;
 const KINDS=[['backups','Backups','backup','s0','Copies of all your records, made every day'],['products','Product photos','products','s1','Photos shown in the app and on the website'],['sales','Sale photos','receipt','s2','Small photos kept with sales and receipts'],['trips','Market trip photos','bag','s3','Products and receipts snapped at the market'],['other','Other files','storage','so','Logo and other files']];
 let cloud=null,cloudErr='',phone=null,busy=false,checked=null;

 // ---- measuring -------------------------------------------------------------------
 async function readCloud(){
  const c=window.BURHAN_SUPABASE,a=window.BURHAN_ACCESS||{};
  if(!owner())throw new Error('Only the business owner can see cloud space.');
  if(!c?.rpc)throw new Error('Not connected yet. Check your internet and tap Check again.');
  const {data,error}=await c.rpc('burhan_storage_usage',{p_business_id:a.businessId});
  if(error)throw new Error(navigator.onLine===false?'You are offline. Connect to see cloud space.':'Cloud space could not be read. Tap Check again.');
  return data;
 }
 async function productPhotoBytes(){
  try{if(typeof window.burhanOpenPhotoDb!=='function')return null;const d=await window.burhanOpenPhotoDb();
   return await new Promise(res=>{let n=0,c=0;const r=d.transaction('photos','readonly').objectStore('photos').openCursor();
    r.onsuccess=()=>{const cur=r.result;if(!cur)return res({count:c,bytes:n});const v=String(cur.value||'');if(v.startsWith('data:')){c++;n+=Math.floor((v.length-v.indexOf(',')-1)*3/4);}cur.continue();};r.onerror=()=>res(null);});
  }catch(e){return null;}
 }
 function recordBytes(){try{let n=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=new Blob([k,localStorage.getItem(k)||'']).size;}return n;}catch(e){return null;}}
 async function readPhone(){
  const [pp,tp]=await Promise.all([productPhotoBytes(),window.BURHAN_TRIP?.phoneBytes?window.BURHAN_TRIP.phoneBytes():Promise.resolve({count:0,bytes:0})]);
  let total=null;try{if(navigator.storage?.estimate){const e=await navigator.storage.estimate();total=Number(e.usage)||null;}}catch(e){}
  return {records:recordBytes(),products:pp,trips:tp,total};
 }
 async function check(){
  if(busy)return;busy=true;draw();
  const [c,p]=await Promise.allSettled([readCloud(),readPhone()]);
  if(c.status==='fulfilled'){cloud=c.value;cloudErr='';}else{cloudErr=c.reason?.message||'Cloud space could not be read.';}
  if(p.status==='fulfilled')phone=p.value;
  checked=new Date();busy=false;draw();
 }

 // ---- drawing ----------------------------------------------------------------------
 function hero(){
  if(!cloud)return `<section class="bzstg-hero"><div class="bzstg-top"><span class="bzstg-ic">${ic('cloud')}</span><div><b>Cloud space</b><small>Free plan · 1 GB files · 500 MB records</small></div></div>
   <p class="bzstg-msg${cloudErr?' bad':''}">${busy?'Checking…':esc(cloudErr||'Tap Check again to see your cloud space.')}</p></section>`;
  const f=cloud.files||{},ft=Number(cloud.project_files_total||cloud.files_total)||0,fl=Number(cloud.files_limit)||1073741824,db=Number(cloud.db_bytes)||0,dl=Number(cloud.db_limit)||524288000;
  const worst=Math.max(pct(ft,fl),pct(db,dl));const st=worst>=90?['bad','Almost full']:worst>=70?['warn','Getting full']:['ok','Plenty of room'];
  const seg=KINDS.map(([k,,,cls])=>{const b=Number(f[k]?.bytes)||0;return b?`<i class="sw ${cls}" style="width:${Math.max(.6,pct(b,fl)).toFixed(2)}%"></i>`:'';}).join('');
  return `<section class="bzstg-hero"><div class="bzstg-top"><span class="bzstg-ic">${ic('cloud')}</span><div><b>Cloud space</b><small>Free plan</small></div><em class="bzstg-chip ${st[0]}">${st[1]}</em></div>
   <div class="bzstg-meter"><div class="bzstg-mh"><span>Files and photos</span><b>${size(ft)} <small>of 1 GB</small></b></div><div class="bzstg-bar">${seg}</div><small class="bzstg-free">${size(Math.max(0,fl-ft))} free · ${pct(ft,fl).toFixed(1)}% used</small></div>
   <div class="bzstg-meter"><div class="bzstg-mh"><span>Business records</span><b>${size(db)} <small>of 500 MB</small></b></div><div class="bzstg-bar"><i class="sw s4" style="width:${Math.max(.6,pct(db,dl)).toFixed(2)}%"></i></div><small class="bzstg-free">${size(Math.max(0,dl-db))} free · ${pct(db,dl).toFixed(1)}% used</small></div></section>`;
 }
 function cloudList(){
  if(!cloud)return '';const f=cloud.files||{},ft=Math.max(1,Number(cloud.files_total)||0),old=cloud.old_photos||{};
  const rows=KINDS.filter(([k])=>k!=='other'||Number(f.other?.bytes)).map(([k,name,icon,cls,what])=>{const b=Number(f[k]?.bytes)||0,n=Number(f[k]?.count)||0;
   const extra=k==='products'&&Number(old.count)?`<span class="bzstg-old">${ic('alert')}${size(old.bytes)} of these are old copies (${old.count} photo${old.count===1?'':'s'}) no product uses any more.</span>`:'';
   return `<div class="bzstg-row"><span class="bzstg-dot"><i class="sw ${cls}"></i>${ic(icon)}</span><div><b>${name}</b><small>${n?`${n} file${n===1?'':'s'} · `:''}${what}</small>${extra}</div><strong>${size(b)}<small>${b?Math.round(b/ft*100)+'%':'—'}</small></strong></div>`;}).join('');
  return `<section class="bz3-card bzstg-card"><div class="bz3-head"><h3>What uses cloud space</h3></div>${rows}</section>`;
 }
 function phoneList(){
  if(!phone)return '';const p=phone,known=(p.records||0)+(p.products?.bytes||0)+(p.trips?.bytes||0);
  const row=(icon,name,sub,b)=>`<div class="bzstg-row"><span class="bzstg-dot plain">${ic(icon)}</span><div><b>${name}</b><small>${sub}</small></div><strong>${b===null||b===undefined?'—':size(b)}</strong></div>`;
  return `<section class="bz3-card bzstg-card"><div class="bz3-head"><h3>On this phone</h3>${p.total?`<small>${size(Math.max(p.total,known))} in all</small>`:''}</div>
   ${row('inventory','Business records','Products, sales, money and all other records',p.records)}
   ${row('products','Product photos',p.products?`${p.products.count} photo${p.products.count===1?'':'s'}`:'Not measured on this phone',p.products?p.products.bytes:null)}
   ${row('bag','Market trip photos',`${p.trips?.count||0} photo${(p.trips?.count||0)===1?'':'s'}`,p.trips?.bytes||0)}
   ${p.total&&p.total>known?row('storage','App files and cache','Pages, pictures and settings the app keeps',p.total-known):''}
   <p class="bzstg-note">${ic('check')}<span>This is only BURHAN's space, not your phone's free space.</span></p></section>`;
 }
 function draw(){
  const root=$('bzStg');if(!root)return;
  root.innerHTML=`${hero()}${cloudList()}${phoneList()}
   <section class="bz3-card bzstg-card"><div class="bz3-head"><h3>Tools</h3></div>
    <div class="bzstg-acts"><button type="button" data-st="backup">${ic('backup')}<span><b>Back up now</b><small>Save a copy of all records to the cloud</small></span></button>
    <button type="button" data-st="history">${ic('history')}<span><b>Backup history</b><small>See, restore or remove old backups</small></span></button>
    <button type="button" data-st="photos">${ic('image')}<span><b>Biggest product photos</b><small>See which products use the most space</small></span></button></div></section>
   <div class="bzstg-foot"><small>${checked?'Checked '+checked.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):''}</small><button type="button" data-st="check" ${busy?'disabled':''}>${ic('auto')}${busy?'Checking…':'Check again'}</button></div>`;
 }
 function mount(){
  const sec=$('storageManager');if(!sec)return null;
  let root=$('bzStg');if(!root){root=document.createElement('div');root.id='bzStg';const h=sec.querySelector(':scope>h2');(h||sec.firstChild)?h.after(root):sec.prepend(root);sec.classList.add('bzstg-on');
   root.addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(!b||b.disabled)return;const a=b.dataset.st;
    if(a==='check')return check();
    if(a==='backup')return $('burhanStorageBackupNow')?.click();
    if(a==='history')return $('burhanStorageReviewBackups')?.click();
    if(a==='photos')return $('burhanStorageReviewPhotos')?.click();});}
  return root;
 }
 function show(){if(!mount())return;draw();check();}
 function hook(){
  const st=window.showTab;if(typeof st!=='function'||st.__bzstg)return;
  const w=function(tab){const r=st.apply(this,arguments);if(tab==='storageManager')setTimeout(show,60);return r;};w.__bzstg=true;Object.keys(st).forEach(k=>{try{w[k]=st[k];}catch(e){}});window.showTab=w;
 }
 function start(){mount();hook();setTimeout(hook,900);setTimeout(hook,2500);if($('storageManager')&&!$('storageManager').classList.contains('hidden'))show();}
 window.BURHAN_STORAGE_V2={check,show,state:()=>({cloud,cloudErr,phone})};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
