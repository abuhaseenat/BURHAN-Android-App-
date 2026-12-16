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
 const P=p=>[p.name,()=>window.openItemInfo?.(p.id,'details')];
 const DAY=(kind,k)=>[nice(k),()=>window.BURHAN_HOME?._record?.(kind,k)];
 const SALE=s=>[s.receiptNo||s.id,()=>window.showReceiptModal?.(s.id)];
 const EXP=e=>[`${e.name||e.category} ${cash(e.amount)}`,()=>{window.showTab?.('expenses');setTimeout(()=>window.phase51ExpenseDetails?.(e.id),150);}];
 const PERSON=(id,name)=>[name,()=>{window.showTab?.('moneyLent');setTimeout(()=>window.ML?.borrowerDetail?.(id),180);}];
 const many=(a,f,k=8)=>a.slice(0,k).map(f);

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
  if(dup.length)out.push(['info','Same name used twice',`${list(dup)}. Check they are really different products.`,'Open stock',()=>window.BURHAN_STOCK?.open?.(),ps.filter(p=>dup.map(x=>String(x).toLowerCase()).includes(String(p.name).trim().toLowerCase())).slice(0,8).map(P)]);
  // POS
  const open=(d.posRecords||[]).filter(r=>day(r.date)<today&&(r.closing===null||r.closing===undefined||r.closing==='')).map(r=>day(r.date)).sort();
  if(open.length)out.push(['bad','POS days never closed',`${list(open.map(nice))}. Without a closing, that day's POS gain is missing from your reports.`,'Open POS',()=>window.showTab?.('posOverview'),many(open,k=>DAY('pos',k))]);
  const posDays=new Set((d.posRecords||[]).map(r=>day(r.date))),chDays=new Set((d.chargingRecords||[]).map(r=>day(r.date)));
  const gaps=(set)=>{if(set.size<3)return [];const miss=[];for(let i=1;i<=7;i++){const k=ymd(new Date(Date.now()-i*864e5));if(!set.has(k)&&new Date(k+'T12:00:00').getDay()!==0)miss.push(k);}return miss;};
  const pg=gaps(posDays);if(pg.length)out.push(['warn','POS not recorded on some days',`Last 7 days (Sundays skipped): ${list(pg.map(nice),4)}.`,'Open POS',()=>window.showTab?.('posOverview'),many(pg,k=>DAY('pos',k))]);
  const cg=gaps(chDays);if(cg.length)out.push(['warn','Charging not recorded on some days',`Last 7 days (Sundays skipped): ${list(cg.map(nice),4)}.`,'Open Charging',()=>window.showTab?.('chargingOverview'),many(cg,k=>DAY('charging',k))]);
  const posNeg=(d.posRecords||[]).filter(r=>r.closing!==null&&r.closing!==undefined&&r.closing!==''&&n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn)<-5000&&day(r.date)>=ymd(new Date(Date.now()-14*864e5)));
  if(posNeg.length)out.push(['warn','Big POS losses',`${list(posNeg.map(r=>`${nice(day(r.date))} (${cash(n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn))})`),3)}. Check for a missed withdrawal or a typing mistake.`,'Open POS',()=>window.showTab?.('posOverview'),many(posNeg,r=>DAY('pos',day(r.date)))]);
  // credit
  const over=(d.debts||[]).filter(x=>n(x.balance)>0&&x.dueDate&&day(x.dueDate)<today);
  if(over.length)out.push(['warn','Overdue credit',`${over.length} customer${over.length===1?'':'s'} owe ${cash(over.reduce((a,x)=>a+n(x.balance),0))} past the due date: ${list(over.map(x=>x.customer||'Customer'))}.`,'Open Credit',()=>window.BURHAN_CREDIT?.open?.(),many(over,x=>[x.customer||'Customer',()=>window.BURHAN_CREDIT?.open?.()])]);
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
   if(old.length)out.push(['info','Old loans still open',`${old.length} loan${old.length===1?'':'s'} older than 60 days are not fully paid back.`,'Open Money Lent',()=>window.showTab?.('moneyLent'),many(old,l=>PERSON(l.borrowerId,(ml.borrowers||[]).find(b=>b.id===l.borrowerId)?.name||'Person'))]);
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
    ${items.length?items.map((x,i)=>`<div class="bzh2-item ${x[0]}"><i></i><div><b>${esc(x[1])}</b><small>${esc(x[2])}</small>${x[5]&&x[5].length?`<div class="bzh2-tg">${x[5].map((t,j)=>`<button type="button" data-h="to" data-i="${i}" data-j="${j}">${esc(t[0])} ›</button>`).join('')}</div>`:''}${x[4]?`<button type="button" data-h="go" data-i="${i}">${esc(x[3])} ›</button>`:''}</div></div>`).join(''):`<div class="bzk-empty">${ic('check')}<br>No problems found in stock, POS, charging, credit, expenses or Money Lent.</div>`}
   </div></div>`;
  el.addEventListener('click',e=>{
   if(e.target===el||e.target.closest('[data-h=close]')){el.remove();return;}
   const t=e.target.closest('[data-h=to]');if(t){const f=items[+t.dataset.i]?.[5]?.[+t.dataset.j]?.[1];el.remove();if(f)setTimeout(f,60);return;}
   const g=e.target.closest('[data-h=go]');if(g){const f=items[+g.dataset.i]?.[4];el.remove();window.BURHAN_SEARCH_BACK?.();if(f)setTimeout(f,60);}
  });
  document.body.appendChild(el);
  localStorage.setItem('burhan_health_seen',ymd(new Date()));
 }
 // for the bell: on Mondays, once, when something serious is found
 function bellNote(){
  if((window.BURHAN_ACCESS||{}).role==='staff')return null;
  const now=new Date();if(now.getDay()!==1)return null;
  if(localStorage.getItem('burhan_health_seen')===ymd(now))return null;
  const items=check().filter(x=>x[0]!=='info');return items.length?items.length:null;
 }
 window.BURHAN_HEALTH={open,check,bellNote};
 window.BURHAN_HEALTH_BACK=()=>{if($('bzHealth')){$('bzHealth').remove();return true;}return false;};
})();
