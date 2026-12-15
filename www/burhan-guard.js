/* BURHAN guard: Undo for deletes, and month lock.
 * Both work by watching the app's save().
 *  - Undo: when an expense, POS day or charging day is deleted by the user, a bar shows
 *    "Undo" for 10 seconds. Undo adds the record back as a NEW copy (new id), so the cloud
 *    sees a normal new record and never a clash with the delete.
 *  - Month lock: the owner locks a past month. A user save that adds, edits or deletes a
 *    sale, expense, POS day or charging day dated in a locked month is put back and refused.
 *    Credit payments on old sales are still allowed (paid/balance are not checked).
 *    Changes that come from cloud sync are never blocked (only saves after a tap or key press).
 * Locks are kept on this phone (localStorage).
 */
(function(){
 'use strict';
 if(window.BURHAN_GUARD)return;
 const LKEY='burhan_month_lock_v1';
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const owner=()=>(window.BURHAN_ACCESS||{}).role!=='staff';
 const clone=v=>JSON.parse(JSON.stringify(v));
 const monthOf=r=>String(r&&r.date||'').slice(0,7);
 const monthName=m=>{const d=new Date(m+'-15T12:00:00');return isNaN(d)?m:d.toLocaleDateString('en-GB',{month:'long',year:'numeric'});};
 const pick=(r,keys)=>JSON.stringify(keys.map(k=>k==='items'?(r.items||[]).map(x=>[x.productId,x.variantId,x.qty,x.unitPrice]):r[k]??''));
 const C={
  sales:{label:'Sale',keys:['total','customer','phone','method','date','cancelled','items'],undo:false},
  expenses:{label:'Expense',keys:['name','amount','category','date','source','description'],undo:true,name:r=>r.name||r.category||'Expense'},
  posRecords:{label:'POS day',keys:['opening','closing','added','withdrawn','date','notes'],undo:true,name:r=>'POS '+r.date},
  chargingRecords:{label:'Charging day',keys:['income','date','notes'],undo:true,name:r=>'Charging '+r.date}
 };

 /* ---------- locks ---------- */
 function locks(){try{const x=JSON.parse(localStorage.getItem(LKEY)||'[]');return Array.isArray(x)?x:[];}catch(e){return [];}}
 function setLocks(a){localStorage.setItem(LKEY,JSON.stringify([...new Set(a)].sort()));}
 const isLocked=m=>!!m&&locks().includes(m);

 /* ---------- snapshot ---------- */
 let snap=null,snapAt=0,lastInput=0;
 function take(){
  const d=DB(),s={},L=new Set(locks());
  for(const c in C){
   const m=new Map();
   (Array.isArray(d[c])?d[c]:[]).forEach((r,i)=>{
    if(!r||r.id==null)return;const mo=monthOf(r);
    // keep a full copy when we may need it back: undoable records, and anything in a locked month
    m.set(String(r.id),{sig:pick(r,C[c].keys),month:mo,idx:i,copy:(C[c].undo||L.has(mo))?clone(r):null});
   });
   s[c]=m;
  }
  snap=s;snapAt=Date.now();
 }

 /* ---------- month lock check ---------- */
 function lockProblems(){
  const d=DB(),bad=[];if(!snap||!locks().length)return bad;
  for(const c in C){
   const prev=snap[c],seen=new Set();
   (Array.isArray(d[c])?d[c]:[]).forEach(r=>{
    if(!r||r.id==null)return;const id=String(r.id);seen.add(id);const o=prev.get(id),mo=monthOf(r);
    if(!o){if(isLocked(mo))bad.push({c,id,type:'add',month:mo});return;}
    if(o.sig!==pick(r,C[c].keys)&&(isLocked(mo)||isLocked(o.month)))bad.push({c,id,type:'edit',month:isLocked(o.month)?o.month:mo});
   });
   prev.forEach((o,id)=>{if(!seen.has(id)&&isLocked(o.month))bad.push({c,id,type:'delete',month:o.month});});
  }
  return bad;
 }
 function putBack(bad){
  const d=DB();
  bad.forEach(b=>{
   const arr=d[b.c];if(!Array.isArray(arr))return;const o=snap[b.c].get(b.id);
   const i=arr.findIndex(r=>r&&String(r.id)===b.id);
   if(b.type==='add'){if(i>=0)arr.splice(i,1);return;}
   if(!o||!o.copy)return;
   if(i>=0)arr[i]=clone(o.copy);else arr.splice(Math.min(o.idx,arr.length),0,clone(o.copy));
  });
 }

 /* ---------- undo ---------- */
 let pending=null,timer=null;
 function deletedNow(){
  const d=DB(),out=[];if(!snap)return out;
  for(const c in C){if(!C[c].undo)continue;const ids=new Set((Array.isArray(d[c])?d[c]:[]).map(r=>r&&String(r.id)));snap[c].forEach((o,id)=>{if(!ids.has(id)&&o.copy)out.push({c,rec:o.copy});});}
  return out;
 }
 function offer(list){
  pending=list;clearTimeout(timer);$('bzUndo')?.remove();
  const one=list[0],what=list.length===1?`${C[one.c].label} deleted`:`${list.length} records deleted`;
  const el=document.createElement('div');el.id='bzUndo';el.setAttribute('role','status');
  el.innerHTML=`<span>${ic('check')}${esc(what)}</span><button type="button">Undo</button><i></i>`;
  el.querySelector('button').addEventListener('click',undo);
  document.body.appendChild(el);
  setTimeout(()=>{const t=$('toast');if(t)t.style.display='none';},0);
  timer=setTimeout(hide,10000);
 }
 function hide(){const el=$('bzUndo');pending=null;if(!el)return;el.classList.add('closing');setTimeout(()=>el.remove(),200);}
 function undo(){
  const list=pending;if(!list)return;hide();
  const d=DB(),now=new Date().toISOString(),a=typeof window.burhanCurrentActor==='function'?window.burhanCurrentActor()||{}:{};
  list.forEach(({c,rec})=>{
   const copy=clone(rec);
   copy.id=typeof window.uid==='function'?window.uid():'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
   delete copy.cloudId;delete copy.record_id;delete copy._sync;
   copy.updatedAt=now;if(!Array.isArray(d[c]))d[c]=[];d[c].push(copy);
   if(c==='expenses'){d.history=d.history||[];d.history.push({id:typeof window.uid==='function'?window.uid():'h'+Date.now(),date:now,type:'Expense restored',product:C[c].name(rec),category:rec.category||'Expense',qty:0,note:'Restored with Undo right after it was deleted',cost:n(rec.amount),...a});}
  });
  lastInput=Date.now();
  if(typeof window.save==='function'&&window.save()!==false){
   if(typeof window.toast==='function')window.toast('Restored');
   try{window.renderPhase5?.();window.renderComparisons?.();}catch(e){}
  }
 }

 /* ---------- watch save ---------- */
 function wrap(){
  if(typeof window.save!=='function'||window.save.__bzGuard)return false;
  const base=window.save;
  const w=function(){
   if(!snap)take();
   const user=Date.now()-lastInput<6000;
   if(user){
    const bad=lockProblems();
    if(bad.length){
     putBack(bad);
     const m=bad[0].month;
     if(typeof window.toast==='function')window.toast(`${monthName(m)} is locked. Unlock it in Settings to change it.`);
     try{window.renderAll?.();}catch(e){}
     return false;
    }
   }
   const del=user?deletedNow():[];
   const r=base.apply(this,arguments);
   try{if(r!==false){if(del.length)offer(del);take();}}catch(e){console.warn('guard',e);}
   return r;
  };
  w.__bzGuard=true;window.save=w;return true;
 }
 const mark=()=>{const now=Date.now();if(now-lastInput>20000&&now-snapAt>20000){try{take();}catch(e){}}lastInput=now;};
 document.addEventListener('pointerdown',mark,true);
 document.addEventListener('keydown',()=>{lastInput=Date.now();},true);

 /* ---------- month lock screen (owner) ---------- */
 function months(){
  const d=DB(),out=[],now=new Date();
  for(let i=1;i<=12;i++){
   const t=new Date(now.getFullYear(),now.getMonth()-i,15),m=t.toISOString().slice(0,7);
   const sales=(d.sales||[]).filter(s=>!s.cancelled&&monthOf(s)===m),exp=(d.expenses||[]).filter(e=>monthOf(e)===m);
   const pos=(d.posRecords||[]).filter(r=>monthOf(r)===m).length,ch=(d.chargingRecords||[]).filter(r=>monthOf(r)===m).length;
   out.push({m,sales:sales.length,total:sales.reduce((a,s)=>a+n(s.total),0),exp:exp.length,pos,ch});
  }
  return out;
 }
 function open(){
  if(!owner())return;
  const L=locks();
  const row=x=>{const on=L.includes(x.m),empty=!x.sales&&!x.exp&&!x.pos&&!x.ch;return `<div class="bzk-row bzml-row${on?' on':''}"><div><b>${monthName(x.m)}</b><small>${empty?'No records':`${x.sales} sale${x.sales===1?'':'s'} · ${cash(x.total)}${x.exp?` · ${x.exp} expense${x.exp===1?'':'s'}`:''}${x.pos?` · ${x.pos} POS days`:''}`}</small></div><button type="button" class="bzml-btn" data-ml="${on?'unlock':'lock'}" data-m="${x.m}" aria-pressed="${on}">${on?'🔒 Locked':'Lock'}</button></div>`;};
  $('bzLock')?.remove();
  const el=document.createElement('div');el.id='bzLock';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="Month lock"><div class="bzd-grab"></div><div class="bzd-head"><div><small>${L.length} locked</small><b>Month lock</b></div><button type="button" class="bzd-x" data-ml="close" aria-label="Close">✕</button></div><div class="bzk-body"><p class="bzk-intro">Lock a month once its records are checked. Nobody can then add, change or delete sales, expenses, POS or charging days dated in that month on this phone. Customers can still pay old credit. You can unlock a month at any time.</p>${months().map(row).join('')}</div></div>`;
  el.addEventListener('click',async e=>{
   if(e.target===el||e.target.closest('[data-ml=close]'))return close();
   const b=e.target.closest('[data-ml]');if(!b)return;const m=b.dataset.m;
   if(b.dataset.ml==='lock'){setLocks(locks().concat(m));take();open();}
   if(b.dataset.ml==='unlock'){
    const ok=typeof window.burhanConfirm==='function'?await window.burhanConfirm({title:`Unlock ${monthName(m)}?`,message:'Records in this month can then be changed or deleted again.',confirmText:'Unlock'}):confirm(`Unlock ${monthName(m)}?`);
    if(ok){setLocks(locks().filter(x=>x!==m));take();open();}
   }
  });
  document.body.appendChild(el);
 }
 function close(){const el=$('bzLock');if(!el||el.classList.contains('closing'))return false;el.classList.add('closing');setTimeout(()=>el.remove(),180);return true;}

 function start(){if(!wrap()){let i=0;const t=setInterval(()=>{if(wrap()||++i>40)clearInterval(t);},250);}setTimeout(()=>{try{take();}catch(e){}},400);}
 window.BURHAN_GUARD={open,locks,isLocked,_test:{take,poke:()=>{lastInput=Date.now();},undo}};
 window.BURHAN_GUARD_BACK=close;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
