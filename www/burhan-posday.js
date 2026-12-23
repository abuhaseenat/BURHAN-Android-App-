/* BURHAN POS day (APK 415): expected closing, money short, and settling it.
 * Expected = opening + float added − taken out − POS expenses that day + money moved into POS that day
 * (posExpected / posResult in index.html). When the closing is below it, the day is "to check" until the owner
 * chooses: I found it (fix the closing), Loss with a reason, or Missing (no reason). Loss and missing both reduce
 * that day's gain. Records keep: missingStatus ('check' | 'loss' | 'missing' | 'miscalc' | ''), missingAmount, missingReason.
 * Miscalculated (APK 427): 'miscalc' keeps the short as less gain; 'clean' lowers the opening by the short
 * (it was counted wrong), keeps the first opening in openingWas, and the day is no longer short.
 */
(function(){
 'use strict';
 if(window.BURHAN_POSDAY)return;
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round(x*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const $=id=>document.getElementById(id);
 const closed=r=>!!r&&r.closing!==null&&r.closing!==undefined&&r.closing!=='';
 const dayName=d=>{const x=new Date(String(d).slice(0,10)+'T12:00:00');return isNaN(x)?String(d):x.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});};
 const short0=r=>typeof window.posShortResult==='function'?window.posShortResult(r):window.posResult?.(r);
 const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 const flows=r=>typeof window.posDayFlows==='function'?window.posDayFlows(r):{spent:0,moved:0};
 const expected=r=>typeof window.posExpected==='function'?window.posExpected(r):n(r.opening)+n(r.added)-n(r.withdrawn);

 /** The lines that make the expected amount, for any record-like {date, opening, added, withdrawn, closing, closedAt}. */
 function breakdown(r){
  const f=flows(r),rows=[['Opening float',n(r.opening),'']];
  if(n(r.added))rows.push(['Float added',n(r.added),'+']);
  if(n(r.withdrawn))rows.push(['Float taken out',n(r.withdrawn),'−']);
  if(f.spent)rows.push(['Expenses paid from POS',f.spent,'−']);
  if(f.moved>0)rows.push(['Money put into POS',f.moved,'+']);
  if(f.moved<0)rows.push(['Money lent from POS',-f.moved,'−']);
  return {rows,expected:expected(r)};
 }
 function breakdownHTML(r){
  const b=breakdown(r);
  return `<div class="bzpd-exp">${b.rows.map(([l,v,s])=>`<div><span>${l}</span><b>${s}${cash(v)}</b></div>`).join('')}<div class="tot"><span>Expected in POS</span><b>${cash(b.expected)}</b></div></div>`;
 }
 const label=s=>s==='loss'?'Loss':s==='missing'?'Missing':s==='miscalc'?'Miscalculated':s==='check'?'Short, to check':'';
 function toCheck(){return (DB().posRecords||[]).filter(r=>closed(r)&&r.missingStatus==='check').sort((a,b)=>String(a.date).localeCompare(String(b.date)));}
 function totals(recs){const t={loss:0,missing:0,check:0,miscalc:0};(recs||[]).forEach(r=>{if(closed(r)&&t[r.missingStatus]!==undefined)t[r.missingStatus]+=n(r.missingAmount);});return t;}

 function persist(r){
  r.updatedAt=new Date().toISOString();
  const ok=typeof window.save==='function'?window.save()!==false:true;
  try{window.renderPhase5?.();}catch(_){}
  try{window.BURHAN_LUX?.refresh?.();}catch(_){}
  try{window.BURHAN_HOME?.refresh?.();}catch(_){}
  try{window.BURHAN_NOTIFY?.refresh?.(false);}catch(_){}
  return ok;
 }
 /** Settle a short day: found (amount found goes back into the closing), loss (with reason) or missing. */
 function settle(id,how,extra){
  const r=(DB().posRecords||[]).find(x=>x.id===id);if(!r||!closed(r))return false;
  if(how==='found'){
   const f=n(extra);if(f<=0)return false;
   r.closing=n(r.closing)+f;
   const res=short0(r);
   if(res!==null&&res<-0.5){r.missingAmount=n(-res);r.missingStatus='check';}else{r.missingAmount=0;r.missingStatus='';r.missingReason='';}
  }else if(how==='loss'){r.missingStatus='loss';r.missingReason=String(extra||'').trim().slice(0,120);}
  else if(how==='missing'){r.missingStatus='missing';r.missingReason='';}
  else if(how==='miscalc'){r.miscalcOn=r.missingStatus==='miscalc'?window.posMiscOn?.(r):today();r.missingStatus='miscalc';r.missingReason='Miscalculated';}
  else if(how==='clean'){
   const res=short0(r);const short=res!==null&&res<-0.5?n(-res):0;if(!short)return false;
   if(n(r.opening)-short<0)return false;
   delete r.miscalcOn;if(r.openingWas===undefined||r.openingWas===null)r.openingWas=n(r.opening);
   r.opening=n(n(r.opening)-short);r.openingFixedAt=new Date().toISOString();
   r.missingAmount=0;r.missingStatus='';r.missingReason='';
  }
  else return false;
  return persist(r);
 }

 /** The sheet: what was expected, what was counted, and the choices. opts.onDone(choice) for Close the day. */
 function openShort(id,opts={}){
  const r=(DB().posRecords||[]).find(x=>x.id===id);if(!r||!closed(r))return;
  $('bzPosShort')?.remove();
  const el=document.createElement('div');el.id='bzPosShort';el.className='bzk-back';
  const shut=()=>{el.classList.add('closing');setTimeout(()=>el.remove(),180);};
  let mode='';
  function draw(){
   const res=short0(r),short=res!==null&&res<-0.5?n(-res):0;
   const head=`<div class="bzd-grab"></div><div class="bzd-head"><div><small>POS · ${esc(dayName(r.date))}</small><b>${short?`${cash(short)} short`:'POS settled'}</b></div><button type="button" class="bzd-x" data-p="close" aria-label="Close">✕</button></div>`;
   let body=`<div class="bzk-body">${breakdownHTML(r)}<div class="bzpd-exp"><div><span>You counted</span><b>${cash(r.closing)}</b></div><div class="tot ${short?'short':''}"><span>${short?'Short by':'Difference'}</span><b>${short?'−'+cash(short):cash(n(res))}</b></div></div>`;
   if(!short){body+=`<p class="bzk-intro">The money is all there. Nothing to settle.</p></div><div class="bzd-quick"><button type="button" class="bzt-save" data-p="close">Done</button></div>`;}
   else if(mode==='found'){body+=`<label class="bzc-f big"><span>How much did you find? (₦)</span><input id="bzpdFound" inputmode="numeric" placeholder="0"></label><small class="bzk-note">It is added back to this day's closing.</small></div><div class="bzd-quick"><button type="button" class="ghost" data-p="back">Back</button><button type="button" class="bzt-save" data-p="foundSave">Save</button></div>`;}
   else if(mode==='mis'){body+=`<p class="bzk-intro">A counting or typing mistake. What should happen to the ${cash(short)}?</p>
     <div class="bzpd-choices">
      <button type="button" data-p="misGain"><b>Take it off today's gain</b><small>${String(r.date).slice(0,10)>=today()?`Today shows ${cash(short)} less gain.`:`${cash(short)} comes off today's gain, not ${esc(dayName(r.date))}. If today is not closed yet, it comes off when you close it.`} No more reminders.</small></button>
      <button type="button" data-p="misClean"${n(r.opening)-short<0?' disabled':''}><b>Clean the record</b><small>${n(r.opening)-short<0?'Not possible: the opening is smaller than the short amount.':`The opening float is corrected from ${cash(r.opening)} to ${cash(n(r.opening)-short)}. The day is not short and the gain does not change.`}</small></button>
     </div></div><div class="bzd-quick"><button type="button" class="ghost" data-p="back">Back</button></div>`;}
   else if(mode==='loss'){body+=`<label class="bzc-f"><span>Why was it lost?</span><input id="bzpdWhy" maxlength="120" placeholder="e.g. bank charges, failed transfer, wrong change" value="${esc(r.missingReason||'')}"></label></div><div class="bzd-quick"><button type="button" class="ghost" data-p="back">Back</button><button type="button" class="bzt-save" data-p="lossSave">Save as loss</button></div>`;}
   else{
    body+=`<p class="bzk-intro">${r.missingStatus==='loss'?`Saved as a loss: ${esc(r.missingReason||'no reason')}. You can change it.`:r.missingStatus==='missing'?'Saved as missing. You can change it.':r.missingStatus==='miscalc'?'Saved as miscalculated (taken off the gain). You can change it.':'Please count the POS money again. If it is still short, choose what happened. Until then it stays "to check" and the app reminds you every morning.'}</p>
     <div class="bzpd-choices">
      ${opts.again?`<button type="button" data-p="again"><b>Count again</b><small>Go back and change the closing amount</small></button>`:''}
      <button type="button" data-p="found"><b>I found it</b><small>Add the money you found back to this day</small></button>
      <button type="button" data-p="loss"><b>Loss, I know why</b><small>e.g. bank charges, a failed transfer</small></button>
      <button type="button" data-p="missing"><b>Missing, I don't know why</b><small>Saved as missing money</small></button>
      <button type="button" data-p="mis"><b>Miscalculated</b><small>A counting or typing mistake</small></button>
      ${r.missingStatus==='check'||!r.missingStatus?`<button type="button" data-p="later"><b>Check later</b><small>The app reminds you every morning</small></button>`:''}
     </div></div>`;
   }
   el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="POS money short">${head}${body}</div>`;
   setTimeout(()=>el.querySelector('input')?.focus({preventScroll:true}),200);
  }
  el.addEventListener('click',e=>{
   const b=e.target.closest('[data-p]');
   if(e.target===el||b?.dataset.p==='close'){shut();opts.onDone?.('later');return;}
   if(!b)return;const p=b.dataset.p;
   if(p==='again'){shut();opts.onDone?.('again');return;}
   if(p==='later'){shut();window.toast?.('Saved as "to check". The app will remind you in the morning.');opts.onDone?.('later');return;}
   if(p==='found'||p==='loss'||p==='mis'){mode=p;draw();return;}
   if(p==='misGain'){settle(r.id,'miscalc');window.toast?.("Saved as miscalculated. It comes off today's gain.");shut();opts.onDone?.('miscalc');return;}
   if(p==='misClean'){if(!settle(r.id,'clean')){window.toast?.('This could not be cleaned. Choose "Take it off today\'s gain".');return;}window.toast?.('Record cleaned. The opening float was corrected.');shut();opts.onDone?.('clean');return;}
   if(p==='back'){mode='';draw();return;}
   if(p==='missing'){settle(r.id,'missing');window.toast?.('Saved as missing money');shut();opts.onDone?.('missing');return;}
   if(p==='lossSave'){const why=String($('bzpdWhy')?.value||'').trim();if(why.length<2){window.toast?.('Type the reason, e.g. bank charges.');return;}settle(r.id,'loss',why);window.toast?.('Saved as a loss');shut();opts.onDone?.('loss');return;}
   if(p==='foundSave'){const f=n($('bzpdFound')?.value);if(f<=0){window.toast?.('Type the amount you found.');return;}settle(r.id,'found',f);mode='';
    const res=short0(r);if(res!==null&&res<-0.5){window.toast?.(`Added. Still ${cash(-res)} short.`);draw();}else{window.toast?.('Found. The POS is settled.');shut();opts.onDone?.('found');}return;}
  });
  document.body.appendChild(el);draw();
 }

 // After a POS record is saved from the record form (not Close the day, which asks itself), ask about a short day.
 function wrap(){
  const f=window.savePOSRecord;if(typeof f!=='function'||f.__bzpd)return;
  const w=function(){const out=f.apply(this,arguments);
   if(!window.__bzPosAsking)setTimeout(()=>{const r=(DB().posRecords||[]).filter(x=>closed(x)&&x.missingStatus==='check').sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0];
    if(r&&Date.now()-new Date(r.updatedAt||0).getTime()<5000)openShort(r.id);},400);
   return out;};
  Object.assign(w,f);w.__bzpd=true;window.savePOSRecord=w;
 }
 wrap();document.addEventListener('DOMContentLoaded',()=>{wrap();setTimeout(wrap,1500);setTimeout(wrap,4000);});
 ['burhan-owner-ready','burhan-staff-access-ready'].forEach(ev=>window.addEventListener(ev,()=>setTimeout(wrap,300)));

 document.addEventListener('click',e=>{const b=e.target.closest('[data-posshort]');if(b){e.preventDefault();openShort(b.dataset.posshort);}});
 window.BURHAN_POSDAY={breakdown,breakdownHTML,toCheck,totals,settle,openShort,label};
})();
