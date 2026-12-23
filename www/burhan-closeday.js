/* BURHAN: Close the day.
 * A short guided sheet at the end of the day:
 *   1. POS closing total (cash + account can be typed separately and added up)
 *   2. Charging income for today
 *   3. The day's result, with a WhatsApp summary
 * Saving goes through the app's own POS and Charging forms and save functions
 * (savePOSRecord, saveChargingRecord), so every rule and history entry stays the same.
 */
(function(){
 'use strict';
 if(window.BURHAN_CLOSEDAY)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??'').replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>{const x=Math.round(n(v));return (x<0?'−':'')+'₦'+Math.abs(x).toLocaleString('en-NG');};
 const fmt=v=>window.BURHAN_NUMBERS?window.BURHAN_NUMBERS.fmt(String(v)):String(v);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const dayOf=v=>String(v||'').slice(0,10);
 const acc=()=>window.BURHAN_ACCESS||{};
 const staff=()=>acc().role==='staff';
 const P=()=>acc().permissions||{};
 const canPos=()=>!staff()||P()['pos.write']===true;
 const canCh=()=>!staff()||P()['charging.write']===true;
 const posGain=r=>{if(!r||r.closing===null||r.closing===undefined||r.closing==='')return null;return typeof window.posResult==='function'?n(window.posResult(r)):n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn);};

 let st=null;
 function todayRecs(day){
  const d=DB();
  return {pos:(d.posRecords||[]).find(r=>dayOf(r.date)===day)||null,ch:(d.chargingRecords||[]).find(r=>dayOf(r.date)===day)||null};
 }
 function open(day){
  day=day||ymd(new Date());
  const r=todayRecs(day);
  st={day,step:0,steps:[],split:false,opening:r.pos?n(r.pos.opening):'',closing:r.pos&&r.pos.closing!==null&&r.pos.closing!==undefined&&r.pos.closing!==''?n(r.pos.closing):'',cashPart:'',acctPart:'',added:r.pos?n(r.pos.added):0,withdrawn:r.pos?n(r.pos.withdrawn):0,income:r.ch?n(r.ch.income):'',saved:{}};
  if(canPos())st.steps.push('pos');if(canCh())st.steps.push('ch');st.steps.push('done');
  $('bzClose')?.remove();
  const el=document.createElement('div');el.id='bzClose';el.className='bzk-back';
  el.innerHTML='<div class="bzd-sheet bzk-sheet bzc-sheet" role="dialog" aria-modal="true" aria-label="Close the day"></div>';
  el.addEventListener('click',onClick);el.addEventListener('input',onInput);
  document.body.appendChild(el);draw();
 }
 function close(){const el=$('bzClose');if(!el)return;el.classList.add('closing');setTimeout(()=>el.remove(),180);st=null;window.BURHAN_HOME?.refresh?.();}
 function dots(){return `<div class="bzc-dots">${st.steps.map((s,i)=>`<i class="${i<st.step?'done':i===st.step?'on':''}"></i>`).join('')}</div>`;}
 function head(title,sub){
  const d=new Date(st.day+'T12:00:00');
  return `<div class="bzd-grab"></div><div class="bzd-head"><div><small>Close the day · ${d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}</small><b>${title}</b></div><button type="button" class="bzd-x" data-c="close" aria-label="Close">✕</button></div>${dots()}${sub?`<p class="bzk-intro">${sub}</p>`:''}`;
 }
 function draw(){
  const sh=$('bzClose')?.querySelector('.bzc-sheet');if(!sh||!st)return;const k=st.steps[st.step];
  let h='';
  if(k==='pos'){
   const r=todayRecs(st.day).pos;
   const needOpen=!r;
   h=head('POS closing','Count what is in the POS account and the cash from POS work, then enter the total.')+`<div class="bzk-body">
    ${needOpen?`<label class="bzc-f"><span>Morning opening float (₦)</span><input id="bzcOpen" inputmode="numeric" value="${st.opening===''?'':fmt(st.opening)}" placeholder="What you started with this morning"></label>`:`<div class="bzc-info"><span>Opened this morning with</span><b>${cash(st.opening)}</b></div>`}
    <div class="bzc-tabs"><button type="button" data-c="whole" class="${st.split?'':'on'}">One total</button><button type="button" data-c="split" class="${st.split?'on':''}">Cash + account</button></div>
    ${st.split?`<div class="bzc-two"><label class="bzc-f"><span>Cash (₦)</span><input id="bzcCash" inputmode="numeric" value="${st.cashPart===''?'':fmt(st.cashPart)}" placeholder="0"></label><label class="bzc-f"><span>In the account (₦)</span><input id="bzcAcct" inputmode="numeric" value="${st.acctPart===''?'':fmt(st.acctPart)}" placeholder="0"></label></div><div class="bzc-info"><span>Closing total</span><b id="bzcSum">${cash(n(st.cashPart)+n(st.acctPart))}</b></div>`
    :`<label class="bzc-f big"><span>Closing total (₦)</span><input id="bzcClose" inputmode="numeric" value="${st.closing===''?'':fmt(st.closing)}" placeholder="0"></label>`}
    ${st.added||st.withdrawn?`<p class="bzc-hint">Float today: added ₦${fmt(st.added||0)} · taken out ₦${fmt(st.withdrawn||0)}. Change float with Add float / Withdraw float on the POS page.</p>`:''}
    <div id="bzcPosRes" class="bzc-res"></div></div>
    <div class="bzd-quick"><button type="button" class="ghost" data-c="skip">Skip</button><button type="button" class="bzt-save" data-c="savepos">Save and continue</button></div>`;
  }else if(k==='ch'){
   h=head('Charging income','How much did charging bring in today?')+`<div class="bzk-body"><label class="bzc-f big"><span>Today's charging income (₦)</span><input id="bzcInc" inputmode="numeric" value="${st.income===''?'':fmt(st.income)}" placeholder="0"></label>
    ${todayRecs(st.day).ch?'<small class="bzk-note">Already recorded today. Saving will update it.</small>':''}</div>
    <div class="bzd-quick"><button type="button" class="ghost" data-c="skip">Skip</button><button type="button" class="bzt-save" data-c="savech">Save and continue</button></div>`;
  }else{
   const s=summary();
   h=head(st.saved.pos||st.saved.ch?'Day closed':'Today so far','')+`<div class="bzk-body"><div class="bzc-tick"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
    <div class="bzc-total"><small>${staff()?'Today':"Today's gain"}</small><strong class="${s.net<0?'loss':'gain'}">${staff()?'Records saved':cash(s.net)}</strong></div>
    <div class="bzc-lines">${s.lines.map(([l,v,t])=>`<div><span>${l}</span><b class="${t||''}">${v}</b></div>`).join('')}</div></div>
    <div class="bzd-quick"><button type="button" class="bzk-wa" data-c="wa">${ic('whatsapp')}Send summary</button><button type="button" class="bzt-save" data-c="close">Done</button></div>`;
  }
  sh.innerHTML=h;
  if(k==='pos')posRes();
  setTimeout(()=>sh.querySelector('.bzk-body input')?.focus({preventScroll:true}),260);
 }
 function closingNow(){return st.split?n(st.cashPart)+n(st.acctPart):(st.closing===''?null:n(st.closing));}
 function posRes(){
  const el=$('bzcPosRes');if(!el)return;const c=closingNow();if(c===null||st.opening===''){el.innerHTML='';return;}
  // expected = opening + float added − taken out − POS expenses today ± money moves (shared rule in index.html)
  const prev=todayRecs(st.day).pos,tmp={date:st.day,opening:n(st.opening),added:n(st.added),withdrawn:n(st.withdrawn),closing:c,closedAt:prev&&prev.closing!==null&&prev.closing!==undefined&&prev.closing!==''?prev.closedAt:''};
  const PD=window.BURHAN_POSDAY,exp=typeof window.posExpected==='function'?window.posExpected(tmp):n(st.opening)+n(st.added)-n(st.withdrawn),g=Math.round((c-exp)*100)/100;
  const moved=(window.posMovedShorts?.(tmp).into||[]),gain=Math.round((g-moved.reduce((a,x)=>a+x.amount,0))*100)/100;
  el.className='bzc-res '+(g<-0.5||gain<0?'loss':'gain');
  el.innerHTML=(PD?PD.breakdownHTML(tmp):'')+`<div class="bzc-resline"><span>${g<-0.5?'Short by':'POS gain today'}</span><b>${g<-0.5?'−'+cash(-g):(gain<0?'−'+cash(-gain):cash(gain))}</b></div>`+(g>=-0.5?moved.map(x=>`<div class="bzc-resline"><small>Includes −${cash(x.amount)} miscalculated on ${x.date}</small></div>`).join(''):'');
  const sum=$('bzcSum');if(sum)sum.textContent=cash(c);
 }
 function onInput(e){
  if(!st)return;const t=e.target,v=t.value;
  if(t.id==='bzcOpen')st.opening=v===''?'':n(v);
  if(t.id==='bzcClose')st.closing=v===''?'':n(v);
  if(t.id==='bzcCash')st.cashPart=v===''?'':n(v);
  if(t.id==='bzcAcct')st.acctPart=v===''?'':n(v);
  if(t.id==='bzcAdd')st.added=n(v);
  if(t.id==='bzcOut')st.withdrawn=n(v);
  if(t.id==='bzcInc')st.income=v===''?'':n(v);
  posRes();
 }
 function set(id,v){const el=$(id);if(el){el.value=v;}}
 function savePos(){
  const c=closingNow();
  if(st.opening===''){window.toast?.('Enter the morning opening float.');return false;}
  if(c===null){window.toast?.('Enter the closing total.');return false;}
  if(typeof window.savePOSRecord!=='function'||!$('posRecordDate')){window.toast?.('POS records are not ready.');return false;}
  const r=todayRecs(st.day).pos;
  set('posRecordEditId',r?r.id:'');set('posRecordDate',st.day);set('posOpening',String(n(st.opening)));set('posClosing',String(c));set('posAdded',String(n(st.added)));set('posWithdrawn',String(n(st.withdrawn)));set('posNotes',r?.notes||'');
  const before=JSON.stringify(todayRecs(st.day).pos||null);
  window.savePOSRecord({preventDefault(){}});
  const after=todayRecs(st.day).pos;
  if(!after||JSON.stringify(after)===before&&posGain(after)===null)return false;
  st.saved.pos=true;return true;
 }
 function saveCh(){
  if(st.income===''){window.toast?.('Enter the charging income, or tap Skip.');return false;}
  if(typeof window.saveChargingRecord!=='function'||!$('chargingDate')){window.toast?.('Charging records are not ready.');return false;}
  const r=todayRecs(st.day).ch;
  set('chargingEditId',r?r.id:'');set('chargingDate',st.day);set('chargingIncome',String(n(st.income)));set('chargingNotes',r?.notes||'');
  window.saveChargingRecord({preventDefault(){}});
  if(!todayRecs(st.day).ch)return false;
  st.saved.ch=true;return true;
 }
 function summary(){
  const d=DB(),day=st.day,r=todayRecs(day);
  const sales=(d.sales||[]).filter(s=>!s.cancelled&&dayOf(s.date)===day);
  const prof=sales.reduce((a,s)=>a+n(s.total)-(s.items||[]).reduce((b,x)=>b+n(x.qty)*n(x.unitCost),0),0);
  const paid=sales.reduce((a,s)=>a+n(s.paid),0);
  const exp=(d.expenses||[]).filter(e=>dayOf(e.date)===day).reduce((a,e)=>a+n(e.amount),0);
  const pg=posGain(r.pos)||0,ch=r.ch?n(r.ch.income):0,net=prof+pg+ch-exp;
  const lines=[];
  if(!staff())lines.push(['Product profit',cash(prof),prof<0?'loss':prof>0?'gain':'']);
  lines.push([`Sales (${sales.length})`,cash(paid),'']);
  lines.push(['POS',r.pos?(posGain(r.pos)===null?'Not closed':cash(pg)+(r.pos.missingStatus?' · '+(window.BURHAN_POSDAY?.label(r.pos.missingStatus)||'').toLowerCase():'')):'Not recorded',r.pos&&posGain(r.pos)!==null?(pg<0?'loss':pg>0?'gain':''):'wait']);
  lines.push(['Charging',r.ch?cash(ch):'Not recorded',r.ch?(ch>0?'gain':''):'wait']);
  if(!staff())lines.push(['Expenses',exp?'−'+cash(exp).replace('−',''):'₦0',exp?'loss':'']);
  return {net,lines,prof,paid,pg,ch,exp,sales:sales.length,r};
 }
 function waText(){
  const s=summary(),d=new Date(st.day+'T12:00:00');
  const who=acc().displayName||acc().email||'';
  const rows=s.lines.map(([l,v])=>`• ${l}: ${v}`).join('\n');
  return `*BURHAN · Day closed*\n${d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}\n\n${rows}${staff()?'':`\n\n*Today's gain: ${cash(s.net)}*`}${who?`\n\nClosed by ${who}`:''}`;
 }
 function next(){st.step=Math.min(st.step+1,st.steps.length-1);draw();}
 function onClick(e){
  if(!st)return;if(e.target.id==='bzClose')return close();
  const c=e.target.closest('[data-c]')?.dataset.c;if(!c)return;
  if(c==='close')return close();
  if(c==='whole'||c==='split'){if(c==='split'&&!st.split&&st.closing!==''){st.cashPart=st.closing;st.acctPart='';}if(c==='whole'&&st.split){const t=n(st.cashPart)+n(st.acctPart);st.closing=t||'';}st.split=c==='split';return draw();}
  if(c==='skip')return next();
  if(c==='back'){st.step=Math.max(0,st.step-1);return draw();}
  if(c==='savepos'){
   window.__bzPosAsking=true;let ok=false;try{ok=savePos();}finally{window.__bzPosAsking=false;}
   if(!ok)return;try{navigator.vibrate?.(15);}catch(err){}
   const r=todayRecs(st.day).pos;
   // money short: ask what happened before moving on (Count again keeps this step open)
   if(r&&r.missingStatus==='check'&&window.BURHAN_POSDAY){window.BURHAN_POSDAY.openShort(r.id,{again:true,onDone:ch=>{if(ch!=='again')next();else{setTimeout(()=>$('bzcClose')?.select?.(),250);}}});return;}
   next();return;}
  if(c==='savech'){if(saveCh()){try{navigator.vibrate?.(15);}catch(err){}next();}return;}
  if(c==='wa'){window.burhanOpenWhatsApp('',waText());}
 }
 // is today's closing still open? (used by Home and the bell)
 function pending(){
  const day=ymd(new Date()),r=todayRecs(day);
  const posOpen=canPos()&&(!r.pos||posGain(r.pos)===null),chOpen=canCh()&&!r.ch;
  return {posOpen,chOpen,any:posOpen||chOpen};
 }
 window.BURHAN_CLOSEDAY={open,close,pending,_test:{summary:()=>summary(),waText:()=>waText(),state:()=>st}};
 window.BURHAN_CLOSEDAY_BACK=()=>{if($('bzClose')){close();return true;}return false;};
})();
