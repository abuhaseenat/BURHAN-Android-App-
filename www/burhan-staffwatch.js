/* BURHAN: staff changes to check (idea 19, owner chose "happens at once, owner can undo").
 * Staff edits and cancels go through straight away. On the owner's phone, when cloud sync
 * brings a change to an EXISTING record made on another phone (a staff edit of an expense,
 * POS day or charging day, a deleted record, or a cancelled sale), it is listed in
 * "Staff changes to check" on Home with before → after, and the owner taps OK or Undo.
 *  - Staff phone: a cancelled sale is stamped with who cancelled it (cancelledBy...).
 *  - Owner phone: a snapshot of the four lists (on this phone) is compared after every save.
 *    Changes from the owner's own taps are never listed.
 * Undo puts the old values back (a deleted record comes back as a new copy; a cancelled
 * sale is made active again and its stock taken out again, if the stock is there).
 */
(function(){
 'use strict';
 if(window.BURHAN_STAFFWATCH)return;
 const SNAP='burhan_staffwatch_snap_v1',LIST='burhan_staffwatch_v1';
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||{};
 const isOwner=()=>acc().role==='owner';
 const isStaff=()=>acc().role==='staff';
 const toast=m=>typeof window.toast==='function'?window.toast(m):console.info(m);
 const uid=()=>typeof window.uid==='function'?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const actor=()=>{try{return typeof window.burhanCurrentActor==='function'?(window.burhanCurrentActor()||{}):{};}catch(e){return {};}};
 const when=t=>{const d=new Date(t);if(isNaN(d))return '';const today=new Date().toDateString()===d.toDateString();let h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0'),ap=h<12?'AM':'PM';h=h%12||12;return (today?'Today':d.toLocaleDateString('en-GB',{day:'numeric',month:'short'}))+`, ${h}:${m} ${ap}`;};
 const dayTxt=s=>{const d=new Date(String(s||'').slice(0,10)+'T12:00:00');return isNaN(d)?String(s||''):d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});};

 const T={
  sales:{label:'Sale',pick:r=>({id:r.id,date:r.date,total:r.total,customer:r.customer,receiptNo:r.receiptNo,cancelled:!!r.cancelled,cancelledBy:r.cancelledBy,cancelledByRole:r.cancelledByRole,items:(r.items||[]).map(i=>({productId:i.productId,variantId:i.variantId,qty:i.qty,name:i.name}))}),name:r=>`Sale ${r.receiptNo||r.id} · ${cash(r.total)}${r.customer?' · '+r.customer:''}`},
  expenses:{label:'Expense',fields:[['name','Name'],['amount','Amount',1],['category','Category'],['source','Paid from'],['date','Date',2],['description','Note']],name:r=>`Expense · ${r.name||r.category||''} · ${cash(r.amount)}`},
  posRecords:{label:'POS day',fields:[['opening','Opening',1],['closing','Closing',1],['added','Float added',1],['withdrawn','Withdrawn',1],['date','Date',2],['notes','Note']],name:r=>`POS day · ${dayTxt(r.date)}`},
  chargingRecords:{label:'Charging day',fields:[['income','Income',1],['date','Date',2],['notes','Note']],name:r=>`Charging day · ${dayTxt(r.date)}`}
 };
 const KEYS=Object.keys(T);
 const strip=r=>{const c={...r};['performedBy','performedByRole','performedByUserId','updatedAt','savedAt','createdAt'].forEach(k=>delete c[k]);return c;};
 const compact=(t,r)=>t==='sales'?T.sales.pick(r):JSON.parse(JSON.stringify(r));
 const sig=(t,r)=>t==='sales'?JSON.stringify([!!r.cancelled]):JSON.stringify(strip(r));

 let snap=null,lastInput=0;
 document.addEventListener('pointerdown',()=>{lastInput=Date.now();},true);
 document.addEventListener('keydown',()=>{lastInput=Date.now();},true);
 const fromUser=()=>Date.now()-lastInput<6000;

 function take(){const d=DB(),s={};KEYS.forEach(t=>{s[t]={};(d[t]||[]).forEach(r=>{if(r&&r.id!=null)s[t][String(r.id)]=compact(t,r);});});snap=s;try{localStorage.setItem(SNAP,JSON.stringify(s));}catch(e){}}
 function load(){try{const s=JSON.parse(localStorage.getItem(SNAP)||'null');if(s&&typeof s==='object')snap=s;}catch(e){}}
 const list=()=>{try{const l=JSON.parse(localStorage.getItem(LIST)||'[]');return Array.isArray(l)?l:[];}catch(e){return [];}};
 const store=l=>{try{localStorage.setItem(LIST,JSON.stringify(l.slice(0,80)));}catch(e){}};
 const open_=()=>list().filter(x=>x.status==='new');

 // compare the lists with the snapshot; list changes that came from another phone
 function check(){
  if(!isOwner())return;
  if(!snap){load();if(!snap){take();return;}}
  const d=DB(),user=fromUser(),found=[];
  if(!user)KEYS.forEach(t=>{
   const now=new Map((d[t]||[]).filter(r=>r&&r.id!=null).map(r=>[String(r.id),r]));
   Object.entries(snap[t]||{}).forEach(([id,before])=>{
    const cur=now.get(id);
    if(!cur){found.push({table:t,kind:'delete',recId:id,before,by:''});return;}
    if(sig(t,before)===sig(t,cur))return;
    if(t==='sales'){if(!before.cancelled&&cur.cancelled)found.push({table:t,kind:'cancel',recId:id,before,by:cur.cancelledBy||''});return;}
    if(cur.performedByRole!=='staff')return;
    found.push({table:t,kind:'edit',recId:id,before,after:compact(t,cur),by:cur.performedBy||''});
   });
  });
  take();
  // a big reload from the cloud (new phone, restore, another business) is not staff work
  if(!found.length||found.length>15)return;
  const l=list();found.forEach(f=>l.unshift({id:uid(),at:new Date().toISOString(),status:'new',...f}));store(l);
  try{window.BURHAN_HOME?.refresh?.();}catch(e){}
 }
 function wrapSave(){
  const base=window.save;if(typeof base!=='function'||base.__bzWatch)return;
  const w=function(){const r=base.apply(this,arguments);if(r!==false){try{check();}catch(e){console.warn('staff watch',e);}}return r;};
  w.__bzWatch=true;window.save=w;
 }
 // staff phone: stamp who cancelled a sale
 function wrapCancel(){
  const base=window.cancelSale;if(typeof base!=='function'||base.__bzWatch)return;
  const w=async function(id){
   const s0=(DB().sales||[]).find(x=>String(x.id)===String(id)),was=!!s0?.cancelled;
   const r=await base.apply(this,arguments);
   const s=(DB().sales||[]).find(x=>String(x.id)===String(id));
   if(s&&s.cancelled&&!was){const a=actor();s.cancelledAt=new Date().toISOString();s.cancelledBy=a.performedBy||'';s.cancelledByRole=a.performedByRole||'';s.cancelledByUserId=a.performedByUserId||null;try{window.save?.();}catch(e){}}
   return r;
  };
  w.__bzWatch=true;window.cancelSale=w;
 }
 function hook(){wrapSave();wrapCancel();}
 hook();document.addEventListener('DOMContentLoaded',()=>setTimeout(hook,400));setTimeout(hook,2000);
 window.addEventListener('burhan-owner-ready',()=>{hook();if(!snap){load();if(!snap)take();}});

 // ---- what changed, in words ----
 function fmt(f,v){if(f[2]===1)return v===null||v===undefined||v===''?'—':cash(v);if(f[2]===2)return dayTxt(v);return v===null||v===undefined||v===''?'—':String(v);}
 function diff(x){
  if(x.kind!=='edit')return [];const def=T[x.table];
  return (def.fields||[]).filter(f=>String(x.before?.[f[0]]??'')!==String(x.after?.[f[0]]??'')).map(f=>`${f[1]}: ${fmt(f,x.before?.[f[0]])} → ${fmt(f,x.after?.[f[0]])}`);
 }
 function title(x){
  const def=T[x.table],nm=def.name(x.before||{});
  if(x.kind==='cancel')return `${x.by||'Staff'} cancelled a sale`;
  if(x.kind==='delete')return `${def.label} deleted on another phone`;
  const lab=def.label.replace(/^(Sale|Expense|Charging)/,m=>m.toLowerCase());
  return `${x.by||'Staff'} changed ${/^[aeiou]/i.test(lab)?'an':'a'} ${lab}`;
  void nm;
 }

 // ---- undo ----
 async function undo(id){
  const l=list(),x=l.find(y=>y.id===id);if(!x||x.status!=='new')return false;
  const d=DB(),t=x.table,arr=Array.isArray(d[t])?d[t]:(d[t]=[]);const stamp=new Date().toISOString();
  const yes=await window.burhanConfirm?.({title:'Undo this change?',message:x.kind==='delete'?'The deleted record comes back.':x.kind==='cancel'?'The sale becomes active again and its items are taken out of stock again.':'The old values are put back.',confirmText:'Undo'});
  if(!yes)return false;
  if(x.kind==='edit'){
   const r=arr.find(y=>String(y.id)===String(x.recId));if(!r){toast('This record no longer exists.');return false;}
   (T[t].fields||[]).forEach(([k])=>{if(Object.prototype.hasOwnProperty.call(x.before,k))r[k]=x.before[k];else delete r[k];});
   Object.assign(r,{updatedAt:stamp,...actor()});
  }else if(x.kind==='delete'){
   const copy={...x.before,id:uid(),updatedAt:stamp,savedAt:stamp,createdAt:stamp,...actor()};arr.push(copy);
  }else if(x.kind==='cancel'){
   const s=arr.find(y=>String(y.id)===String(x.recId));if(!s){toast('This sale no longer exists.');return false;}
   if(!s.cancelled){x.status='undone';store(l);return true;}
   const prods=d.products||[],need=[];
   (s.items||[]).forEach(i=>{const p=prods.find(q=>String(q.id)===String(i.productId));if(!p||p.productType==='supplier')return;const v=i.variantId&&Array.isArray(p.variants)?p.variants.find(z=>String(z.id)===String(i.variantId)):null;const have=v?n(v.qty):n(p.qty);if(have<n(i.qty))need.push(`${p.name}: ${have} left, sale needs ${n(i.qty)}`);});
   if(need.length){toast('Not enough stock to undo. '+need[0]);return false;}
   (s.items||[]).forEach(i=>{const p=prods.find(q=>String(q.id)===String(i.productId));if(!p||p.productType==='supplier')return;const v=i.variantId&&Array.isArray(p.variants)?p.variants.find(z=>String(z.id)===String(i.variantId)):null;if(v)v.qty=n(v.qty)-n(i.qty);p.qty=n(p.qty)-n(i.qty);
    try{window.log?.(p,'Sale cancel undone',i.qty,`Owner undid the cancel of ${s.receiptNo||s.id}`);}catch(e){}});
   s.cancelled=false;['cancelledAt','cancelledBy','cancelledByRole','cancelledByUserId'].forEach(k=>delete s[k]);s.updatedAt=stamp;
  }
  lastInput=Date.now();
  if(typeof window.save==='function'&&window.save()===false){toast('Could not save. Nothing was changed.');return false;}
  const l2=list(),x2=l2.find(y=>y.id===id);if(x2){x2.status='undone';x2.doneAt=stamp;}store(l2);
  try{window.renderAll?.();window.BURHAN_HOME?.refresh?.();}catch(e){}
  toast('Change undone.');return true;
 }
 function ok(id){const l=list();l.forEach(y=>{if((id==='all'&&y.status==='new')||y.id===id){y.status='ok';y.doneAt=new Date().toISOString();}});store(l);try{window.BURHAN_HOME?.refresh?.();}catch(e){}}

 // ---- Home card + sheet ----
 function cardHTML(){
  if(!isOwner())return '';const o=open_();if(!o.length)return '';
  const tile=window.BURHAN_HOME?.glossy?`<span class="bzg acc-staff">${window.BURHAN_HOME.glossy('staff')}</span>`:ic('staff');
  return `<button type="button" class="bzh-staffchk" data-bzh="staffWatch"><span class="bzh-cdico">${tile}</span><span class="bzh-otx"><b>Staff changes to check</b><small>${o.length} change${o.length===1?'':'s'} made on another phone · tap to check or undo</small></span><em>${o.length}</em></button>`;
 }
 function row(x){
  const lines=x.kind==='cancel'?[`${(x.before?.items||[]).map(i=>`${i.name||'item'} × ${n(i.qty)}`).join(', ')}`,'Its items went back into stock.']:x.kind==='delete'?[]:diff(x);
  return `<div class="bzsw-row" data-id="${esc(x.id)}"><div class="bzsw-top"><b>${esc(title(x))}</b><small>${esc(when(x.at))}</small></div><div class="bzsw-what">${esc(T[x.table].name(x.before||{}))}</div>${lines.filter(Boolean).map(t=>`<div class="bzsw-line">${esc(t)}</div>`).join('')}
   <div class="bzsw-btns"><button type="button" data-sw="undo" data-id="${esc(x.id)}">${ic('back')}Undo</button><button type="button" class="ok" data-sw="ok" data-id="${esc(x.id)}">${ic('check')}OK</button></div></div>`;
 }
 function open(){
  if(!isOwner())return;
  $('bzStaffWatch')?.remove();const o=open_(),done=list().filter(x=>x.status!=='new').slice(0,6);
  const el=document.createElement('div');el.id='bzStaffWatch';el.className='bzk-back bzb bzsw';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true"><div class="bzd-grab"></div><div class="bzd-head"><div><small>Made on another phone</small><b>Staff changes</b></div><button type="button" class="bzd-x" data-sw="close" aria-label="Close">✕</button></div>
   <div class="bzk-body">${o.length?`<p class="bzk-intro">These changes are already saved. Tap <b>OK</b> if they are right, or <b>Undo</b> to put things back.</p>${o.map(row).join('')}`:`<div class="bzk-empty">${ic('check')}<br>Nothing to check.</div>`}
   ${done.length?`<h4 class="bzq-h4">Checked</h4>${done.map(x=>`<div class="bzk-row"><div><b>${esc(title(x))}</b><small>${esc(T[x.table].name(x.before||{}))}</small></div><strong class="${x.status==='undone'?'loss':''}">${x.status==='undone'?'Undone':'OK'}</strong></div>`).join('')}`:''}</div>
   ${o.length>1?`<div class="bzd-quick"><button type="button" class="bzt-save" data-sw="okall">${ic('check')}All OK</button></div>`:''}</div>`;
  el.addEventListener('click',async e=>{
   if(e.target===el)return close(el);
   const b=e.target.closest('[data-sw]');if(!b)return;const a=b.dataset.sw;
   if(a==='close')return close(el);
   if(a==='ok'){ok(b.dataset.id);return open();}
   if(a==='okall'){ok('all');return close(el);}
   if(a==='undo'){b.disabled=true;await undo(b.dataset.id);b.disabled=false;return open();}
  });
  document.body.appendChild(el);
 }
 function close(el){if(!el||el.classList.contains('closing'))return;el.classList.add('closing');setTimeout(()=>el.remove(),180);}

 window.BURHAN_STAFFWATCH={open,cardHTML,check,undo,ok,list,_test:{take,diff,reset:()=>{snap=null;localStorage.removeItem(SNAP);localStorage.removeItem(LIST);},userAgo:ms=>{lastInput=Date.now()-ms;}}};
})();
