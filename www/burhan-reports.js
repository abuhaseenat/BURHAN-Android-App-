/* BURHAN Stage 3e: Reports, rebuilt.
 * A new Reports screen. Every figure comes from the app's own accounting
 * engine, BURHAN_ACCOUNTING.period(from,to), the same one the old report
 * cards use, so profit, expense and restocking rules are unchanged.
 * The old controls (#reportPeriod, #reportDate) are kept in step, so any
 * other code that reads them still sees the chosen period.
 */
(function(){
 'use strict';
 if(window.BURHAN_REPORTS_V3)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round((x+Number.EPSILON)*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const FULL=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const D=s=>new Date(String(s).slice(0,10)+'T12:00:00');
 const tone=v=>v>0?'gain':v<0?'loss':'zero';
 const signed=v=>(v<0?'−':'')+cash(Math.abs(v));
 const ACC=()=>window.BURHAN_ACCOUNTING;
 const nice=s=>{const d=D(s);return `${d.getDate()} ${MON[d.getMonth()]}`;};
 const compact=v=>{const a=Math.abs(v),s=v<0?'−':'';return a>=1e6?s+(a/1e6).toFixed(a>=1e7?0:1).replace(/\.0$/,'')+'m':a>=1e3?s+Math.round(a/1e3)+'k':s+Math.round(a);};

 let period='monthly',ref=ymd(new Date()),drawing=false;

 function win(p,r){
  const d=D(r);let from,to;
  if(p==='daily')from=to=ymd(d);
  else if(p==='weekly'){d.setDate(d.getDate()-((d.getDay()+6)%7));from=ymd(d);d.setDate(d.getDate()+6);to=ymd(d);}
  else{from=ymd(new Date(d.getFullYear(),d.getMonth(),1));to=ymd(new Date(d.getFullYear(),d.getMonth()+1,0));}
  return {from,to};
 }
 function shift(p,r,k){const d=D(r);if(p==='daily')d.setDate(d.getDate()+k);else if(p==='weekly')d.setDate(d.getDate()+7*k);else{d.setDate(1);d.setMonth(d.getMonth()+k);}return ymd(d);}
 function title(p,w){
  const a=D(w.from),b=D(w.to),today=ymd(new Date());
  if(p==='daily'){const y=ymd(new Date(Date.now()-864e5));return w.from===today?'Today':w.from===y?'Yesterday':`${WD[a.getDay()]}, ${a.getDate()} ${MON[a.getMonth()]} ${a.getFullYear()}`;}
  if(p==='weekly'){return win('weekly',today).from===w.from?'This week':`${a.getDate()} ${MON[a.getMonth()]} – ${b.getDate()} ${MON[b.getMonth()]}`;}
  return `${FULL[a.getMonth()]} ${a.getFullYear()}`;
 }
 const short=(p,w)=>{const a=D(w.from);return p==='daily'?`${WD[a.getDay()]} ${a.getDate()}`:p==='weekly'?`${a.getDate()} ${MON[a.getMonth()]}`:MON[a.getMonth()];};
 const prevWord={daily:'the day before',weekly:'last week',monthly:'last month'};

 function sync(){const p=$('reportPeriod'),r=$('reportDate');if(p&&p.value!==period)p.value=period;if(r&&r.value!==ref)r.value=ref;}
 function line(label,v,kind,sub){
  const cls=kind==='minus'?(v?'loss':''):kind==='total'?tone(v):'';
  const txt=kind==='minus'?(v?'−':'')+cash(Math.abs(v)):kind==='total'?signed(v):cash(v);
  return `<div class="bzr-line ${kind||''}"><span>${esc(label)}${sub?`<small>${esc(sub)}</small>`:''}</span><b class="${cls}">${txt}</b></div>`;
 }

 function page(){
  const A=ACC();if(!A)return '<p class="bz3-empty">Reports are loading…</p>';
  const w=win(period,ref),f=A.period(w.from,w.to);
  const pw=win(period,shift(period,ref,-1)),pf=A.period(pw.from,pw.to);
  const diff=f.businessNet-pf.businessNet;
  const canNext=win(period,shift(period,ref,1)).from<=ymd(new Date());
  const bars=[];for(let k=5;k>=0;k--){const ww=win(period,shift(period,ref,-k));bars.push({w:ww,v:A.period(ww.from,ww.to).businessNet,on:k===0});}
  const max=Math.max(1,...bars.map(b=>Math.abs(b.v)));
  const stockValue=(DB().products||[]).reduce((a,p)=>{if(Array.isArray(p.variants)&&p.variants.length)return a+p.variants.reduce((q,v)=>q+n(v.qty),0)*n(p.cost);return a+n(p.qty)*n(p.cost);},0);
  const open=(DB().debts||[]).filter(d=>n(d.balance)>0),owed=open.reduce((a,d)=>a+n(d.balance),0);
  const cats=Object.entries(f.byCategory||{}).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);const cmax=Math.max(1,...cats.map(c=>c[1]));
  const prodOther=n(f.bySource.Product)+n(f.bySource.Other);
  const sales=f.sales||[],items=sales.reduce((a,s)=>a+(Array.isArray(s.items)?s.items.reduce((q,i)=>q+n(i.qty),0):0),0);
  const pr=(f.posRecords||[]).length,cr=(f.chargingRecords||[]).length;
  const unit=period==='daily'?'days':period==='weekly'?'weeks':'months';
  return `
   <div class="bzr-periods" role="tablist">${[['daily','Day'],['weekly','Week'],['monthly','Month']].map(([k,l])=>`<button type="button" role="tab" aria-selected="${period===k}" class="${period===k?'on':''}" data-rp="${k}">${l}</button>`).join('')}</div>
   <div class="bzr-nav"><button type="button" class="bzr-arrow" data-rstep="-1" aria-label="Earlier">${ic('back')}</button><span><b>${esc(title(period,w))}</b><small>${(()=>{const r=w.from===w.to?nice(w.from):`${nice(w.from)} – ${nice(w.to)}`;return r===title(period,w)?D(w.from).getFullYear():r;})()}</small></span><button type="button" class="bzr-arrow next" data-rstep="1" aria-label="Later" ${canNext?'':'disabled'}>${ic('chev')}</button></div>
   <section class="bz3-hero bzr-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">${f.businessNet<0?'LOSS':'PROFIT'}</span>${pf.businessNet||f.businessNet?`<span class="bzr-vs ${tone(diff)}">${diff>=0?'▲':'▼'} ${cash(Math.abs(diff))} vs ${prevWord[period]}</span>`:''}</div>
    <strong class="bz3-big ${tone(f.businessNet)}">${signed(f.businessNet)}</strong>
    <small class="bz3-sub">All three businesses together, after expenses</small>
    <div class="bz3-split"><span><small>Products</small><b class="${tone(f.salesNet)}">${signed(f.salesNet)}</b></span><span><small>POS</small><b class="${tone(f.posNet)}">${signed(f.posNet)}</b></span><span><small>Charging</small><b class="${tone(f.chargingNet)}">${signed(f.chargingNet)}</b></span></div>
   </section>
   ${!f.cogsComplete?`<div class="bzc-alert bzr-warn">${ic('alert')}<span><b>${f.missingCostItems} sold item${f.missingCostItems===1?' has':'s have'} no cost price</b><small>Profit may look higher than it really is. Add the cost price on those products.</small></span></div>`:''}
   <section class="bz3-card"><div class="bz3-head"><h3>Profit, last 6 ${unit}</h3></div>
    <div class="bzr-chart">${bars.map(b=>`<div class="bzr-col ${b.on?'on':''}"><em class="${tone(b.v)}">${b.v?compact(b.v):'0'}</em><span class="bzr-track"><i class="${tone(b.v)}" style="height:${b.v?Math.max(6,Math.round(Math.abs(b.v)/max*100)):2}%"></i></span><small>${esc(short(period,b.w))}</small></div>`).join('')}</div>
   </section>
   <section class="bz3-card bzr-biz"><div class="bzr-bhead"><span class="bzr-dot prod"></span><h3>Products</h3><b class="${tone(f.salesNet)}">${signed(f.salesNet)}</b></div>
    ${line('Sales',f.revenue,'',`${sales.length} sale${sales.length===1?'':'s'} · ${items} item${items===1?'':'s'}`)}
    ${line('Cost of the goods sold',f.cogs,'minus')}
    ${line('Gross profit',f.grossProfit,'total')}
    ${line('Product and other expenses',prodOther,'minus')}
   </section>
   <section class="bz3-card bzr-biz"><div class="bzr-bhead"><span class="bzr-dot pos"></span><h3>POS</h3><b class="${tone(f.posNet)}">${signed(f.posNet)}</b></div>
    <div class="bzr-line"><span>Gain or loss on the float<small>${pr} closed day${pr===1?'':'s'}</small></span><b class="${tone(f.posGain)}">${signed(f.posGain)}</b></div>
    ${line('POS expenses',n(f.bySource.POS),'minus')}
   </section>
   <section class="bz3-card bzr-biz"><div class="bzr-bhead"><span class="bzr-dot ch"></span><h3>Charging</h3><b class="${tone(f.chargingNet)}">${signed(f.chargingNet)}</b></div>
    <div class="bzr-line"><span>Charging income<small>${cr} record${cr===1?'':'s'}</small></span><b class="${f.chargingIncome?'gain':''}">${cash(f.chargingIncome)}</b></div>
    ${line('Charging expenses',n(f.bySource.Charging),'minus')}
   </section>
   <section class="bz3-card"><div class="bz3-head"><h3>Expenses</h3><b class="bzr-tot ${f.expenseTotal?'loss':''}">${f.expenseTotal?'−':''}${cash(f.expenseTotal)}</b></div>
    ${cats.length?cats.map(([c,v])=>`<div class="bzl-src"><span>${esc(c)}</span><span class="bzl-sbar"><i style="width:${Math.round(v/cmax*100)}%"></i></span><b>${cash(v)}</b></div>`).join(''):'<p class="bz3-empty">No running costs in this period.</p>'}
    ${f.restockTotal?`<div class="bzr-line sep"><span>Restocking<small>Counted apart, not taken from profit again</small></span><b>${cash(f.restockTotal)}</b></div>`:''}
   </section>
   <section class="bz3-card"><div class="bz3-head"><h3>Right now</h3><small>Today's balances</small></div>
    <div class="bzc-grid"><span><small>Stock value at cost</small><b>${cash(stockValue)}</b></span><span><small>Customers owe you</small><b>${cash(owed)}</b><small>${open.length} open account${open.length===1?'':'s'}</small></span></div>
   </section>
   <details class="bzr-how"><summary>How profit is worked out</summary><p>Products: sales minus the cost of the goods sold, minus Product and Other expenses. POS: the float gain or loss, minus POS expenses. Charging: income minus Charging expenses. Restocking is shown apart, because the cost of goods sold already counts the stock you sold. Stock value and customer credit are today's balances.</p></details>`;
 }

 function mount(){
  const sec=$('summary');if(!sec)return null;
  let box=$('bzRep');
  if(!box){box=document.createElement('div');box.id='bzRep';box.className='bzl bzr bzc bz3';const head=sec.querySelector(':scope>.bz3-pagehead');if(head)head.insertAdjacentElement('afterend',box);else sec.insertBefore(box,sec.firstChild);sec.classList.add('bzr-on');}
  return box;
 }
 let first=true;
 function draw(){
  const box=mount();if(!box)return;
  if(first){const p=$('reportPeriod')?.value,r=$('reportDate')?.value;if(['daily','weekly','monthly'].includes(p))period=p;if(r&&r<=ymd(new Date()))ref=r;first=false;}
  drawing=true;
  try{box.innerHTML=page();sync();}catch(e){console.warn('BURHAN reports draw failed',e);}
  finally{drawing=false;}
 }
 function onClick(e){
  if(!e.target.closest('#bzRep'))return;
  const p=e.target.closest('[data-rp]');if(p){period=p.dataset.rp;draw();return;}
  const s=e.target.closest('[data-rstep]');if(s&&!s.disabled){ref=shift(period,ref,Number(s.dataset.rstep));if(ref>ymd(new Date()))ref=ymd(new Date());draw();return;}
 }
 function hook(){
  if(typeof window.showTab==='function'&&!window.showTab.__bzr){const o=window.showTab;const w=function(id){const r=o.apply(this,arguments);if(id==='summary')setTimeout(draw,0);return r;};w.__bzr=true;Object.keys(o).forEach(k=>{try{w[k]=o[k];}catch(e){}});window.showTab=w;}
 }
 function start(){hook();document.addEventListener('click',onClick);if($('summary')&&!$('summary').classList.contains('hidden'))draw();setTimeout(hook,800);}
 window.BURHAN_REPORTS_V3={run:draw,draw,_test:{win,shift}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
