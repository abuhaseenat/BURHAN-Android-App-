/* BURHAN Stage 3c: Credit Given, rebuilt.
 * New screens for the four tabs (Overview, Customers, Payments, Reports).
 * Numbers come straight from db.debts. Recording a repayment still uses the
 * app's own handler: the button carries data-bc-pay and the inputs keep the
 * ids bc-amt-<id> and bc-method-<id>, so the old pay() does all the saving,
 * product-money movement and WhatsApp notice exactly as before. Sharing a
 * statement uses data-bc-share the same way.
 */
(function(){
 'use strict';
 if(window.BURHAN_CREDIT_V3)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round((x+Number.EPSILON)*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const day=s=>{const d=new Date(String(s||'').slice(0,10)+'T12:00:00');return isNaN(d)?null:d;};
 const nice=s=>{const d=day(s);if(!d)return esc(s||'');const k=ymd(d),t=ymd(new Date()),y=ymd(new Date(Date.now()-864e5));return k===t?'Today':k===y?'Yesterday':`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;};
 const between=(a,b)=>Math.round((b-a)/864e5);
 const initial=s=>esc((String(s||'?').trim().charAt(0)||'?').toUpperCase());
 // a cancelled sale is not a credit account any more
 const debts=()=>{const off=new Set((DB().sales||[]).filter(x=>x.cancelled).map(x=>String(x.id)));return (Array.isArray(DB().debts)?DB().debts:[]).filter(d=>!off.has(String(d.saleId)));};
 const bal=d=>Math.max(0,n(d.balance));
 const payments=()=>debts().flatMap(d=>(Array.isArray(d.payments)?d.payments:[]).map(p=>({...p,customer:d.customer||'Customer',saleId:d.saleId||d.id||'',atSale:!!p.date&&p.date===d.date})));
 // money paid while buying is not a later payment: the payment lists leave it out (it stays on the customer's card)
 const repayments=()=>payments().filter(p=>!p.atSale);
 let show='open',q='',openId=null,openCount=0,drawing=false;
 const payCount=id=>{const d=debts().find(x=>String(x.id)===String(id));return Array.isArray(d?.payments)?d.payments.length:0;};

 function due(d){
  if(bal(d)<=0)return {t:'Paid in full',k:'done'};
  const dd=day(d.dueDate);if(!dd)return {t:'No due date',k:''};
  const today=day(ymd(new Date())),x=between(today,dd);
  if(x<0)return {t:`Overdue ${-x} day${x===-1?'':'s'}`,k:'late'};
  if(x===0)return {t:'Due today',k:'soon'};
  return {t:`Due in ${x} day${x===1?'':'s'}`,k:x<=3?'soon':''};
 }
 const late=d=>due(d).k==='late';
 function totals(){const ds=debts();const total=ds.reduce((s,d)=>s+n(d.total),0),paid=ds.reduce((s,d)=>s+n(d.paid),0),owed=ds.reduce((s,d)=>s+bal(d),0);return {ds,total,paid,owed,open:ds.filter(d=>bal(d)>0),pct:total>0?Math.round(paid/total*100):0};}

 function row(d){
  const t=n(d.total),pd=n(d.paid),pct=t>0?Math.round(pd/t*100):0,u=due(d);
  return `<button type="button" class="bzl-person bzc-row" data-cid="${esc(d.id)}">
   <span class="bzl-av ${u.k==='late'?'late':''}">${initial(d.customer)}</span>
   <span class="bzl-pmain"><b>${esc(d.customer||'Customer')}</b>
    <small><span class="bzc-due ${u.k}">${u.t}</span>${d.phone?' · '+esc(d.phone):''}</small>
    <span class="bzl-bar"><i style="width:${pct}%"></i></span><small class="bzl-paid">${pct}% paid · ${cash(pd)} of ${cash(t)}</small>
   </span>
   <span class="bzl-pamt">${bal(d)>0?`<b>${cash(bal(d))}</b><small>still owing</small>`:'<b class="done">Settled</b>'}</span>
  </button>`;
 }
 // WhatsApp reminder: what is still owed and how many days it has been
 function remind(id){
  const d=debts().find(x=>String(x.id)===String(id));if(!d||bal(d)<=0)return;
  const from=day(d.date),days=from?Math.max(0,between(from,day(ymd(new Date())))):null;
  const ago=days===null?'':days===0?' (today)':` (${days} day${days===1?'':'s'} ago)`;
  let phone=String(d.phone||'').replace(/\D/g,'');if(phone.startsWith('0'))phone='234'+phone.slice(1);
  const text=`Assalamu alaikum ${d.customer||''}. This is a reminder from BURHAN Business Store. You still owe ${cash(bal(d))} for the credit of ${nice(d.date)}${ago}. Kindly pay when you can. Thank you.`;
  window.burhanOpenWhatsApp?.(phone,window.burhanWithHub?window.burhanWithHub(text):text);
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-remind]');if(!b)return;e.preventDefault();e.stopPropagation();remind(b.dataset.remind);},true);
 function card(d){
  const t=n(d.total),pd=n(d.paid),b=bal(d),pct=t>0?Math.round(pd/t*100):0,u=due(d),open=openId===String(d.id);
  const id=esc(d.id),pays=(Array.isArray(d.payments)?d.payments:[]).slice().reverse();
  return `<article class="bz3-card bzc-card ${u.k==='late'?'is-late':''} ${b<=0?'is-done':''}" data-card="${id}">
   <div class="bzc-ctop"><span class="bzl-av ${u.k==='late'?'late':''}">${initial(d.customer)}</span>
    <span class="bzc-cname"><b>${esc(d.customer||'Customer')}</b><small>${d.phone?esc(d.phone)+' · ':''}Sale ${esc(d.saleId||d.id||'')} · ${nice(d.date)}</small></span>
    <span class="bzc-due ${u.k} pill">${u.t}</span></div>
   <div class="bzc-nums"><span><small>Credit</small><b>${cash(t)}</b></span><span><small>Paid</small><b class="${pd>0?'gain':''}">${cash(pd)}</b></span><span><small>Still owing</small><b class="${b>0?'owe':''}">${cash(b)}</b></span></div>
   <span class="bzl-bar"><i style="width:${pct}%"></i></span>
   ${b>0?(open?`<div class="bzc-pay">
     <label><small>Amount received</small><input id="bc-amt-${id}" inputmode="decimal" type="number" min="1" max="${b}" placeholder="0"></label>
     <button type="button" class="bzc-full" data-fill="${id}" data-amt="${b}">Full ${cash(b)}</button>
     <div class="bzc-methods" role="group" aria-label="How they paid">${['Cash','Transfer / OPay','POS'].map((m,i)=>`<button type="button" class="bzc-m ${i===0?'on':''}" data-m="${esc(m)}" data-for="${id}">${esc(m==='Transfer / OPay'?'Transfer':m)}</button>`).join('')}</div>
     <input type="hidden" id="bc-method-${id}" value="Cash">
     <div class="bzc-btns"><button type="button" class="bzc-share" data-remind="${id}">${ic('whatsapp')}Remind</button><button type="button" class="bzc-cancel" data-toggle="${id}">Cancel</button><button type="button" class="bzc-save" data-bc-pay="${id}">${ic('check')}Save payment</button></div>
    </div>`:`<div class="bzc-btns"><button type="button" class="bzc-share" data-bc-share="${id}">${ic('whatsapp')}Statement</button><button type="button" class="bzc-share" data-remind="${id}">${ic('whatsapp')}Remind</button><button type="button" class="bzc-save" data-toggle="${id}">${ic('plus')}Record payment</button></div>`)
   :`<div class="bzc-btns"><button type="button" class="bzc-share" data-bc-share="${id}">${ic('whatsapp')}Statement</button></div>`}
   ${pays.length?`<details class="bzc-hist"><summary>${pays.length} payment${pays.length===1?'':'s'}</summary>${pays.map(p=>`<div class="bzc-hrow"><span>${nice(p.date)} · ${esc(p.method||'—')}</span><b class="gain">+${cash(p.amount)}</b>${window.BURHAN_PAYFIX?.canEdit?.()?`<button type="button" class="bzc-pfix" data-pfix="${id}" data-pid="${esc(p.id)}">Fix</button>`:''}</div>`).join('')}</details>`:''}
  </article>`;
 }

 function overview(){
  const T=totals(),lateList=T.open.filter(late),lateSum=lateList.reduce((s,d)=>s+bal(d),0);
  const owing=T.open.slice().sort((a,b)=>(late(b)-late(a))||(bal(b)-bal(a)));
  const recent=repayments().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,4);
  return `<section class="bz3-hero bzl-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">CUSTOMERS OWE YOU</span><span class="bzl-count">${T.open.length} ${T.open.length===1?'customer':'customers'}</span></div>
    <strong class="bz3-big">${cash(T.owed)}</strong>
    ${T.total>0?`<div class="bzl-hbar"><i style="width:${T.pct}%"></i></div><small class="bz3-sub">${T.pct}% of all credit has been paid</small>`:`<small class="bz3-sub">No credit sales yet</small>`}
    <div class="bz3-split"><span><small>Credit given</small><b>${cash(T.total)}</b></span><span><small>Collected</small><b class="${T.paid>0?'gain':''}">${cash(T.paid)}</b></span><span><small>Overdue</small><b class="${lateSum>0?'loss':''}">${cash(lateSum)}</b></span></div>
   </section>
   ${lateList.length?`<button type="button" class="bzc-alert" data-show="late">${ic('alert')}<span><b>${lateList.length} ${lateList.length===1?'customer is':'customers are'} late</b><small>${cash(lateSum)} past the due date. Tap to see them.</small></span>${ic('chev')}</button>`:''}
   <div class="bzl-actions two">
    <button type="button" class="bzl-act main" data-newcredit="1">${ic('plus')}<span>New credit sale</span></button>
    <button type="button" class="bzl-act" data-tab="payments">${ic('history')}<span>Payment history</span></button>
   </div>
   <section class="bz3-card"><div class="bz3-head"><h3>Who owes you</h3>${owing.length>5?`<button type="button" class="bz3-link" data-tab="credits">See all ${ic('chev')}</button>`:''}</div>
    ${owing.length?`<div class="bzl-list">${owing.slice(0,5).map(row).join('')}</div>`:`<p class="bz3-empty">No customer owes you right now.</p>`}
   </section>
   <section class="bz3-card"><div class="bz3-head"><h3>Recent payments</h3><button type="button" class="bz3-link" data-tab="payments">All ${ic('chev')}</button></div>
    ${recent.length?`<div class="bz3-list">${recent.map(payRow).join('')}</div>`:`<p class="bz3-empty">No payments yet.</p>`}
   </section>
   <p class="bzc-note">${ic('alert')}New credit starts from a sale: in Sell, take less than the total and the rest is saved here. This keeps stock and sales correct.</p>`;
 }
 function payRow(p){return `<div class="bz3-row"><span class="bzl-hic in">${ic('check')}</span><span><b>${esc(p.customer)}</b><small>${nice(p.date)} · ${esc(p.method||'—')}</small></span><b class="bz3-amt gain">+${cash(p.amount)}</b></div>`;}

 function customers(){
  const all=debts(),s=q.toLowerCase();
  const pick=d=>show==='all'||(show==='open'&&bal(d)>0)||(show==='late'&&late(d))||(show==='done'&&bal(d)<=0);
  const list=all.filter(d=>pick(d)&&(!s||`${d.customer||''} ${d.phone||''} ${d.saleId||''}`.toLowerCase().includes(s)))
   .sort((a,b)=>(late(b)-late(a))||(bal(b)-bal(a))||String(b.date||'').localeCompare(String(a.date||'')));
  const cnt={open:all.filter(d=>bal(d)>0).length,late:all.filter(late).length,done:all.filter(d=>bal(d)<=0).length,all:all.length};
  const owedHere=list.reduce((x,d)=>x+bal(d),0);
  return `<div class="bzl-top"><div><h3>Customers</h3><small>${list.length} shown${owedHere>0?' · '+cash(owedHere)+' owing':''}</small></div></div>
   <label class="bzl-search">${ic('search')}<input id="bzcSearch" placeholder="Search name, phone or sale" value="${esc(q)}" autocomplete="off"></label>
   <div class="bzc-chips">${[['open','Owing'],['late','Late'],['done','Settled'],['all','All']].map(([k,l])=>`<button type="button" class="bzc-chip ${show===k?'on':''}" data-show="${k}">${l}<em>${cnt[k]}</em></button>`).join('')}</div>
   ${list.length?list.map(card).join(''):`<p class="bz3-empty bzl-emptycard">${all.length?'No customer matches.':'No credit sales yet.'}</p>`}`;
 }
 function paymentsTab(){
  const rows=repayments().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  if(!rows.length)return `<div class="bzl-top"><div><h3>Payments</h3></div></div><p class="bz3-empty bzl-emptycard">No repayments recorded yet.</p>`;
  const g={};rows.forEach(r=>{const k=String(r.date||'').slice(0,7);(g[k]=g[k]||[]).push(r);});
  return `<div class="bzl-top"><div><h3>Payments</h3><small>${rows.length} payments · ${cash(rows.reduce((s,r)=>s+n(r.amount),0))} in total</small></div></div>`+
   Object.entries(g).map(([k,rs])=>{const [y,mo]=k.split('-');return `<section class="bz3-card bzl-month"><div class="bz3-head"><h3>${MON[+mo-1]||''} ${y||''}</h3><small class="gain">+${cash(rs.reduce((s,r)=>s+n(r.amount),0))}</small></div><div class="bz3-list">${rs.map(payRow).join('')}</div></section>`;}).join('');
 }
 function reports(){
  const T=totals(),ps=payments(),month=ymd(new Date()).slice(0,7);
  const thisMonth=ps.filter(p=>String(p.date||'').slice(0,7)===month).reduce((s,p)=>s+n(p.amount),0);
  const methods={};ps.forEach(p=>{const m=p.method||'Other';methods[m]=(methods[m]||0)+n(p.amount);});
  const today=day(ymd(new Date()));
  const age=[['Under 1 month',0,30],['1 to 2 months',31,60],['Over 2 months',61,1e9]].map(([l,a,b])=>{const ds=T.open.filter(d=>{const x=day(d.date);const g=x?between(x,today):0;return g>=a&&g<=b;});return {l,c:ds.length,v:ds.reduce((s,d)=>s+bal(d),0)};});
  const maxAge=Math.max(1,...age.map(a=>a.v));
  const top=T.open.slice().sort((a,b)=>bal(b)-bal(a)).slice(0,3);
  return `<section class="bz3-card bzc-rate"><div class="bzc-ring" style="--p:${T.pct}"><span class="bzc-rin"><b>${T.pct}%</b><small>collected</small></span></div>
    <div class="bzc-rlines"><span><small>Credit given</small><b>${cash(T.total)}</b></span><span><small>Collected</small><b class="${T.paid>0?'gain':''}">${cash(T.paid)}</b></span><span><small>Still owing</small><b>${cash(T.owed)}</b></span><span><small>Paid this month</small><b class="${thisMonth>0?'gain':''}">${cash(thisMonth)}</b></span></div></section>
   <section class="bz3-card"><div class="bz3-head stack"><h3>How old the debts are</h3><small>Older debts are harder to collect</small></div>
    ${age.map((a,i)=>`<div class="bzl-src bzc-age a${i}"><span>${a.l}<small>${a.c} ${a.c===1?'customer':'customers'}</small></span><span class="bzl-sbar"><i style="width:${Math.round(a.v/maxAge*100)}%"></i></span><b>${cash(a.v)}</b></div>`).join('')}</section>
   ${top.length?`<section class="bz3-card"><div class="bz3-head"><h3>Biggest balances</h3></div><div class="bzl-list">${top.map(row).join('')}</div></section>`:''}
   <section class="bz3-card"><div class="bz3-head"><h3>Accounts</h3></div><div class="bzc-grid"><span><small>Owing</small><b>${T.open.length}</b></span><span><small>Settled</small><b>${T.ds.length-T.open.length}</b></span><span><small>Late</small><b class="${T.open.filter(late).length?'loss':''}">${T.open.filter(late).length}</b></span><span><small>Average credit</small><b>${cash(T.ds.length?T.total/T.ds.length:0)}</b></span></div>
    ${Object.keys(methods).length?`<div class="bzc-methodsum">${Object.entries(methods).sort((a,b)=>b[1]-a[1]).map(([m,v])=>`<span><small>${esc(m)}</small><b>${cash(v)}</b></span>`).join('')}</div>`:''}</section>`;
 }

 function active(){return document.querySelector('#creditOverview [data-lux-tab].active')?.dataset.luxTab||'overview';}
 function draw(){
  const body=$('creditOverviewBody');if(!body)return;
  const t=active(),y=window.scrollY;
  if(openId&&payCount(openId)>openCount)openId=null; // payment saved: close the form
  drawing=true;
  try{
   const html=t==='credits'?customers():t==='payments'?paymentsTab():t==='reports'?reports():overview();
   body.innerHTML=`<div class="bzl bzc bz3">${html}</div>`;
   const s=$('bzcSearch');if(s)s.addEventListener('input',()=>{q=s.value;const pos=s.selectionStart;draw();const x=$('bzcSearch');x?.focus();try{x?.setSelectionRange(pos,pos);}catch(e){}});
  }catch(e){console.warn('BURHAN credit draw failed',e);}
  finally{drawing=false;}
  const labels={overview:'Overview',credits:'Customers',payments:'Payments',reports:'Reports'};
  document.querySelectorAll('#creditOverview [data-lux-tab]').forEach(b=>{const l=labels[b.dataset.luxTab];if(l&&b.textContent!==l)b.textContent=l;});
  if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y);
 }
 const setTab=k=>{window.BURHAN_CREDIT?.setTab?.(k);if(k==='overview'||k==='credits')window.scrollTo(0,0);};
 function onClick(e){
  if(!e.target.closest('#creditOverviewBody'))return;
  const r=e.target.closest('.bzc-row');if(r){openId=String(r.dataset.cid);openCount=payCount(openId);show='all';q='';setTab('credits');setTimeout(()=>document.querySelector(`#creditOverviewBody [data-card="${CSS.escape(openId)}"]`)?.scrollIntoView({block:'center'}),60);return;}
  const tg=e.target.closest('[data-toggle]');if(tg){openId=openId===String(tg.dataset.toggle)?null:String(tg.dataset.toggle);openCount=openId?payCount(openId):0;draw();if(openId)setTimeout(()=>$('bc-amt-'+openId)?.focus(),30);return;}
  const pf=e.target.closest('[data-pfix]');if(pf){window.BURHAN_PAYFIX?.open?.(pf.dataset.pfix,pf.dataset.pid);return;}
  const f=e.target.closest('[data-fill]');if(f){const i=$('bc-amt-'+f.dataset.fill);if(i)i.value=f.dataset.amt;return;}
  const m=e.target.closest('[data-m]');if(m){const sel=$('bc-method-'+m.dataset.for);if(sel)sel.value=m.dataset.m;m.parentElement.querySelectorAll('.bzc-m').forEach(x=>x.classList.toggle('on',x===m));return;}
  const sh=e.target.closest('[data-show]');if(sh){show=sh.dataset.show;if(active()!=='credits')setTab('credits');else draw();return;}
  const tb=e.target.closest('[data-tab]');if(tb){setTab(tb.dataset.tab);return;}
  if(e.target.closest('[data-newcredit]')){window.BURHAN_HOME?.openSell?window.BURHAN_HOME.openSell():(window.BURHAN_LUX?.go?.('sales'));return;}
 }
 function watch(){
  const body=$('creditOverviewBody');if(!body||body.__bzc)return;body.__bzc=true;
  new MutationObserver(()=>{if(drawing)return;if(!body.querySelector(':scope>.bzc'))draw();}).observe(body,{childList:true});
  draw();
 }
 function start(){document.addEventListener('click',onClick);watch();setTimeout(watch,800);setTimeout(watch,2500);}
 window.BURHAN_CREDIT_V3={draw,_test:{due,totals}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
