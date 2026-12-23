/* BURHAN Stage 3b: Money Lent, rebuilt.
 * The four tabs (Overview, People, Where money came from, History) are new
 * screens. Every number comes from ML._test (the app's own lending maths) and
 * every button calls the app's own ML functions (openLoan, openRepayment,
 * openFundsHeld, borrowerDetail, openBorrower, editSource, addSource), so all
 * lending rules, cash-source checks and Funds Held handling stay as before.
 */
(function(){
 'use strict';
 if(window.BURHAN_LENDING_V3)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round((x+Number.EPSILON)*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const T=()=>window.ML?._test||{};
 const M=()=>{try{T().init?.();}catch(e){}const m=DB().moneyLent||{};return {borrowers:m.borrowers||[],loans:m.loans||[],repayments:m.repayments||[],creditApplications:m.creditApplications||[],creditCollections:m.creditCollections||[],fundsHeld:m.fundsHeld||[],sourceAccounts:m.sourceAccounts||[]};};
 const out=l=>{try{return n(T().loanOutstanding(l));}catch(e){return 0;}};
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 // time of day: from the saved moment, only when it is on the record's day
 const tm=x=>{const c=String(x?.createdAt||x?.savedAt||'');if(!/T/.test(c))return '';const d=new Date(c);if(isNaN(d))return '';if(ymd(d)!==String(x?.date||'').slice(0,10))return '';let h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0'),ap=h<12?'AM':'PM';h=h%12||12;return `${h}:${m} ${ap}`;};
 const nice=s=>{const k=String(s||'').slice(0,10);const d=new Date(k+'T12:00:00');if(isNaN(d))return esc(s||'');const t=ymd(new Date()),y=ymd(new Date(Date.now()-864e5));return k===t?'Today':k===y?'Yesterday':`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;};
 const daysAgo=s=>{const d=new Date(String(s||'').slice(0,10)+'T12:00:00');if(isNaN(d))return null;return Math.max(0,Math.round((Date.now()-d)/864e5));};
 const initial=s=>esc((String(s||'?').trim().charAt(0)||'?').toUpperCase());
 const srcName=k=>M().sourceAccounts.find(a=>String(a.key).toLowerCase()===String(k).toLowerCase())?.name||k;
 let tab='overview',q='';

 function person(bid){
  const mm=M(),b=mm.borrowers.find(x=>x.id===bid)||{};
  const ls=mm.loans.filter(l=>l.borrowerId===bid);
  const lent=ls.reduce((s,l)=>s+n(l.amount),0),owes=ls.reduce((s,l)=>s+out(l),0);
  const held=n((b.creditLots||[]).filter(x=>x.fundsHeldId).reduce((s,x)=>s+n(x.remaining),0));
  const open=ls.filter(l=>out(l)>0).sort((a,c)=>String(a.date).localeCompare(String(c.date)));
  return {b,ls,lent,owes,held,paid:Math.max(0,lent-owes),oldest:open[0]?.date||null};
 }
 function personRow(p,showHeld){
  const pct=p.lent>0?Math.round(p.paid/p.lent*100):0;const age=p.oldest?daysAgo(p.oldest):null;
  return `<button type="button" class="bzl-person" data-bid="${esc(p.b.id)}" data-name="${esc((String(p.b.name||'')+' '+String(p.b.phone||'')).toLowerCase())}">
   <span class="bzl-av">${initial(p.b.name)}</span>
   <span class="bzl-pmain"><b>${esc(p.b.name||'Borrower')}</b>
    <small>${p.owes>0?`${age!==null?(age===0?'Lent today':`Owing for ${age} day${age===1?'':'s'}`):''}`:p.ls.length?'All paid back':'No loans yet'}${p.b.phone?' · '+esc(p.b.phone):''}</small>
    ${p.lent>0?`<span class="bzl-bar"><i style="width:${pct}%"></i></span><small class="bzl-paid">${pct}% paid back · ${cash(p.paid)} of ${cash(p.lent)}</small>`:''}
   </span>
   <span class="bzl-pamt">${p.owes>0?`<b>${cash(p.owes)}</b><small>owes you</small>`:''}${showHeld&&p.held>0?`<em>${cash(p.held)} held</em>`:''}${p.owes<=0&&!(showHeld&&p.held>0)?'<b class="done">Clear</b>':''}</span>
  </button>`;
 }
 function overview(){
  const mm=M(),t=T();
  const owed=n(t.totalOutstanding?.()),held=n(t.fundsHeldTotal?.());
  const collected=mm.repayments.reduce((s,r)=>s+n(r.applied),0)+mm.creditApplications.reduce((s,r)=>s+n(r.amount),0);
  const lent=mm.loans.reduce((s,l)=>s+n(l.amount),0);
  const people=mm.borrowers.map(b=>person(b.id));
  const owing=people.filter(p=>p.owes>0).sort((a,b)=>b.owes-a.owes);
  const holding=people.filter(p=>p.held>0).sort((a,b)=>b.held-a.held);
  const pct=lent>0?Math.round(collected/lent*100):0;
  // where the money that is still out came from
  const bySrc={};mm.loans.forEach(l=>{const o=out(l);if(o<=0)return;const f=(l.funding||[]);const tot=f.reduce((s,x)=>s+n(x.amount),0)||1;f.forEach(x=>{bySrc[x.sourceKey]=(bySrc[x.sourceKey]||0)+o*n(x.amount)/tot;});});
  const srcRows=Object.entries(bySrc).sort((a,b)=>b[1]-a[1]);
  const recent=history().slice(0,4);
  return `<section class="bz3-hero bzl-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">PEOPLE OWE YOU</span><span class="bzl-count">${owing.length} ${owing.length===1?'person':'people'}</span></div>
    <strong class="bz3-big">${cash(owed)}</strong>
    ${lent>0?`<div class="bzl-hbar"><i style="width:${pct}%"></i></div><small class="bz3-sub">${pct}% of everything you lent has come back</small>`:`<small class="bz3-sub">Nothing lent yet</small>`}
    <div class="bz3-split"><span><small>Lent in total</small><b>${cash(lent)}</b></span><span><small>Paid back</small><b class="${collected>0?'gain':''}">${cash(collected)}</b></span><span><small>Holding for others</small><b>${cash(held)}</b></span></div>
   </section>
   <div class="bzl-actions">
    <button type="button" class="bzl-act main" data-ml="loan">${ic('plus')}<span>Lend money</span></button>
    <button type="button" class="bzl-act" data-ml="repay">${ic('check')}<span>Money paid back</span></button>
    <button type="button" class="bzl-act" data-ml="held">${ic('lending')}<span>Keep money for someone</span></button>
   </div>
   <section class="bz3-card"><div class="bz3-head"><h3>Who owes you</h3>${owing.length>4?`<button type="button" class="bz3-link" data-ml-tab="borrowers">See all ${ic('chev')}</button>`:''}</div>
    ${owing.length?`<div class="bzl-list">${owing.slice(0,4).map(p=>personRow(p,false)).join('')}</div>`:`<p class="bz3-empty">Nobody owes you money right now.</p>`}
   </section>
   ${holding.length?`<section class="bz3-card"><div class="bz3-head"><h3>Money you are keeping</h3><small>Not yours. Give it back when asked.</small></div><div class="bzl-list">${holding.slice(0,4).map(p=>`<button type="button" class="bzl-person" data-bid="${esc(p.b.id)}"><span class="bzl-av held">${initial(p.b.name)}</span><span class="bzl-pmain"><b>${esc(p.b.name||'Person')}</b><small>Tap to return money or see details</small></span><span class="bzl-pamt"><b class="held">${cash(p.held)}</b><small>you hold</small></span></button>`).join('')}</div></section>`:''}
   ${srcRows.length?`<section class="bz3-card"><div class="bz3-head"><h3>Where the lent money came from</h3><button type="button" class="bz3-link" data-ml-tab="sources">Details ${ic('chev')}</button></div>${srcRows.map(([k,v])=>`<div class="bzl-src"><span>${esc(srcName(k))}</span><span class="bzl-sbar"><i style="width:${owed>0?Math.round(v/owed*100):0}%"></i></span><b>${cash(v)}</b></div>`).join('')}</section>`:''}
   <section class="bz3-card"><div class="bz3-head"><h3>Recent</h3><button type="button" class="bz3-link" data-ml-tab="history">History ${ic('chev')}</button></div>${recent.length?`<div class="bz3-list">${recent.map(histRow).join('')}</div>`:`<p class="bz3-empty">No lending records yet. Tap Lend money to start.</p>`}</section>`;
 }
 function people(ids,title,filtered){
  const mm=M();
  const list=(ids||mm.borrowers.map(b=>b.id)).map(person);
  if(!ids)list.sort((a,b)=>(b.owes-a.owes)||String(a.b.name).localeCompare(String(b.b.name)));
  const owing=list.filter(p=>p.owes>0),rest=list.filter(p=>p.owes<=0);
  return `<div class="bzl-top"><div><h3>${esc(title)}</h3><small>${list.length} ${list.length===1?'person':'people'}</small></div><button type="button" class="bzl-add" data-ml="borrower">${ic('plus')}<span>Add person</span></button></div>
   ${filtered?`<button type="button" class="bzl-filter" data-ml-tab="borrowers">${ic('close')}Show everyone</button>`:''}
   <label class="bzl-search">${ic('search')}<input id="bzlSearch" placeholder="Search name or phone" value="${esc(q)}" autocomplete="off"></label>
   ${list.length?`${owing.length?`<div class="bzl-group">Owing you</div><div class="bzl-list card">${owing.map(p=>personRow(p,true)).join('')}</div>`:''}${rest.length?`<div class="bzl-group">${owing.length?'Others':'People'}</div><div class="bzl-list card">${rest.map(p=>personRow(p,true)).join('')}</div>`:''}`:`<p class="bz3-empty bzl-emptycard">${filtered?'No one has money held from this source.':'No people yet. Tap Add person, or just tap Lend money: you can add the person there.'}</p>`}`;
 }
 function sources(){
  const mm=M(),t=T();
  return `<div class="bzl-top"><div><h3>Where money comes from</h3><small>Lending takes money from these. POS, Charging and Product money update by themselves.</small></div></div>
   <div class="bzl-srcs">${mm.sourceAccounts.map(a=>{const bal=n(t.sourceBalance?.(a.key)),av=n(t.sourceAvailable?.(a.key)),res=n(t.sourceReserved?.(a.key));const live=['pos','charging','products'].includes(a.key);
    return `<div class="bzl-scard"><div class="bzl-shead"><b>${esc(a.name)}</b>${live?'<span class="bzl-live">Live</span>':`<button type="button" class="bz3-link" data-src="${esc(a.key)}">${ic('edit')}Set start amount</button>`}</div><strong>${cash(bal)}</strong><div class="bzl-sline"><span>Free to use</span><b>${cash(av)}</b></div>${res>0?`<div class="bzl-sline"><span>Kept for others</span><b>${cash(res)}</b></div>`:''}</div>`;}).join('')}</div>
   <button type="button" class="bzl-wide" data-ml="source">${ic('plus')}Add another source</button>`;
 }
 function history(){
  const mm=M(),name=id=>mm.borrowers.find(b=>b.id===id)?.name||'Person';
  return [
   ...mm.loans.map(x=>({x,type:'loan',d:x.date,k:'loan',t:'Lent to '+name(x.borrowerId),a:-n(x.amount),s:(x.funding||[]).map(f=>srcName(f.sourceKey)).join(', '),note:x.note})),
   ...mm.repayments.map(x=>({x,type:'repay',d:x.date,k:'in',t:name(x.borrowerId)+' paid back',a:n(x.received),s:'',note:x.note})),
   ...mm.creditCollections.map(x=>({x,type:'collect',d:x.date,k:'in',t:'Credit collected · '+name(x.borrowerId),a:n(x.amount),s:'',note:x.note})),
   ...mm.creditApplications.map(x=>({x,type:'apply',d:x.date,k:'in',t:'Credit used for loan · '+name(x.borrowerId),a:n(x.amount),s:'',note:x.note})),
   ...mm.fundsHeld.map(x=>({x,type:'held',d:x.date,k:'held',t:'Keeping money for '+name(x.borrowerId),a:n(x.amount),s:'',note:x.note}))
  ].sort((a,b)=>String(b.d).slice(0,10).localeCompare(String(a.d).slice(0,10))||String(b.x?.createdAt||'').localeCompare(String(a.x?.createdAt||'')));
 }
 let HIST=[];
 function histRow(r){HIST.push(r);return `<div class="bz3-row bzl-hrow" role="button" tabindex="0" data-hi="${HIST.length-1}"><span class="bzl-hic ${r.k}">${ic(r.k==='loan'?'back':r.k==='held'?'lending':'check')}</span><span><b>${esc(r.t)}</b><small>${nice(r.d)}${tm(r.x)?' · '+tm(r.x):''}${r.s?' · from '+esc(r.s):''}${r.note?' · '+esc(r.note):''}</small></span><b class="bz3-amt ${r.k==='loan'?'loss':r.k==='held'?'':'gain'}">${r.k==='loan'?'−':'+'}${cash(Math.abs(r.a))}</b></div>`;}
 // one history record, in full
 function detail(r){
  const x=r.x||{},mm=M(),b=mm.borrowers.find(p=>p.id===x.borrowerId);
  const title={loan:'Money lent',repay:'Money paid back',collect:'Credit collected',apply:'Credit used for a loan',held:'Money kept for someone'}[r.type]||'Record';
  const line=(k,v)=>v===''||v==null?'':`<div class="bzk-row"><div><small>${k}</small></div><strong>${v}</strong></div>`;
  const split=(arr,label)=>arr&&arr.length?`<h4 class="bzq-h4">${label}</h4>${arr.map(f=>line(esc(srcName(f.sourceKey)),cash(f.amount))).join('')}`:'';
  let extra='';
  if(r.type==='loan'){const loan=mm.loans.find(l=>l.id===x.id)||x;const left=out(loan);const paid=mm.repayments.filter(p=>p.loanId===x.id);
   extra=line('Still owed',`<span class="${left>0?'owe':'gain'}">${cash(left)}</span>`)+line('Paid back so far',cash(n(x.amount)-left))+split(x.funding,'Paid out from')+(paid.length?`<h4 class="bzq-h4">Repayments</h4>${paid.map(p=>line(nice(p.date),cash(p.received))).join('')}`:'');}
  if(r.type==='repay'){const loan=mm.loans.find(l=>l.id===x.loanId);extra=(loan?line('For the loan of',`${cash(loan.amount)} · ${nice(loan.date)}`)+line('Still owed on it',cash(out(loan))):'')+(n(x.received)!==n(x.applied)&&x.applied!=null?line('Used on the loan',cash(x.applied)):'')+split(x.allocations,'Went back to');}
  if(r.type==='held')extra=line('Still with you',cash(x.remaining??x.amount))+(x.sourceKey?line('Kept in',esc(srcName(x.sourceKey))):'');
  const by=x.performedBy||x.createdBy||'';
  $('bzlRec')?.remove();
  const el=document.createElement('div');el.id='bzlRec';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="bzd-grab"></div><div class="bzd-head"><div><small>${nice(r.d)}</small><b>${esc(title)}</b></div><button type="button" class="bzd-x" aria-label="Close">✕</button></div><div class="bzk-body">
   <div class="bzl-rec-amt ${r.k==='loan'?'loss':r.k==='held'?'':'gain'}">${r.k==='loan'?'−':'+'}${cash(Math.abs(r.a))}</div>
   ${b?`<button type="button" class="bzk-row bzl-rec-person" data-bid="${esc(b.id)}"><div><small>Person</small><b>${esc(b.name)}</b></div><strong>Open ›</strong></button>`:''}
   ${line('Date',nice(r.d)+(tm(x)?' · '+tm(x):''))}${extra}${x.note?`<h4 class="bzq-h4">Note</h4><p class="bzk-intro">${esc(x.note)}</p>`:''}${by?line('Recorded by',esc(by)):''}
   ${window.BURHAN_LENDFIX?.canEdit?.(r.type)?`<div class="bzl-fixbar"><button type="button" class="bzl-fix" data-fix="1">Fix this record</button><button type="button" class="bzl-del" data-del="1">Delete</button></div>`:''}
  </div></div>`;
  el.addEventListener('click',e=>{
   if(e.target===el||e.target.closest('.bzd-x'))return el.remove();
   if(e.target.closest('[data-fix]'))return window.BURHAN_LENDFIX?.fix(r.type,x.id);
   if(e.target.closest('[data-del]'))return window.BURHAN_LENDFIX?.del(r.type,x.id);
   const pb=e.target.closest('.bzl-rec-person');if(pb){el.remove();window.ML?.borrowerDetail?.(pb.dataset.bid);}
  });
  document.body.appendChild(el);
 }
 function historyTab(){
  const rows=history();
  if(!rows.length)return `<div class="bzl-top"><div><h3>History</h3></div></div><p class="bz3-empty bzl-emptycard">No lending records yet.</p>`;
  const groups={};rows.forEach(r=>{const k=String(r.d||'').slice(0,7);(groups[k]=groups[k]||[]).push(r);});
  return `<div class="bzl-top"><div><h3>History</h3><small>${rows.length} records</small></div></div>`+Object.entries(groups).map(([k,rs])=>{const [y,mo]=k.split('-');const lent=rs.filter(r=>r.k==='loan').reduce((s,r)=>s-r.a,0),back=rs.filter(r=>r.k==='in').reduce((s,r)=>s+r.a,0);
   return `<section class="bz3-card bzl-month"><div class="bz3-head"><h3>${MON[+mo-1]||''} ${y||''}</h3><small>Lent ${cash(lent)} · Back ${cash(back)}</small></div><div class="bz3-list">${rs.map(histRow).join('')}</div></section>`;}).join('');
 }

 // ---- mount over the app's own panel ------------------------------------
 let drawing=false;
 function draw(){HIST=[];
  const panel=$('mlPanel'),root=$('moneyLentRoot');if(!panel||!root)return;
  const active=root.querySelector('[data-mltab].active')?.dataset.mltab||'overview';tab=active;
  // remember a source filter the app may have applied (Funds held · source)
  let ids=null,title='People',filtered=false;
  if(active==='borrowers'&&!panel.querySelector('.bzl')){
   const h=panel.querySelector('.ml-section-head h3')?.textContent||'';
   if(/funds held/i.test(h)){filtered=true;title=h.replace(/^People with funds held · /,'Money kept from ');ids=[...panel.querySelectorAll('[onclick^="ML.borrowerDetail"]')].map(b=>(b.getAttribute('onclick').match(/'([^']+)'/)||[])[1]).filter(Boolean);}
  }
  drawing=true;
  try{
   const html=active==='overview'?overview():active==='borrowers'?people(ids,title,filtered):active==='sources'?sources():historyTab();
   panel.innerHTML=`<div class="bzl bz3">${html}</div>`;
   const s=$('bzlSearch');if(s){s.addEventListener('input',filter);if(q)filter();}
  }catch(e){console.warn('BURHAN lending draw failed',e);}
  finally{drawing=false;}
  const labels={overview:'Overview',borrowers:'People',sources:'Sources',history:'History'};
  root.querySelectorAll('[data-mltab]').forEach(b=>{const l=labels[b.dataset.mltab];if(l&&b.textContent!==l)b.textContent=l;});
 }
 function filter(){q=$('bzlSearch')?.value||'';const s=q.toLowerCase();document.querySelectorAll('#mlPanel .bzl-person').forEach(x=>{x.style.display=!s||String(x.dataset.name||'').includes(s)?'':'none';});}
 function onClick(e){
  if(!e.target.closest('#moneyLent'))return;
  const h=e.target.closest('.bzl-hrow');if(h){const r=HIST[+h.dataset.hi];if(r)detail(r);return;}
  const p=e.target.closest('.bzl-person');if(p){window.ML?.borrowerDetail?.(p.dataset.bid);return;}
  const t=e.target.closest('[data-ml-tab]');if(t){const b=document.querySelector(`#moneyLentRoot [data-mltab="${t.dataset.mlTab}"]`);if(b)window.ML?.tab?.(t.dataset.mlTab,b);return;}
  const s=e.target.closest('[data-src]');if(s){window.ML?.editSource?.(s.dataset.src);return;}
  const a=e.target.closest('[data-ml]');if(!a)return;
  const f={loan:()=>window.ML?.openLoan?.(),repay:()=>window.ML?.openRepayment?.(),held:()=>window.ML?.openFundsHeld?.(),borrower:()=>window.ML?.openBorrower?.(),source:()=>window.ML?.addSource?.()}[a.dataset.ml];
  if(f)f();
 }
 function watch(){
  const root=$('moneyLentRoot');if(!root||root.__bzl)return;root.__bzl=true;
  new MutationObserver(()=>{if(drawing)return;const p=$('mlPanel');if(p&&!p.querySelector(':scope>.bzl'))draw();}).observe(root,{childList:true,subtree:true});
  draw();
 }
 function start(){document.addEventListener('click',onClick);watch();setTimeout(watch,800);setTimeout(watch,2500);}
 window.BURHAN_LENDING_V3={draw,_test:{overview,history}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
