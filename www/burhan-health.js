/* BURHAN: health check.
 * Looks over the records for things that are probably mistakes and lists them
 * with a button to go and look. It only reads; it never changes a record.
 * Owner only. Shown from Settings, search, and (on Mondays, when something is
 * found) one quiet line in the bell.
 */
(function(){
 'use strict';
 if(window.BURHAN_HEALTH)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>'₦'+Math.round(n(v)).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const day=v=>String(v||'').slice(0,10);
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const nice=s=>{const d=new Date(s+'T12:00:00');return isNaN(d)?s:`${d.getDate()} ${MON[d.getMonth()]}`;};
 const list=(a,k=3)=>a.slice(0,k).join(', ')+(a.length>k?` and ${a.length-k} more`:'');

 // tap targets: open the exact product, day, sale, expense or person
 // [label, open, small line, icon]
 const P=p=>[p.name,()=>window.openItemInfo?.(p.id,'details'),`${(p.variants||[]).length?(p.variants||[]).length+' sizes/colours · ':''}${n(p.qty)} in stock · price ${cash(p.price)} · cost ${n(p.cost)>0?cash(p.cost):'not set'}`,'products'];
 const DAY=(kind,k)=>[nice(k)+' '+(k.slice(0,4)),()=>window.BURHAN_HOME?._record?.(kind,k),kind==='pos'?'POS day · tap to record or fix':'Charging day · tap to record','pos'];
 const SALE=s=>[`${s.receiptNo||s.id} · ${s.customer||'Walk-in'}`,()=>window.showReceiptModal?.(s.id),`${nice(day(s.date))} · ${cash(s.total)}${n(s.balance)>0?' · owes '+cash(s.balance):''} · ${(s.items||[]).map(x=>x.name).slice(0,2).join(', ')}`,'receipt'];
 const EXP=e=>[`${e.name||e.category}`,()=>{window.showTab?.('expenses');setTimeout(()=>window.phase51ExpenseDetails?.(e.id),150);},`${nice(day(e.date))} · ${cash(e.amount)} · ${e.category||''}`,'expenses'];
 const PERSON=(id,name,sub)=>[name,()=>{window.showTab?.('moneyLent');setTimeout(()=>window.ML?.borrowerDetail?.(id),180);},sub||'Money Lent · tap to open','lending'];
 const many=(a,f)=>a.map(f);

 // [level, title, detail, action label, action, [[label, open], …]]
 function check(){
  const d=DB(),out=[],today=ymd(new Date());
  const ps=(d.products||[]).filter(p=>p.productType!=='supplier');
  // stock
  const neg=ps.filter(p=>n(p.qty)<0||(p.variants||[]).some(v=>n(v.qty)<0));
  if(neg.length)out.push(['bad','Stock below zero',`${list(neg.map(p=>p.name))}. A sale or adjustment went past what was in stock.`,'Open stock',()=>window.BURHAN_STOCK?.open?.(),many(neg,P)]);
  const mism=ps.filter(p=>(p.variants||[]).length&&(p.variants||[]).reduce((a,v)=>a+n(v.qty),0)!==n(p.qty));
  if(mism.length)out.push(['warn','Sizes do not add up',`${list(mism.map(p=>p.name))}: the sizes/colours total is different from the product total.`,'Open stock',()=>window.BURHAN_STOCK?.open?.(),many(mism,P)]);
  const noPrice=ps.filter(p=>n(p.price)<=0);
  if(noPrice.length)out.push(['bad','Products without a price',`${list(noPrice.map(p=>p.name))} cannot be sold until a price is set.`,'Open stock',()=>window.BURHAN_STOCK?.open?.(),many(noPrice,P)]);
  const noCost=ps.filter(p=>n(p.price)>0&&n(p.cost)<=0);
  if(noCost.length)out.push(['warn','Products without a cost',`${list(noCost.map(p=>p.name))}. Profit for these looks bigger than it really is.`,'Open stock',()=>window.BURHAN_STOCK?.open?.(),many(noCost,P)]);
  const under=ps.filter(p=>n(p.cost)>0&&n(p.price)>0&&n(p.price)<n(p.cost));
  if(under.length)out.push(['warn','Price lower than cost',`${list(under.map(p=>`${p.name} (${cash(p.price)} < ${cash(p.cost)})`),2)}.`,'Open stock',()=>window.BURHAN_STOCK?.open?.(),many(under,P)]);
  const names={};ps.forEach(p=>{const k=String(p.name||'').trim().toLowerCase();if(k)names[k]=(names[k]||0)+1;});
  const dup=Object.entries(names).filter(([,c])=>c>1).map(([k])=>ps.find(p=>String(p.name).trim().toLowerCase()===k).name);
  if(dup.length)out.push(['info','Same name used twice',`${list(dup)}. Check they are really different products.`,'Open stock',()=>window.BURHAN_STOCK?.open?.(),ps.filter(p=>dup.map(x=>String(x).toLowerCase()).includes(String(p.name).trim().toLowerCase())).map(P)]);
  // POS
  const open=(d.posRecords||[]).filter(r=>day(r.date)<today&&(r.closing===null||r.closing===undefined||r.closing==='')).map(r=>day(r.date)).sort();
  if(open.length)out.push(['bad','POS days never closed',`${list(open.map(nice))}. Without a closing, that day's POS gain is missing from your reports.`,'Open POS',()=>window.showTab?.('posOverview'),many(open,k=>DAY('pos',k))]);
  const posDays=new Set((d.posRecords||[]).map(r=>day(r.date))),chDays=new Set((d.chargingRecords||[]).map(r=>day(r.date)));
  const gaps=(set)=>{if(set.size<3)return [];const miss=[];for(let i=1;i<=7;i++){const k=ymd(new Date(Date.now()-i*864e5));if(!set.has(k)&&new Date(k+'T12:00:00').getDay()!==0)miss.push(k);}return miss;};
  const pg=gaps(posDays);if(pg.length)out.push(['warn','POS not recorded on some days',`Last 7 days (Sundays skipped): ${list(pg.map(nice),4)}.`,'Open POS',()=>window.showTab?.('posOverview'),many(pg,k=>DAY('pos',k))]);
  const cg=gaps(chDays);if(cg.length)out.push(['warn','Charging not recorded on some days',`Last 7 days (Sundays skipped): ${list(cg.map(nice),4)}.`,'Open Charging',()=>window.showTab?.('chargingOverview'),many(cg,k=>DAY('charging',k))]);
  const posNeg=(d.posRecords||[]).filter(r=>r.closing!==null&&r.closing!==undefined&&r.closing!==''&&(typeof window.posResult==='function'?n(window.posResult(r)):n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn))<-5000&&day(r.date)>=ymd(new Date(Date.now()-14*864e5)));
  if(posNeg.length)out.push(['warn','Big POS losses',`${list(posNeg.map(r=>`${nice(day(r.date))} (${cash((typeof window.posResult==='function'?n(window.posResult(r)):n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn)))})`),3)}. Check for a missed withdrawal or a typing mistake.`,'Open POS',()=>window.showTab?.('posOverview'),many(posNeg,r=>DAY('pos',day(r.date)))]);
  // credit
  const over=(d.debts||[]).filter(x=>n(x.balance)>0&&x.dueDate&&day(x.dueDate)<today);
  if(over.length)out.push(['warn','Overdue credit',`${over.length} customer${over.length===1?'':'s'} owe ${cash(over.reduce((a,x)=>a+n(x.balance),0))} past the due date: ${list(over.map(x=>x.customer||'Customer'))}.`,'Open Credit',()=>window.BURHAN_CREDIT?.open?.(),many(over,x=>[x.customer||'Customer',()=>window.BURHAN_CREDIT?.open?.(),`owes ${cash(x.balance)} · was due ${nice(day(x.dueDate))}`,'credit'])]);
  const debtSales=new Set((d.debts||[]).map(x=>String(x.saleId)));
  const lost=(d.sales||[]).filter(s=>!s.cancelled&&n(s.balance)>0&&!debtSales.has(String(s.id))&&!debtSales.has(String(s.receiptNo)));
  if(lost.length)out.push(['warn','Unpaid sales not in Credit',`${list(lost.map(s=>`${s.receiptNo||s.id} (${cash(s.balance)})`),3)}. The balance may not be followed up.`,'Open Credit',()=>window.BURHAN_CREDIT?.open?.(),many(lost,SALE)]);
  // sales
  const zero=(d.sales||[]).filter(s=>!s.cancelled&&(s.items||[]).some(x=>n(x.unitCost)<=0)&&Date.parse(s.date)>Date.now()-30*864e5);
  if(zero.length)out.push(['info','Sales with missing cost',`${zero.length} sale${zero.length===1?'':'s'} this month have an item with no cost, so profit is counted too high.`,'Open Reports',()=>window.showTab?.('summary'),many(zero,SALE)]);
  // expenses
  const ex=(d.expenses||[]).filter(e=>Date.parse(e.date)>Date.now()-30*864e5).map(e=>n(e.amount)).sort((a,b)=>a-b);
  if(ex.length>=5){const med=ex[Math.floor(ex.length/2)];const big=(d.expenses||[]).filter(e=>Date.parse(e.date)>Date.now()-30*864e5&&n(e.amount)>Math.max(med*8,50000));
   if(big.length)out.push(['info','Unusually large expenses',`${list(big.map(e=>`${e.name||e.category} ${cash(e.amount)}`),2)}. Check the amount has no extra zero.`,'Open Expenses',()=>window.showTab?.('expenses'),many(big,EXP)]);}
  // money lent
  const ml=d.moneyLent;
  if(ml&&Array.isArray(ml.loans)){
   const old=ml.loans.filter(l=>{const paid=(ml.repayments||[]).filter(r=>r.loanId===l.id).reduce((a,r)=>a+n(r.applied??r.received),0);return n(l.amount)-paid>0&&Date.parse(l.date)<Date.now()-60*864e5;});
   if(old.length)out.push(['info','Old loans still open',`${old.length} loan${old.length===1?'':'s'} older than 60 days are not fully paid back.`,'Open Money Lent',()=>window.showTab?.('moneyLent'),many(old,l=>PERSON(l.borrowerId,(ml.borrowers||[]).find(b=>b.id===l.borrowerId)?.name||'Person',`Lent ${cash(l.amount)} on ${nice(day(l.date))}`))]);
  }
  return out;
 }

 function open(){
  const items=check();$('bzHealth')?.remove();
  const bad=items.filter(x=>x[0]==='bad').length,warn=items.filter(x=>x[0]==='warn').length;
  const score=Math.max(0,100-bad*15-warn*6-(items.length-bad-warn)*2);
  const el=document.createElement('div');el.id='bzHealth';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="Health check"><div class="bzd-grab"></div>
   <div class="bzd-head"><div><small>Health check · ${new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</small><b>${items.length?`${items.length} thing${items.length===1?'':'s'} to look at`:'All good'}</b></div><button type="button" class="bzd-x" data-h="close" aria-label="Close">✕</button></div>
   <div class="bzk-body">
    <div class="bzh2-score ${score>=85?'good':score>=60?'mid':'low'}"><div class="bzh2-ring" style="--p:${score}"><b>${score}</b></div><div><b>${score>=85?'Your records look healthy':score>=60?'A few things need a look':'Several things need fixing'}</b><small>This only reads your records. Nothing is changed.</small></div></div>
    ${items.length?items.map((x,i)=>`<button type="button" class="bzh2-item ${x[0]}" data-h="list" data-i="${i}"><i></i><div><b>${esc(x[1])}</b><small>${esc(x[2])}</small><span class="bzh2-n">${x[5]&&x[5].length?`See the ${x[5].length} ${x[5].length===1?'record':'records'}`:esc(x[3])} ›</span></div></button>`).join(''):`<div class="bzk-empty">${ic('check')}<br>No problems found in stock, POS, charging, credit, expenses or Money Lent.</div>`}
   </div></div>`;
  el.addEventListener('click',e=>{
   if(e.target===el||e.target.closest('[data-h=close]')){el.remove();return;}
   const L=e.target.closest('[data-h=list]');if(L){const it=items[+L.dataset.i];if(it&&it[5]&&it[5].length)drill(it);else if(it?.[4]){el.remove();setTimeout(it[4],60);}return;}
   const t=e.target.closest('[data-h=to]');if(t){const f=items[+t.dataset.i]?.[5]?.[+t.dataset.j]?.[1];el.remove();if(f)setTimeout(f,60);return;}
   const g=e.target.closest('[data-h=go]');if(g){const f=items[+g.dataset.i]?.[4];el.remove();window.BURHAN_SEARCH_BACK?.();if(f)setTimeout(f,60);}
  });
  document.body.appendChild(el);
  localStorage.setItem('burhan_health_seen',ymd(new Date()));
 }
 /* One problem → only the records that have it. Tap one to open and fix it;
  * when its window closes, this list comes back (checked again, so fixed
  * records drop off). */
 function drill(it){
  $('bzHealthList')?.remove();
  const el=document.createElement('div');el.id='bzHealthList';el.className='bzk-back';
  const key=it[1];
  const draw=()=>{
   const cur=check().find(x=>x[1]===key);const rows=cur?.[5]||[];
   el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="${esc(key)}"><div class="bzd-grab"></div>
    <div class="bzd-head"><div><small>Health check</small><b>${esc(key)}</b></div><button type="button" class="bzd-x" data-l="close" aria-label="Close">✕</button></div>
    <div class="bzk-body">${rows.length?`<p class="bzh2-why ${it[0]}">${esc(cur[2])}</p><div class="bzh2-recs">${rows.map((r,j)=>`<button type="button" class="bzh2-rec" data-l="open" data-j="${j}"><span>${ic(r[3]||'check')}</span><span><b>${esc(r[0])}</b>${r[2]?`<small>${esc(r[2])}</small>`:''}</span><em>Open ›</em></button>`).join('')}</div>${cur[4]?`<button type="button" class="bzh2-page" data-l="page">${esc(cur[3])} ›</button>`:''}`:`<div class="bzh2-fixed">${ic('check')}<b>All fixed</b><small>Nothing left with this problem.</small></div>`}</div></div>`;
   el.__rows=rows;el.__cur=cur;
  };
  draw();
  el.addEventListener('click',e=>{
   if(e.target===el||e.target.closest('[data-l=close]')){el.remove();refreshMain();return;}
   if(e.target.closest('[data-l=page]')){const f=el.__cur?.[4];el.remove();$('bzHealth')?.remove();if(f)setTimeout(f,60);return;}
   const o=e.target.closest('[data-l=open]');if(!o)return;const f=el.__rows?.[+o.dataset.j]?.[1];if(!f)return;
   const home=pageSig();away(true);setTimeout(f,40);
   // Come back to this list only when the person is back where they started:
   // no window open and the same page and tab. If they went deeper (e.g. Edit
   // product), the list waits hidden until Back brings them here again.
   let saw=false,left=false,clear=0,base=null,t0=Date.now();
   const tick=setInterval(()=>{
    if(!el.isConnected){clearInterval(tick);away(false);return;}
    const up=overlayUp(),sig=pageSig();if(up&&!saw){saw=true;base=sig;}const same=sig===home||sig===base;if(!same)left=true;
    if(Date.now()-t0<900)return;
    const drop=()=>{clearInterval(tick);el.remove();$('bzHealth')?.remove();};
    if(Date.now()-t0>20*60*1000)return drop();
    // gone all the way back to Home (and the list was not opened there): forget it
    if(!up&&sig.startsWith('home#')&&!home.startsWith('home#')&&!(base||'').startsWith('home#'))return drop();
    if(!up&&same){if(++clear<2)return;clearInterval(tick);if(saw||left){draw();away(false);}else{el.remove();$('bzHealth')?.remove();}}else clear=0;
   },350);
  });
  document.body.appendChild(el);
 }
 function pageSig(){
  const v=[...document.querySelectorAll('main .view, .view')].find(x=>!x.classList.contains('hidden')&&x.getClientRects().length);
  if(!v)return '';
  const tabs=[...v.querySelectorAll('[role="tablist"] .active,[role="tablist"] .on,[class*="-tabs"] .active,[class*="-tabs"] .on,[aria-selected="true"]')].map(x=>(x.textContent||'').trim()).join('|');
  return v.id+'#'+tabs.replace(/\d[\d,.]*/g,'');
 }
 function away(on){['bzHealth','bzHealthList'].forEach(id=>$(id)?.classList.toggle('bzh2-away',on));}
 function refreshMain(){if($('bzHealth')){const keep=$('bzHealth').querySelector('.bzk-body')?.scrollTop||0;open();const b=$('bzHealth')?.querySelector('.bzk-body');if(b)b.scrollTop=keep;}}
 function overlayUp(){
  const el=document.elementFromPoint(innerWidth/2,innerHeight/2);
  for(let x=el;x&&x!==document.body;x=x.parentElement){
   if(x.id==='bzHealth'||x.id==='bzHealthList')return false;
   const c=getComputedStyle(x);if(c.position==='fixed'&&!x.classList.contains('view')&&x.id!=='bzNav'){const r=x.getBoundingClientRect();if(r.width>=innerWidth*.5&&r.height>=innerHeight*.25)return true;}
  }
  return false;
 }
 // for the bell: on Mondays, once, when something serious is found
 function bellNote(){
  if((window.BURHAN_ACCESS||{}).role==='staff')return null;
  const now=new Date();if(now.getDay()!==1)return null;
  if(localStorage.getItem('burhan_health_seen')===ymd(now))return null;
  const items=check().filter(x=>x[0]!=='info');return items.length?items.length:null;
 }
 window.BURHAN_HEALTH={open,check,bellNote};
 window.BURHAN_HEALTH_BACK=()=>{if($('bzHealthList')&&!$('bzHealthList').classList.contains('bzh2-away')){$('bzHealthList').remove();refreshMain();return true;}if($('bzHealth')&&!$('bzHealth').classList.contains('bzh2-away')){$('bzHealth').remove();return true;}return false;};
})();
