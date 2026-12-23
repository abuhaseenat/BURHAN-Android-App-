/* BURHAN change log: "before and after" for edits and deletes.
 * Watches the app's save(). After a save the user caused, it compares records with the
 * previous copy and writes what changed (old value → new value, who, when).
 * Stored on this phone only (localStorage), newest first, last 600 changes.
 * Changes that arrive from cloud sync are not logged as edits: we only log saves that
 * follow a tap or key press within a few seconds.
 */
(function(){
 'use strict';
 if(window.BURHAN_CHANGELOG)return;
 const KEY='burhan_change_log_v1',MAX=600;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const owner=()=>(window.BURHAN_ACCESS||{}).role!=='staff';

 // what we watch: collection → [label, name of record, fields {key:[label,type]}]
 const M='money',T='text',D='date',B='yesno';
 const WATCH={
  products:['Product',r=>r.name,{name:['Name',T],price:['Price',M],cost:['Cost',M],threshold:['Low stock alert',T],category:['Category',T],mainCategory:['Group',T],supplierName:['Supplier',T],productCode:['Code',T],published:['On website',B],featured:['Featured',B],_v:['Sizes and colours',T]}],
  sales:['Sale',r=>(r.receiptNo||r.id)+(r.customer?' · '+r.customer:''),{total:['Total',M],customer:['Customer',T],phone:['Phone',T],method:['Paid by',T],date:['Date',D],cancelled:['Cancelled',B],_i:['Items',T]}],
  expenses:['Expense',r=>r.name||r.category||'Expense',{name:['Name',T],amount:['Amount',M],category:['Type',T],date:['Date',D],source:['Paid from',T]}],
  posRecords:['POS day',r=>day(r.date),{opening:['Opening',M],closing:['Closing',M],added:['Added',M],withdrawn:['Taken out',M],date:['Date',D]}],
  chargingRecords:['Charging day',r=>day(r.date),{income:['Income',M],date:['Date',D]}]
 };
 function day(v){if(!v)return '';const d=new Date(String(v).length===10?v+'T12:00:00':v);return isNaN(d)?String(v):d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});}
 function norm(coll,r){
  const f=WATCH[coll][2],o={};
  for(const k in f){
   if(k==='_v')o._v=(Array.isArray(r.variants)?r.variants:[]).map(v=>[v.colour||v.color,v.size].filter(Boolean).join(' / ')).filter(Boolean).sort().join(', ');
   else if(k==='_i')o._i=(r.items||[]).map(x=>`${x.name}${n(x.qty)>1?' ×'+x.qty:''}`).join(', ');
   else o[k]=r[k]==null?'':(f[k][1]===M?n(r[k]):f[k][1]===B?!!r[k]:String(r[k]));
  }
  o._name=WATCH[coll][1](r);return o;
 }
 let snap=null,snapAt=0,lastInput=0;
 function take(){
  const d=DB(),s={};
  for(const c in WATCH){s[c]=new Map();(Array.isArray(d[c])?d[c]:[]).forEach(r=>{if(r&&r.id!=null)s[c].set(String(r.id),norm(c,r));});}
  snap=s;snapAt=Date.now();
 }
 function show(type,v){if(v===''||v==null)return '(empty)';if(type===M)return cash(v);if(type===B)return v?'Yes':'No';if(type===D)return day(v);return String(v);}
 function diff(){
  if(!snap)return [];
  const d=DB(),out=[],a=typeof window.burhanCurrentActor==='function'?window.burhanCurrentActor():null,by=a&&a.performedBy||'',at=new Date().toISOString();
  for(const c in WATCH){
   const f=WATCH[c][2],prev=snap[c],seen=new Set();
   (Array.isArray(d[c])?d[c]:[]).forEach(r=>{
    if(!r||r.id==null)return;const id=String(r.id);seen.add(id);
    const old=prev.get(id);if(!old)return;   // new records already show in their own lists
    const now=norm(c,r),ch=[];
    for(const k in f)if(JSON.stringify(old[k])!==JSON.stringify(now[k]))ch.push([f[k][0],show(f[k][1],old[k]),show(f[k][1],now[k])]);
    if(ch.length)out.push({id:Math.random().toString(36).slice(2,10),at,by,kind:WATCH[c][0],coll:c,rid:id,name:now._name||old._name,changes:ch});
   });
   prev.forEach((old,id)=>{if(!seen.has(id))out.push({id:Math.random().toString(36).slice(2,10),at,by,kind:WATCH[c][0],coll:c,rid:id,name:old._name,deleted:true,changes:[]});});
  }
  return out;
 }
 function read(){try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x:[];}catch(e){return [];}}
 function write(list){try{localStorage.setItem(KEY,JSON.stringify(list.slice(0,MAX)));}catch(e){}}

 // one edit often saves twice (e.g. product, then its sizes): fold changes to the same record made within 20 seconds into one entry
 function merge(fresh,old){
  const out=old.slice();
  fresh.slice().reverse().forEach(e=>{
   const i=out.findIndex(o=>o.coll===e.coll&&o.rid===e.rid&&!o.deleted&&!e.deleted&&Math.abs(Date.parse(e.at)-Date.parse(o.at))<20000);
   if(i<0){out.unshift(e);return;}
   const o=out.splice(i,1)[0],map=new Map(o.changes.map(c=>[c[0],c.slice()]));
   e.changes.forEach(c=>{const m=map.get(c[0]);if(m)m[2]=c[2];else map.set(c[0],c.slice());});
   const ch=[...map.values()].filter(c=>c[1]!==c[2]);
   if(ch.length)out.unshift({...o,at:e.at,name:e.name||o.name,changes:ch});
  });
  return out;
 }
 function wrap(){
  if(typeof window.save!=='function'||window.save.__bzLog)return false;
  const base=window.save;
  const w=function(){
   if(!snap)take();
   const r=base.apply(this,arguments);
   try{
    if(r!==false){
     const user=Date.now()-lastInput<6000;
     if(user){const ch=diff();if(ch.length)write(merge(ch,read()));}
     take();
    }
   }catch(e){console.warn('change log',e);}
   return r;
  };
  w.__bzLog=true;window.save=w;return true;
 }
 // a fresh copy before the user starts editing, if the last one is old (cloud may have changed things)
 const mark=()=>{const now=Date.now();if(now-lastInput>20000&&now-snapAt>20000){try{take();}catch(e){}}lastInput=now;};
 document.addEventListener('pointerdown',mark,true);
 document.addEventListener('keydown',()=>{lastInput=Date.now();},true);

 /* ---------- screen ---------- */
 function open(filter){
  if(!owner())return;
  const all=read().filter(e=>!filter||(e.coll===filter.coll&&e.rid===filter.rid));
  const groups={};all.forEach(e=>{const k=e.at.slice(0,10);(groups[k]=groups[k]||[]).push(e);});
  const today=new Date().toISOString().slice(0,10),yest=new Date(Date.now()-864e5).toISOString().slice(0,10);
  const head=k=>k===today?'Today':k===yest?'Yesterday':day(k);
  const time=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true});
  const item=e=>`<div class="bzcl-item${e.deleted?' del':''}"><div class="bzcl-top"><b>${esc(e.name)}</b><small>${esc(e.kind)} · ${time(e.at)}${e.by?' · '+esc(e.by):''}</small></div>${e.deleted?`<div class="bzcl-ch"><span class="bzcl-del">Deleted</span></div>`:e.changes.map(c=>`<div class="bzcl-ch"><span>${esc(c[0])}</span><s>${esc(c[1])}</s><i>→</i><em>${esc(c[2])}</em></div>`).join('')}</div>`;
  const body=all.length?`<p class="bzk-intro">Every edit and delete made on this phone, with the old value and the new one.</p>${Object.keys(groups).map(k=>`<h4 class="bzq-h4">${head(k)}</h4>${groups[k].map(item).join('')}`).join('')}`
   :`<div class="bzk-empty">${ic('history')}<br>No changes yet.<br><small>When a price, sale, expense or POS day is edited or deleted, you will see the old and new value here.</small></div>`;
  $('bzLog')?.remove();
  const el=document.createElement('div');el.id='bzLog';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="Change log"><div class="bzd-grab"></div><div class="bzd-head"><div><small>${all.length} change${all.length===1?'':'s'}</small><b>Change log</b></div><button type="button" class="bzd-x" data-cl="close" aria-label="Close">✕</button></div><div class="bzk-body">${body}</div></div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-cl=close]'))close();});
  document.body.appendChild(el);
 }
 function close(){const el=$('bzLog');if(!el||el.classList.contains('closing'))return false;el.classList.add('closing');setTimeout(()=>el.remove(),180);return true;}

 function start(){if(!wrap()){let i=0;const t=setInterval(()=>{if(wrap()||++i>40)clearInterval(t);},250);}setTimeout(()=>{try{take();}catch(e){}},400);}
 window.BURHAN_CHANGELOG={open,read,_test:{take,diff,poke:()=>{lastInput=Date.now();}}};
 window.BURHAN_CHANGELOG_BACK=close;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
