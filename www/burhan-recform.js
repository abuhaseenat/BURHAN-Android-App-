/* BURHAN POS / Charging record window, new look (owner's request 2026-12-19).
 * The app's own forms (#posRecordForm, #chargingRecordForm) and their save rules are kept;
 * this only dresses the window: sheet header, a live gain/loss card, the last day's figures
 * with "use last closing as opening", and no empty comparison boxes.
 */
(function(){
 'use strict';
 if(window.BURHAN_RECFORM)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??'').replace(/[,₦\s]/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const pad=x=>String(x).padStart(2,'0');const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const dayName=s=>{if(!s)return 'Today';const t=ymd(new Date()),y=ymd(new Date(Date.now()-864e5));if(s===t)return 'Today';if(s===y)return 'Yesterday';const d=new Date(s+'T12:00:00');return isNaN(d)?s:`${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;};
 const dayOf=v=>String(v||'').slice(0,10);
 const fmtIn=v=>window.BURHAN_NUMBERS?.fmt?window.BURHAN_NUMBERS.fmt(String(v)):String(v);
 let kind='';

 function prevPos(date){return (DB().posRecords||[]).filter(r=>dayOf(r.date)<date).sort((a,b)=>dayOf(b.date).localeCompare(dayOf(a.date)))[0]||null;}
 function prevCh(date){return (DB().chargingRecords||[]).filter(r=>dayOf(r.date)<date).sort((a,b)=>dayOf(b.date).localeCompare(dayOf(a.date)))[0]||null;}
 const closed=r=>r&&r.closing!==null&&r.closing!==undefined&&r.closing!=='';
 const gainOf=r=>(typeof window.posResult==='function'?n(window.posResult(r)):n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn));

 function head(){
  const m=$('luxRecordEntryModal');if(!m)return;
  const date=$(kind==='pos'?'posRecordDate':'chargingDate')?.value||ymd(new Date()),edit=!!$(kind==='pos'?'posRecordEditId':'chargingEditId')?.value;
  const h=m.querySelector('.lux-record-modal-head h3');
  if(h)h.innerHTML=`<small>${kind==='pos'?'POS float':'Charging'}${edit?' · editing':''}</small>${esc(dayName(date))}`;
 }
 function posLive(){
  const box=$('bzrfRes');if(!box)return;
  const date=$('posRecordDate')?.value||ymd(new Date()),cl=$('posClosing')?.value??'',op=n($('posOpening')?.value),ad=n($('posAdded')?.value),wd=n($('posWithdrawn')?.value);
  const pr=prevPos(date);
  const prevHtml=pr&&closed(pr)?`<div class="bzrf-prev"><span>${ic('clock')}<span>Last day (${esc(dayName(dayOf(pr.date)))}): closed at <b>${cash(pr.closing)}</b> · ${gainOf(pr)>=0?'gain':'loss'} ${cash(Math.abs(gainOf(pr)))}</span></span>${!String($('posOpening')?.value||'').trim()?`<button type="button" data-rf="useLast">Use as opening</button>`:''}</div>`:'';
  let res;
  if(String(cl).trim()===''){
   const tmp={date,opening:op,added:ad,withdrawn:wd,closing:null},exp=typeof window.posExpected==='function'?window.posExpected(tmp):op+ad-wd;
   res=String($('posOpening')?.value||'').trim()?`<div class="bzrf-res wait">${ic('pos')}<span><b>Expected closing ${cash(exp)}</b><small>After float moves, expenses and money lent. Type the real closing in the evening.</small></span></div>`+(window.BURHAN_POSDAY?window.BURHAN_POSDAY.breakdownHTML(tmp):''):`<div class="bzrf-res wait">${ic('pos')}<span><b>Gain or loss shows here</b><small>Type the closing float in the evening.</small></span></div>`;}
  else{const ed=$('posRecordEditId')?.value,old=ed?(DB().posRecords||[]).find(x=>x.id===ed):null;
   const tmp={date,opening:op,added:ad,withdrawn:wd,closing:n(cl),closedAt:old&&closed(old)?old.closedAt:''};
   const exp=typeof window.posExpected==='function'?window.posExpected(tmp):op+ad-wd,short=Math.round((n(cl)-exp)*100)/100,moved=(window.posMovedShorts?.(tmp).into||[]),g=short<-0.5?short:Math.round((short-moved.reduce((a,x)=>a+x.amount,0))*100)/100,t=g>0?'gain':g<0?'loss':'zero';
   res=`<div class="bzrf-res ${t}"><small>${g>0?'Gain':g<-0.5?'Short':'No gain or loss'} ${esc(dayName(date).toLowerCase()==='today'?'today':'this day')}</small><b>${g<0?'−':''}${cash(Math.abs(g))}</b><span>Closing ${cash(cl)} − expected ${cash(exp)}${short>=-0.5?moved.map(x=>` − ${cash(x.amount)} miscalculated on ${esc(dayName(x.date))}`).join(''):''}</span></div>`+(window.BURHAN_POSDAY?window.BURHAN_POSDAY.breakdownHTML(tmp):'');}
  const float=ad||wd?`<p class="bzrf-float">${ic('pos')}<span>Float this day: added <b>${cash(ad)}</b> · taken out <b>${cash(wd)}</b></span></p>`:'';
  box.innerHTML=prevHtml+float+res;head();
 }
 function chLive(){
  const box=$('bzrfRes');if(!box)return;
  const date=$('chargingDate')?.value||ymd(new Date()),pr=prevCh(date),inc=n($('chargingIncome')?.value);
  box.innerHTML=(pr?`<div class="bzrf-prev"><span>${ic('clock')}<span>Last day (${esc(dayName(dayOf(pr.date)))}): income <b>${cash(pr.income)}</b></span></span></div>`:'')+
   (inc?`<div class="bzrf-res gain"><small>Income ${esc(dayName(date).toLowerCase()==='today'?'today':'this day')}</small><b>${cash(inc)}</b>${pr?`<span>${inc>=n(pr.income)?'Up':'Down'} ${cash(Math.abs(inc-n(pr.income)))} from the last day</span>`:''}</div>`:`<div class="bzrf-res wait">${ic('charging')}<span><b>Type today's charging income</b><small>The money you got from charging phones.</small></span></div>`);
  head();
 }
 const live=()=>kind==='pos'?posLive():chLive();
 function dress(k){
  const m=$('luxRecordEntryModal');if(!m||m.dataset.bzrf)return;m.dataset.bzrf='1';kind=k;
  m.classList.add('bzrf');m.querySelector('.lux-record-modal-card')?.insertAdjacentHTML('afterbegin','<div class="bzrf-grab"></div>');
  const x=$('luxRecordClose');if(x){x.innerHTML='✕';x.setAttribute('aria-label','Close');}
  m.querySelector('.lux-record-modal-card>p.meta')?.remove();
  const form=$(k==='pos'?'posRecordForm':'chargingRecordForm');if(!form)return;
  form.classList.add('bzrf-form');
  let box=$('bzrfRes');if(box&&box.parentElement!==form){box.remove();box=null;}
  if(!box){box=document.createElement('div');box.id='bzrfRes';const anchor=form.querySelector(k==='pos'?'#posNotes':'#chargingNotes')?.closest('label')||form.querySelector(k==='pos'?'#posLastComparison':'#chargingLastComparison');(anchor||form.lastElementChild).before(box);}
  const save=form.querySelector('button[type="submit"]');if(save&&!save.querySelector('.bzi'))save.insertAdjacentHTML('afterbegin',ic('check'));
  if(!form.dataset.bzrf){form.dataset.bzrf='1';form.addEventListener('input',()=>{if($('luxRecordEntryModal')?.classList.contains('bzrf'))live();});form.addEventListener('change',()=>{if($('luxRecordEntryModal')?.classList.contains('bzrf'))live();});}
  live();
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('#bzrfRes [data-rf="useLast"]');if(!b)return;
  const pr=prevPos($('posRecordDate')?.value||ymd(new Date()));if(!pr)return;
  const f=$('posOpening');if(f){f.value=fmtIn(n(pr.closing));f.dispatchEvent(new Event('input',{bubbles:true}));}
  window.renderPOSCalc?.();posLive();
 });
 // The window is made by several paths (Add button, edit, Home shortcuts), so dress it whenever it appears.
 function check(){const m=$('luxRecordEntryModal');if(!m||m.dataset.bzrf)return;const k=m.querySelector('#posRecordForm')?'pos':m.querySelector('#chargingRecordForm')?'charging':'';if(!k)return;try{dress(k);}catch(e){console.warn('Record window look skipped',e);}}
 new MutationObserver(check).observe(document.body,{childList:true});
 // edit/clear change the fields without input events: refresh the cards
 function hook(){['editPOSRecord','editChargingRecord','resetPOSForm','resetChargingForm'].forEach(fn=>{const f=window[fn];if(typeof f==='function'&&!f.__bzrf){const g=function(){const r=f.apply(this,arguments);setTimeout(()=>{check();if($('luxRecordEntryModal')?.classList.contains('bzrf'))live();},0);return r;};g.__bzrf=true;window[fn]=g;}});}
 hook();setTimeout(hook,800);setTimeout(hook,2500);
 // A new date shows that day's saved figures. With no record that day, a form that was editing
 // another day is emptied; figures typed for a new record are kept.
 function dayChanged(e){
  const pos=e.target?.id==='posRecordDate';if(!pos&&e.target?.id!=='chargingDate')return;
  const date=e.target.value;if(!date)return;
  const id=$(pos?'posRecordEditId':'chargingEditId');if(!id)return;
  const rec=(DB()[pos?'posRecords':'chargingRecords']||[]).find(r=>dayOf(r.date)===date);
  if(rec?id.value===String(rec.id):!id.value)return;
  const put=(k,v)=>{const el=$(k);if(el)el.value=v===null||v===undefined?'':v;};
  id.value=rec?rec.id:'';
  if(pos){put('posOpening',rec?rec.opening:'');put('posClosing',rec?rec.closing:'');put('posAdded',rec?rec.added||0:0);put('posWithdrawn',rec?rec.withdrawn||0:0);put('posNotes',rec?rec.notes:'');window.renderPOSCalc?.();}
  else{put('chargingIncome',rec?rec.income:'');put('chargingNotes',rec?rec.notes:'');}
  setTimeout(()=>{if($('luxRecordEntryModal')?.classList.contains('bzrf'))live();},0);
 }
 document.addEventListener('input',dayChanged,true);document.addEventListener('change',dayChanged,true);
 window.BURHAN_RECFORM={live};
})();
