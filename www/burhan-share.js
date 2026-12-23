/* BURHAN partner share from charging (owner asked, 20 Dec 2026).
 * The owner's brother put money into the business. Every week (Saturday to Friday) he gets a
 * percentage of ALL charging income, paid on Friday. His money stays with the owner until he
 * collects it; then the share stops.
 *  - Setup: name, percentage, the money he gave, start day. db.partnerShare (phone + backups).
 *  - Suggested amount: percentage of the week's charging income, rounded DOWN to whole thousands
 *    (4,600 -> 4,000; under 1,000 -> whole hundreds). The owner can type any amount.
 *  - Paying saves a normal Charging expense (category "Partner share"), so the charging balance,
 *    reports and the cloud stay right. The week it was for is kept in db.partnerShare.paid.
 *  - No "not paid" tab: a week that is not paid is simply not paid (owner's wish).
 *  - Pause: stops the share and the Friday reminder (e.g. after a loss). Resume any time.
 *  - "He collected his money": the money he gave is moved out of the chosen money (not a cost),
 *    and the share ends. History stays.
 *  - Charging page card: this week, paid this month, last months. Statement can go to WhatsApp.
 */
(function(){
 'use strict';
 if(window.BURHAN_SHARE)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round(x*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const plain=v=>'₦'+Math.round(n(v)).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const toast=m=>typeof window.toast==='function'?window.toast(m):console.info(m);
 const owner=()=>(window.BURHAN_ACCESS||{}).role!=='staff';
 const uid=()=>typeof window.uid==='function'?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const saveDb=()=>{try{return typeof window.save==='function'?window.save()!==false:false;}catch(e){console.warn(e);return false;}};
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const dayOf=v=>{const s=String(v||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;const d=new Date(s);return isNaN(d)?s.slice(0,10):ymd(d);};
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const dd=k=>new Date(k+'T12:00:00');
 const short=k=>{const d=dd(k);return `${d.getDate()} ${MON[d.getMonth()]}`;};
 const PAY_WITH=['Cash','Opay 1','Opay 2','Moniepoint 1','Moniepoint 2'];
 const CAT='Partner share';

 // ---- data ------------------------------------------------------------------------------
 function cfg(){const s=DB().partnerShare;return s&&typeof s==='object'&&s.name?s:null;}
 const active=s=>!!s&&!s.collected;
 const live=s=>active(s)&&!s.paused;
 // the week runs Saturday to Friday; its key is the Friday
 function friday(k){const d=dd(k);d.setDate(d.getDate()+((5-d.getDay()+7)%7));return ymd(d);}
 function saturday(fri){const d=dd(fri);d.setDate(d.getDate()-6);return ymd(d);}
 const weekLabel=fri=>`${short(saturday(fri))} – ${short(fri)}`;
 function pctOn(s,k){let p=n(s.pct);(s.pctLog||[]).forEach(x=>{if(x.from<=k)p=n(x.pct);});return p;}
 function income(from,to){return (DB().chargingRecords||[]).filter(r=>{const k=dayOf(r.date);return k>=from&&k<=to;}).reduce((a,r)=>a+n(r.income),0);}
 function round(v){v=Math.max(0,n(v));return v>=1000?Math.floor(v/1000)*1000:Math.floor(v/100)*100;}
 function week(fri){const s=cfg();const from=s?[saturday(fri),s.start||saturday(fri)].sort()[1]:saturday(fri);const inc=income(from,fri),p=s?pctOn(s,fri):0;return {fri,from,inc,pct:p,exact:inc*p/100,suggest:round(inc*p/100)};}
 // payments: only those whose Charging expense still exists
 function payments(){
  const s=cfg();if(!s)return [];const ex=new Map((DB().expenses||[]).map(e=>[String(e.id),e]));
  return (s.paid||[]).filter(p=>ex.has(String(p.expenseId))).map(p=>({...p,amount:n(ex.get(String(p.expenseId)).amount),date:dayOf(ex.get(String(p.expenseId)).date)}))
   .sort((a,b)=>b.date.localeCompare(a.date));
 }
 const paidFor=fri=>payments().filter(p=>p.week===fri).reduce((a,p)=>a+p.amount,0);
 function byMonth(){const m={};payments().forEach(p=>{const k=p.date.slice(0,7);m[k]=(m[k]||0)+p.amount;});return m;}
 const monthName=k=>{const [y,mm]=k.split('-');return `${MONTHS[Number(mm)-1]} ${y}`;};
 const totalPaid=()=>payments().reduce((a,p)=>a+p.amount,0);

 // ---- Charging page card ----------------------------------------------------------------------
 function cardHTML(){
  if(!owner())return '';
  const s=cfg();
  if(!s)return `<section class="bz3-card bzsh-card"><button type="button" class="bzsh-setup" data-bzsh="setup"><span class="bzsh-ico">${ic('user')}</span><span><b>Partner share</b><small>Give someone a weekly part of charging money</small></span>${ic('chev')}</button></section>`;
  const T=ymd(new Date()),fri=friday(T),w=week(fri),paid=paidFor(fri),M=T.slice(0,7),bm=byMonth();
  const months=Object.keys(bm).sort().reverse().slice(0,4);
  const chip=s.collected?['muted','Ended']:s.paused?['wait','Paused']:['gain',`${n(s.pct)}% weekly`];
  return `<section class="bz3-card bzsh-card">
   <div class="bz3-head"><h3>${esc(s.name)}'s share</h3><span class="bz3-chip ${chip[0]}">${chip[1]}</span></div>
   ${live(s)?`<div class="bzsh-week"><div><small>This week · ${weekLabel(fri)}</small><b>${paid>0?cash(paid)+' paid':cash(w.suggest)}</b><small>${paid>0?'Paid for this week':`${n(w.pct)}% of ${cash(w.inc)} charging${dd(T).getDay()===5?' · payday today':''}`}</small></div>
    ${paid>0?`<span class="bzsh-ok">${ic('check')}</span>`:`<button type="button" class="bzx-main bzsh-pay" data-bzsh="pay" data-week="${fri}">${ic('check')}Pay</button>`}</div>`:
    s.paused?`<p class="bzsh-note">${ic('alert')}<span>Paused since ${short(s.paused)}. No share and no Friday reminder until you resume.</span></p>`:
    `<p class="bzsh-note">${ic('check')}<span>${esc(s.name)} collected ${cash(s.collected.amount)} on ${short(s.collected.date)}. The share ended.</span></p>`}
   <div class="bz3-pair three bzsh-mini"><div class="bz3-mini"><small>This month</small><b>${cash(bm[M]||0)}</b></div><div class="bz3-mini"><small>Paid so far</small><b>${cash(totalPaid())}</b></div><div class="bz3-mini"><small>His money</small><b>${s.collected?'Collected':cash(s.invested)}</b></div></div>
   ${months.length?`<div class="bz3-list">${months.map(k=>`<div class="bz3-row"><span><b>${monthName(k)}</b><small>${payments().filter(p=>p.date.startsWith(k)).length} payment${payments().filter(p=>p.date.startsWith(k)).length===1?'':'s'}</small></span><b class="bz3-amt">${cash(bm[k])}</b></div>`).join('')}</div>`:''}
   <button type="button" class="bz3-link bzsh-all" data-bzsh="open">Statement and settings ${ic('chev')}</button>
  </section>`;
 }

 // ---- sheets ------------------------------------------------------------------------------------
 function sheet(id,small,big,body,foot){
  let el=$(id);if(el)el.remove();
  el=document.createElement('div');el.id=id;el.className='bzk-back bzmk bzsh';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true"><div class="bzd-grab"></div><div class="bzd-head"><div><small>${esc(small)}</small><b>${esc(big)}</b></div><button type="button" class="bzd-x" data-bzsh="close" aria-label="Close">✕</button></div><div class="bzk-body">${body}</div>${foot?`<div class="bzmk-foot">${foot}</div>`:''}</div>`;
  document.body.appendChild(el);return el;
 }
 function close(id){const el=typeof id==='string'?$(id):id;if(!el||el.classList.contains('closing'))return;el.classList.add('closing');setTimeout(()=>el.remove(),180);}
 const withChips=cur=>`<div class="bzmk-h"><span>Paid with</span></div><div class="bzmk-chips" id="bzshWith">${PAY_WITH.map(w=>`<button type="button" class="${w===cur?'on':''}" data-bzsh="with" data-v="${w}">${w}</button>`).join('')}</div>`;
 const readWith=()=>$('bzshWith')?.querySelector('.on')?.dataset.v||'Cash';
 const lastWith=()=>{const v=localStorage.getItem('burhan_share_with');return PAY_WITH.includes(v)?v:'Cash';};

 function openSetup(){
  const s=cfg()||{};
  sheet('bzshSetup','Charging','Partner share',`
   <label class="bzsu-f">His name<input id="bzshName" maxlength="40" autocomplete="off" placeholder="e.g. Brother Musa" value="${esc(s.name||'')}"></label>
   <label class="bzsu-f">Weekly share (% of all charging money)<input id="bzshPct" inputmode="decimal" autocomplete="off" placeholder="15" value="${s.pct??''}"></label>
   <label class="bzsu-f">Money he gave you (₦) <small>optional</small><input id="bzshInv" inputmode="decimal" autocomplete="off" placeholder="0" value="${s.invested||''}"></label>
   <p class="bzmk-note">${ic('charging')}<span>The week runs Saturday to Friday. Every Friday at 6 PM your phone reminds you to pay. The amount is rounded down to whole thousands, and you can change it.</span></p>`,
   `<button type="button" class="bzmk-main" data-bzsh="saveSetup">${ic('check')}${s.name?'Save':'Start the share'}</button>`);
  setTimeout(()=>$('bzshName')?.focus(),250);
 }
 function saveSetup(){
  const name=String($('bzshName')?.value||'').trim(),pct=n($('bzshPct')?.value),inv=n($('bzshInv')?.value);
  if(!name)return toast('Type his name.');if(!(pct>0&&pct<=100))return toast('Type the percentage, for example 15.');
  const d=DB(),T=ymd(new Date()),old=cfg();
  if(old){if(n(old.pct)!==pct){old.pctLog=old.pctLog||[];old.pctLog.push({from:saturday(friday(T)),pct});}old.name=name;old.pct=pct;old.invested=inv;}
  else d.partnerShare={id:uid(),name,pct,invested:inv,start:saturday(friday(T)),createdAt:new Date().toISOString(),paused:null,pauses:[],collected:null,paid:[],pctLog:[]};
  if(!saveDb())return toast('Not saved. Please try again.');
  close('bzshSetup');toast(old?'Saved.':`${name}'s share has started.`);redraw();
 }

 let payWeek='';
 function openPay(fri){
  const s=cfg();if(!live(s))return;payWeek=fri||friday(ymd(new Date()));const w=week(payWeek);
  sheet('bzshPay',`${s.name}'s share`,`Week ${weekLabel(payWeek)}`,`
   <div class="bzmk-hero"><small>${n(w.pct)}% of ${cash(w.inc)} charging money${w.exact!==w.suggest?` = ${plain(w.exact)}`:''}</small><b class="bzmk-big">${cash(w.suggest)}</b><small>Suggested, rounded down</small></div>
   <label class="bzsu-f">Amount you are paying (₦)<input class="bzmk-price" id="bzshAmt" inputmode="decimal" autocomplete="off" value="${w.suggest||''}" placeholder="0"></label>
   ${withChips(lastWith())}
   <p class="bzmk-note">${ic('expenses')}<span>Saved as a charging expense today, so your charging money stays right.</span></p>`,
   `<button type="button" class="bzmk-main" data-bzsh="doPay">${ic('check')}Paid</button>`);
 }
 function addExpense(name,amount,note){
  const form=$('expenseForm');if(!form){toast('Expenses are still loading. Try again.');return null;}
  const set=(k,v)=>{const el=$(k);if(el)el.value=v;};const before=(DB().expenses||[]).map(e=>String(e.id));
  set('expenseEditId','');set('expenseDate',ymd(new Date()));set('expenseName',name);
  const sel=$('expenseCategory');if(sel){if(![...sel.options].some(o=>o.value===CAT))sel.add(new Option(CAT,CAT));sel.value=CAT;}
  const r=document.querySelector('#expenseForm input[name="expenseSource"][value="Charging"]');if(r)r.checked=true;
  set('expenseAmount',String(n(amount)));set('expenseDescription',note);
  try{form.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));}catch(e){console.warn(e);}
  return (DB().expenses||[]).find(e=>!before.includes(String(e.id)))||null;
 }
 function doPay(){
  const s=cfg();if(!live(s))return;const amt=n($('bzshAmt')?.value);if(!(amt>0))return toast('Type the amount you paid.');
  const pw=readWith();localStorage.setItem('burhan_share_with',pw);
  const e=addExpense(`${s.name}'s share · ${weekLabel(payWeek)}`,amt,`Weekly partner share · paid with ${pw}`);
  if(!e)return; // the expense form says why (e.g. not enough charging money)
  (s.paid=s.paid||[]).push({id:uid(),week:payWeek,expenseId:e.id,with:pw,at:new Date().toISOString()});
  saveDb();close('bzshPay');toast(`${cash(amt)} paid to ${s.name}.`);redraw();
 }

 function openStatement(){
  const s=cfg();if(!s)return openSetup();
  const bm=byMonth(),months=Object.keys(bm).sort().reverse(),pays=payments();
  sheet('bzshSt','Partner share',`${s.name}'s statement`,`
   <div class="bzmk-stats"><div><small>Paid so far</small><b>${cash(totalPaid())}</b></div><div><small>Share</small><b>${n(s.pct)}%</b></div><div><small>His money</small><b>${s.collected?'Collected':cash(s.invested)}</b></div></div>
   <div class="bzmk-h"><span>Each month</span></div>
   ${months.length?`<div class="bz3-list">${months.map(k=>`<div class="bz3-row"><span><b>${monthName(k)}</b></span><b class="bz3-amt">${cash(bm[k])}</b></div>`).join('')}</div>`:`<p class="bzmk-note">${ic('alert')}<span>No payments yet.</span></p>`}
   ${pays.length?`<div class="bzmk-h"><span>Payments</span></div><div class="bz3-list">${pays.map(p=>`<div class="bz3-row"><span><b>Week ${weekLabel(p.week)}</b><small>Paid ${short(p.date)}${p.with?' · '+esc(p.with):''}</small></span><b class="bz3-amt">${cash(p.amount)}</b><span class="bzsh-fix"><button type="button" data-bzsh="payEdit" data-ex="${esc(p.expenseId)}">Fix</button><button type="button" class="del" data-bzsh="payDel" data-ex="${esc(p.expenseId)}">Delete</button></span></div>`).join('')}<p class="bzmk-note">${ic('alert')}<span>Each payment is a charging expense. Fix changes it there; Delete removes it (the expense asks for a reason).</span></p></div>`:''}
   ${s.collected?`<p class="bzmk-note">${ic('check')}<span>${esc(s.name)} collected ${cash(s.collected.amount)} on ${short(s.collected.date)}${s.collected.from?' from '+esc(s.collected.fromName||s.collected.from):''}. The share ended.</span></p>`:''}
   <div class="bzmk-h"><span>Settings</span></div>
   <div class="bzsh-acts">
    <button type="button" class="bzmk-ghost" data-bzsh="share">${ic('share')}Send statement on WhatsApp</button>
    ${active(s)?`<button type="button" class="bzmk-ghost" data-bzsh="setup">${ic('edit')}Change name or percentage</button>
    <button type="button" class="bzmk-ghost" data-bzsh="${s.paused?'resume':'pause'}">${ic(s.paused?'check':'alert')}${s.paused?'Resume the share':'Pause the share (e.g. after a loss)'}</button>
    <button type="button" class="bzmk-ghost" data-bzsh="collect">${ic('user')}He collected his money</button>`:''}
   </div>`);
 }
 async function pause(on){
  const s=cfg();if(!active(s))return;const T=ymd(new Date());
  if(on){const ok=await window.burhanConfirm?.({title:'Pause the share?',message:`No share and no Friday reminder for ${s.name} until you resume.`,confirmText:'Pause'});if(!ok)return;s.paused=T;(s.pauses=s.pauses||[]).push({from:T,to:null});}
  else{s.paused=null;const p=(s.pauses||[]).find(x=>!x.to);if(p)p.to=T;}
  saveDb();toast(on?'Share paused.':'Share resumed.');redraw();if($('bzshSt'))openStatement();
 }
 const SRC={charging:'Charging money',products:'Product money',pos:'POS',outside:'Not from the business'};
 let colSrc='charging';
 function openCollect(){
  const s=cfg();if(!active(s))return;colSrc='charging';
  sheet('bzshCol',`${s.name}'s money`,'He collected his money',`
   <label class="bzsu-f">Amount you gave back (₦)<input class="bzmk-price" id="bzshColAmt" inputmode="decimal" autocomplete="off" value="${s.invested||''}" placeholder="0"></label>
   <div class="bzmk-h"><span>Paid from</span></div><div class="bzmk-chips" id="bzshSrc">${Object.keys(SRC).map(k=>`<button type="button" class="${k===colSrc?'on':''}" data-bzsh="src" data-v="${k}">${SRC[k]}</button>`).join('')}</div>
   <p class="bzmk-note">${ic('alert')}<span>Giving back his own money is not a cost, so profit does not change. The weekly share stops after this.</span></p>`,
   `<button type="button" class="bzmk-main" data-bzsh="doCollect">${ic('check')}Save and end the share</button>`);
 }
 async function doCollect(){
  const s=cfg();if(!active(s))return;const amt=n($('bzshColAmt')?.value);if(!(amt>0))return toast('Type the amount you gave back.');
  const src=$('bzshSrc')?.querySelector('.on')?.dataset.v||'charging';
  const ok=await window.burhanConfirm?.({title:'End the share?',message:`${s.name} collected ${cash(amt)}. The weekly share stops. You can still see the history.`,confirmText:'End the share'});if(!ok)return;
  if(src!=='outside'){const B=window.BURHAN_BANK;if(!B?.move)return toast('Money moves are still loading. Try again.');
   const r=await B.move(src,'personal',amt,`${s.name} collected his money`);if(!r)return;}
  s.collected={date:ymd(new Date()),amount:amt,from:src,fromName:SRC[src]};s.paused=null;
  saveDb();close('bzshCol');close('bzshSt');toast(`Saved. ${s.name}'s share has ended.`);redraw();
 }
 async function shareText(){
  const s=cfg();if(!s)return;const bm=byMonth(),months=Object.keys(bm).sort().reverse().slice(0,6);
  const lines=[`*${s.name}'s share — BURHAN charging*`,`Share: ${n(s.pct)}% of charging money every week`,`Paid so far: ${plain(totalPaid())}`,''];
  months.forEach(k=>lines.push(`${monthName(k)}: ${plain(bm[k])}`));
  const last=payments().slice(0,5);if(last.length){lines.push('','Last payments:');last.forEach(p=>lines.push(`• Week ${weekLabel(p.week)}: ${plain(p.amount)}`));}
  if(s.collected)lines.push('',`Money collected: ${plain(s.collected.amount)} on ${short(s.collected.date)}`);
  const text=lines.join('\n');
  try{if(typeof window.BURHAN_ANDROID_WA_OPEN==='function')return await window.BURHAN_ANDROID_WA_OPEN('',text);}catch(e){}
  try{if(navigator.share)return await navigator.share({text});}catch(e){return;}
  window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank');
 }
 function redraw(){try{window.BURHAN_RECORDS_V3?.draw?.();}catch(e){}try{window.BURHAN_NOTIFY?.refresh?.(false);}catch(e){}}

 // ---- clicks --------------------------------------------------------------------------------------
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-bzsh]');if(!b)return;const a=b.dataset.bzsh,sh=b.closest('.bzk-back');
  if(a==='close')return close(sh);
  if(a==='with'||a==='src'){b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));return;}
  e.preventDefault();
  if(a==='payEdit'){close(sh);return window.editExpense?.(b.dataset.ex);}
  if(a==='payDel'){close(sh);return window.deleteExpense?.(b.dataset.ex);}
  ({setup:openSetup,saveSetup,pay:()=>openPay(b.dataset.week),doPay,open:openStatement,pause:()=>pause(true),resume:()=>pause(false),collect:openCollect,doCollect,share:shareText})[a]?.();
 });
 document.addEventListener('click',e=>{const sh=e.target.classList?.contains('bzsh')?e.target:null;if(sh)close(sh);});

 // for the Friday reminder (burhan-notify.js)
 function reminder(now=new Date()){
  const s=cfg();if(!live(s)||!owner())return null;
  const fri=friday(ymd(now));if(paidFor(fri)>0)return {next:true,name:s.name};
  const w=week(fri);return {fri,amount:w.suggest,name:s.name};
 }
 window.BURHAN_SHARE={cfg,cardHTML,openSetup,openPay,openStatement,reminder,_test:{week,round,friday,saturday,payments,byMonth}};
 window.BURHAN_SHARE_BACK=()=>{for(const id of ['bzshCol','bzshPay','bzshSetup','bzshSt']){const el=$(id);if(el&&!el.classList.contains('closing')){close(el);return true;}}return false;};
})();
