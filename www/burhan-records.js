/* BURHAN Stage 3: new POS Float and Charging overview pages.
 * Only the Overview tab is redrawn. Records, Reports, the record forms,
 * balances and Funds Held all stay the app's own: this file only reads
 * db and calls BURHAN_STAGE36_RECORDS.openForm() / the tab buttons.
 */
(function(){
 'use strict';
 if(window.BURHAN_RECORDS_V3)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const arr=k=>Array.isArray(DB()[k])?DB()[k]:[];
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const addDays=(d,k)=>{const x=new Date(d);x.setDate(x.getDate()+k);return x;};
 const dayOf=v=>{const s=String(v||'');if(/^\d{4}-\d{2}-\d{2}/.test(s)&&s.length<=10)return s.slice(0,10);const d=new Date(s);return isNaN(d)?s.slice(0,10):ymd(d);};
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 const nice=s=>{const d=new Date(String(s).slice(0,10)+'T12:00:00');if(isNaN(d))return esc(s);const t=ymd(new Date()),y=ymd(addDays(new Date(),-1));const k=ymd(d);return k===t?'Today':k===y?'Yesterday':`${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;};
 const tone=v=>v>0?'gain':v<0?'loss':'zero';
 const signed=v=>(v>0?'+':'')+cash(v);
 const acc=()=>window.BURHAN_ACCESS||{};
 const staff=()=>acc().role==='staff';
 const perm=k=>!staff()||acc().permissions?.[k]===true;
 const glossy=k=>window.BURHAN_HOME?.glossy?`<span class="bzg acc-${k}">${window.BURHAN_HOME.glossy(k)}</span>`:'';
 const balance=k=>typeof window.BURHAN_financeBalance==='function'?n(window.BURHAN_financeBalance(k)):0;
 const posResult=r=>{if(r?.closing===null||r?.closing===undefined||r?.closing==='')return null;return (typeof window.posResult==='function'?n(window.posResult(r)):n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn));};
 const openForm=k=>window.BURHAN_STAGE36_RECORDS?.openForm?.(k);
 // Open the record for that day if it exists (so the morning opening is kept), else a new one.
 function openDay(kind,dayKey){
  dayKey=dayKey||ymd(new Date());
  const list=arr(kind==='pos'?'posRecords':'chargingRecords');
  const r=list.find(x=>dayOf(x.date)===dayKey);
  const edit=kind==='pos'?window.editPOSRecord:window.editChargingRecord;
  if(r&&typeof edit==='function')return edit(r.id);
  openForm(kind);
 }

 function bars(days){
  // days: [{label,v,cur}] -> small bar chart, green up / red down
  const C=window.BURHAN_CHARTS;
  if(C?.bars){
   const vals=days.map(d=>d.v||0),signedMode=days.some(d=>(d.v||0)<0)||days.signedMode,tot=vals.reduce((a,v)=>a+v,0),hasAny=days.some(d=>d.v);
   const sg=v=>(v<0?'−':'')+cash(Math.abs(v));
   const pts=days.map(d=>({l:d.label,v:d.v||0,on:d.cur,tip:`<b>${d.full}</b><span>${d.v===null||d.v===undefined?'No record':sg(d.v||0)}</span>`}));
   // average over the days that have a record (a day with no record is not a ₦0 day)
   const head=`<div class="bz3-chartsum"><span>7-day total <b class="${days.signedMode?tone(tot):''}">${sg(tot)}</b></span><span>Daily average <b>${sg(Math.round(tot/Math.max(1,days.filter(d=>d.v!==null&&d.v!==undefined).length)))}</b></span></div>`;
   return hasAny?head+C.bars(pts,{signed:days.signedMode,label:'Last 7 days'}):`<p class="bz3-empty">No records in the last 7 days yet.</p>`;
  }
  const max=Math.max(1,...days.map(d=>Math.abs(d.v||0)));
  return `<div class="bz3-bars" aria-hidden="true">${days.map(d=>{const h=d.v?Math.max(8,Math.round(Math.abs(d.v)/max*100)):4;return `<span class="${d.v===null?'none':tone(d.v)}${d.cur?' cur':''}"><i style="height:${h}%"></i><small>${d.label}</small></span>`;}).join('')}</div>`;
 }
 function week(fn,signedMode){const now=new Date(),out=[];for(let i=6;i>=0;i--){const d=addDays(now,-i),k=ymd(d);out.push({label:i===0?'Today':WD[d.getDay()].slice(0,3),full:i===0?'Today':i===1?'Yesterday':WD[d.getDay()]+' '+d.getDate(),v:fn(k),cur:i===0});}out.signedMode=!!signedMode;return out;}
 function held(key){
  if(staff()||typeof window.BURHAN_fundsHeldBySource!=='function')return '';
  const a=n(window.BURHAN_fundsHeldBySource(key));if(a<=0)return '';
  return `<button type="button" id="${key}AvailableFundsHeld" class="burhan-funds-held-indicator bz3-held" data-held="${key}" aria-label="View people whose money is held in ${key}">Funds held for others · ${cash(a)} · View people ›</button>`;
 }
 // The big figure is what should be in the account: own money plus money kept for others.
 function headline(key,own,text){
  const a=staff()||typeof window.BURHAN_fundsHeldBySource!=='function'?0:Math.max(0,n(window.BURHAN_fundsHeldBySource(key)));
  return `<strong class="bz3-big">${cash(own+a)}</strong>
    <small class="bz3-sub">${a?`Should be in your account now · ${cash(own)} yours + ${cash(a)} kept for others`:text}</small>`;
 }
 function tabBtn(sec,key){return sec.querySelector(`[data-lux-tab="${key}"]`);}

 // ---------------------------------------------------------------- POS
 function posHTML(){
  const recs=arr('posRecords'),T=ymd(new Date()),M=T.slice(0,7);
  const byDay={};recs.forEach(r=>{const k=dayOf(r.date);(byDay[k]=byDay[k]||[]).push(r);});
  const dayNet=k=>{const rs=byDay[k];if(!rs)return null;const v=rs.map(posResult).filter(x=>x!==null);return v.length?v.reduce((a,b)=>a+b,0):0;};
  const today=(byDay[T]||[])[0]||null,closed=today&&posResult(today)!==null;
  const month=recs.filter(r=>dayOf(r.date).slice(0,7)===M);
  const res=month.map(posResult).filter(x=>x!==null);
  const gains=res.filter(x=>x>0).reduce((a,b)=>a+b,0),losses=res.filter(x=>x<0).reduce((a,b)=>a+b,0),net=gains+losses;
  const first=month.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)))[0];
  const tNet=dayNet(T);
  const yRec=(byDay[ymd(addDays(new Date(),-1))]||[])[0];
  const recent=recs.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5);
  const step=(done,label,val)=>`<div class="bz3-step ${done?'done':''}"><i>${done?ic('check'):''}</i><span><b>${label}</b><small>${val}</small></span></div>`;
  return `<div id="bz3Pos" class="bz3">
   <section class="bz3-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">CURRENT FLOAT</span>${glossy('pos')}</div>
    ${headline('pos',n(balance('pos')),`Started this month with ${cash(first?first.opening:0)}`)}
    ${held('pos')}${window.BURHAN_WORTH?.pageLine?.('pos')||''}
    <div class="bz3-split"><span><small>Today</small><b class="${tNet===null?'zero':tone(tNet)}">${tNet===null?'No record':signed(tNet)}</b></span><span><small>This month</small><b class="${tone(net)}">${signed(net)}</b></span><span><small>Records</small><b class="zero">${month.length}</b></span></div>
   </section>
   ${perm('pos.write')||!staff()?`<section class="bz3-card bz3-today">
    <div class="bz3-head"><h3>Today</h3><span class="bz3-chip ${closed?'gain':today?'wait':'muted'}">${closed?'Day closed':today?'Waiting for closing':'Not started'}</span></div>
    <div class="bz3-steps">${step(!!today,'Morning opening',today?cash(today.opening):'Not recorded')}${step(closed,'Evening closing',closed?cash(today.closing):'Not recorded')}</div>
    ${yRec&&posResult(yRec)===null?`<div class="bz3-warn">${ic('alert')}Yesterday's closing is missing</div>`:''}
    ${today&&!closed&&typeof window.posExpected==='function'?`<div class="bz3-expect"><span>Expected in POS now</span><b>${cash(window.posExpected(today))}</b><small>Opening, float moves and POS expenses today</small></div>`:''}
    ${(window.BURHAN_POSDAY?.toCheck?.()||[]).map(r=>`<button type="button" class="bz3-warn bz3-short" data-posshort="${esc(r.id)}">${ic('alert')}<span>${nice(r.date)}: POS short ${cash(r.missingAmount)} · tap to settle</span></button>`).join('')}
    <button type="button" class="bzx-main" data-bz3="posForm">${ic(closed?'edit':'plus')}${closed?'Edit today’s record':today?'Record closing':'Record opening'}</button>
    ${!staff()&&window.BURHAN_BANK?`<div class="bz3-float"><button type="button" data-bz3="floatIn">${ic('plus')}Add float</button><button type="button" data-bz3="floatOut">${ic('minus')}Withdraw float</button></div><small class="bz3-float-note">Any time. The float goes up or down at once and the gain stays right.</small>`:''}
   </section>`:''}
   <section class="bz3-card"><div class="bz3-head"><h3>Last 7 days</h3><small>Gain or loss each day</small></div>${bars(week(dayNet,true))}</section>
   <section class="bz3-pair"><div class="bz3-mini"><small>Gains this month</small><b class="gain">${cash(gains)}</b></div><div class="bz3-mini"><small>Losses this month</small><b class="${losses<0?'loss':'zero'}">${cash(Math.abs(losses))}</b></div></section>
   <section class="bz3-card"><div class="bz3-head"><h3>Recent records</h3><button type="button" class="bz3-link" data-bz3="records">See all ${ic('chev')}</button></div>
    ${recent.length?`<div class="bz3-list">${recent.map(r=>{const g=posResult(r);return `<div class="bz3-row"><span><b>${nice(r.date)}</b><small>Opening ${cash(r.opening)} · ${g===null?'Closing pending':'Closing '+cash(r.closing)}${r.missingStatus?' · '+esc(window.BURHAN_POSDAY?.label(r.missingStatus)||''):''}${(window.posMovedShorts?.(r).into||[]).map(x=>` · includes −${cash(x.amount)} miscalculated on ${nice(x.date)}`).join('')}</small></span><b class="bz3-amt ${g===null?'wait':tone(g)}">${g===null?'Open':signed(g)}</b></div>`;}).join('')}</div>`:`<p class="bz3-empty">No POS records yet. Tap Record opening to start.</p>`}
   </section>
  </div>`;
 }

 // ---------------------------------------------------------------- Charging
 function chHTML(){
  const recs=arr('chargingRecords'),T=ymd(new Date()),M=T.slice(0,7);
  const ex=arr('expenses').filter(x=>x.source==='Charging');
  const inc=k=>recs.filter(r=>dayOf(r.date)===k).reduce((a,r)=>a+n(r.income),0);
  const out=k=>ex.filter(r=>dayOf(r.date)===k).reduce((a,r)=>a+n(r.amount),0);
  const today=recs.find(r=>dayOf(r.date)===T);
  const mIn=recs.filter(r=>dayOf(r.date).slice(0,7)===M).reduce((a,r)=>a+n(r.income),0);
  const mOut=ex.filter(r=>dayOf(r.date).slice(0,7)===M).reduce((a,r)=>a+n(r.amount),0);
  const net=mIn-mOut;
  const PN={products:'Product',pos:'POS',charging:'Charging',personal:'Personal'};
  const mv=arr('potTransfers').filter(t=>t.from==='charging'||t.to==='charging').map(t=>({d:String(t.date||'').slice(0,10),t:t.to==='charging'?`Moved in from ${PN[t.from]||t.from}`:`Moved out to ${PN[t.to]||t.to}`,a:(t.to==='charging'?1:-1)*n(t.amount),k:t.to==='charging'?'mvin':'mvout',s:t.date||''}));
  const items=[...recs.map(r=>({d:r.date,t:r.notes||'Charging income',a:n(r.income),k:'in',s:r.savedAt||r.updatedAt||''})),...ex.map(e=>({d:e.date,t:e.note||e.notes||e.category||'Charging expense',a:-n(e.amount),k:'out',s:e.savedAt||e.createdAt||''})),...mv]
   .sort((a,b)=>String(dayOf(b.d)).localeCompare(String(dayOf(a.d)))||String(b.s).localeCompare(String(a.s))).slice(0,6);
  const hr=new Date().getHours();
  return `<div id="bz3Ch" class="bz3">
   <section class="bz3-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">AVAILABLE BALANCE</span>${glossy('charging')}</div>
    ${headline('charging',n(balance('charging')),'Money in the charging business now')}
    ${held('charging')}${window.BURHAN_WORTH?.pageLine?.('charging')||''}
    <div class="bz3-split"><span><small>In today</small><b class="${inc(T)>0?'gain':'zero'}">${inc(T)>0?'+':''}${cash(inc(T))}</b></span><span><small>Out today</small><b class="${out(T)>0?'loss':'zero'}">${out(T)>0?'−':''}${cash(out(T))}</b></span><span><small>Month net</small><b class="${tone(net)}">${signed(net)}</b></span></div>
   </section>
   ${perm('charging.write')||!staff()?`<section class="bz3-card bz3-today">
    <div class="bz3-head"><h3>Today</h3><span class="bz3-chip ${today?'gain':hr>=17?'wait':'muted'}">${today?'Recorded':hr>=17?'Not recorded yet':'Record at closing'}</span></div>
    ${today?`<div class="bz3-steps">${`<div class="bz3-step done"><i>${ic('check')}</i><span><b>Income saved</b><small>${cash(today.income)}</small></span></div>`}</div>`:''}
    <button type="button" class="bzx-main" data-bz3="chForm">${ic(today?'edit':'plus')}${today?'Edit today’s income':'Record today’s income'}</button>
   </section>`:''}
   <section class="bz3-card"><div class="bz3-head"><h3>Last 7 days</h3><small>Income each day</small></div>${bars(week(k=>{const v=inc(k);return v||null;}))}</section>
   <section class="bz3-pair three"><div class="bz3-mini"><small>Income this month</small><b class="${mIn>0?'gain':'zero'}">${cash(mIn)}</b></div><div class="bz3-mini"><small>Spent this month</small><b class="${mOut>0?'loss':'zero'}">${cash(mOut)}</b></div></section>
   ${window.BURHAN_SHARE?.cardHTML?.()||''}
   <section class="bz3-card"><div class="bz3-head"><h3>Recent activity</h3><button type="button" class="bz3-link" data-bz3="records">See all ${ic('chev')}</button></div>
    ${items.length?`<div class="bz3-list">${items.map(x=>`<div class="bz3-row"><span><b>${esc(x.t)}</b><small>${nice(x.d)} · ${x.k==='in'?'Income':x.k==='out'?'Expense':'Money move'}</small></span><b class="bz3-amt ${x.k==='in'?'gain':x.k==='out'?'loss':'zero'}">${x.a>=0?'+':'−'}${cash(Math.abs(x.a))}</b></div>`).join('')}</div>`:`<p class="bz3-empty">No charging records yet. Tap Record today's income to start.</p>`}
   </section>
  </div>`;
 }

 // ---------------------------------------------------------------- PRODUCT
 // One page: product balance and its money (was a separate "Product Funds" tab),
 // sales and profit, stock, and recent money movements.
 function prHTML(){
  if(staff())return staffPr();
  const T=ymd(new Date()),M=T.slice(0,7);
  const sales=arr('sales').filter(x=>!x.cancelled);
  const sumSales=rows=>rows.reduce((a,x)=>a+n(x.total),0);
  const profit=rows=>typeof window.salesProfit==='function'?n(window.salesProfit(rows)):rows.reduce((a,s)=>a+n(s.total)-(s.items||[]).reduce((z,i)=>z+n(i.qty)*n(i.unitCost),0),0);
  const onDay=k=>sales.filter(x=>dayOf(x.date)===k);
  const mRows=sales.filter(x=>dayOf(x.date).slice(0,7)===M);
  const ex=arr('expenses').filter(x=>String(x.source||'').trim().toLowerCase()==='product');
  const spentT=ex.filter(x=>dayOf(x.date)===T).reduce((a,x)=>a+n(x.amount),0);
  const mProfit=profit(mRows)-ex.filter(x=>dayOf(x.date).slice(0,7)===M).reduce((a,x)=>a+n(x.amount),0);
  const products=arr('products').filter(x=>x.productType!=='supplier');
  const units=products.reduce((a,p)=>a+n(p.qty),0);
  const value=products.reduce((a,p)=>a+n(p.qty)*n(p.cost),0);
  const low=products.filter(p=>n(p.qty)>0&&n(p.qty)<=n(p.threshold)).length,out=products.filter(p=>n(p.qty)<=0).length;
  const bal=typeof window.BURHAN_productAvailableBalance==='function'?n(window.BURHAN_productAvailableBalance()):0;
  const moves=typeof window.BURHAN_productFinanceRows==='function'?window.BURHAN_productFinanceRows():[];
  const allMoves=prHTML.all;
  const shown=allMoves?moves.slice(0,40):moves.slice(0,5);
  const sT=sumSales(onDay(T));
  return `<div id="bz3Pr" class="bz3">
   <section class="bz3-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">PRODUCT BALANCE</span>${glossy('products')}</div>
    ${headline('products',bal,'Money in the product business now')}
    ${held('product')}${window.BURHAN_WORTH?.pageLine?.('products')||''}
    <div class="bz3-split"><span><small>Sales today</small><b class="${sT>0?'gain':'zero'}">${sT>0?'+':''}${cash(sT)}</b></span><span><small>Spent today</small><b class="${spentT>0?'loss':'zero'}">${spentT>0?'−':''}${cash(spentT)}</b></span><span><small>Month profit</small><b class="${tone(mProfit)}">${signed(mProfit)}</b></span></div>
   </section>
   <section class="bz3-card bz3-pract">
    <button type="button" class="bzx-main" data-bz3="prSell">${ic('cart')}Record a sale</button>
    <div class="bz3-prbtns"><button type="button" data-bz3="bkIn">${ic('plus')}Put money in</button><button type="button" data-bz3="bkOut">${ic('minus')}Take money out</button><button type="button" data-bz3="bkMove">${ic('pos')}Move money</button><button type="button" data-bz3="bkPay">${ic('restock')}Pay supplier</button></div>
    <div class="bz3-prlinks"><button type="button" data-bz3="bkSt">${ic('history')}Statement</button><button type="button" data-bz3="prAdjust">${ic('adjust')}Adjust balance</button></div>
   </section>
   <section class="bz3-card"><div class="bz3-head"><h3>Last 7 days</h3><small>Sales each day</small></div>${bars(week(k=>{const v=sumSales(onDay(k));return v||null;}))}</section>
   <section class="bz3-pair"><div class="bz3-mini"><small>Sales this month</small><b class="${sumSales(mRows)>0?'gain':'zero'}">${cash(sumSales(mRows))}</b></div><div class="bz3-mini"><small>Profit this month</small><b class="${tone(mProfit)}">${signed(mProfit)}</b></div></section>
   <section class="bz3-card"><div class="bz3-head"><h3>Stock</h3><button type="button" class="bz3-link" data-bz3="prStock">Manage stock ${ic('chev')}</button></div>
    <div class="bz3-prstock"><div><small>Products</small><b>${products.length}</b></div><div><small>Units</small><b>${units.toLocaleString('en-NG')}</b></div><div><small>Stock value</small><b>${cash(value)}</b></div><div class="${low+out?'warn':''}"><small>Needs attention</small><b>${low+out}</b><em>${low} low · ${out} out</em></div></div>
   </section>
   <section class="bz3-card"><div class="bz3-head"><h3>Money movements</h3>${moves.length?`<button type="button" class="bz3-link" data-bz3="bkSt">Statement ${ic('chev')}</button>`:''}</div>
    ${shown.length?`<div class="bz3-list">${shown.map(x=>`<div class="bz3-row"><span><b>${esc(x.note)}</b><small>${nice(x.date)} · ${esc(x.kind)}</small></span><b class="bz3-amt ${x.amount>=0?'gain':'loss'}">${x.amount>=0?'+':'−'}${cash(Math.abs(x.amount))}</b></div>`).join('')}</div>`:`<p class="bz3-empty">No money movements yet. Tap Put money in to record money put into the product business.</p>`}${moves.length>5?`<button type="button" class="bz3-link bz3-more" data-bz3="prMoves">${allMoves?'Show less':'Show more'}</button>`:''}
   </section>
  </div>`;
 }
 // staff: no money figures, only what they may use
 function staffPr(){
  const can=k=>acc().permissions?.[k]===true;
  const products=arr('products').filter(x=>x.productType!=='supplier');
  const units=products.reduce((a,p)=>a+n(p.qty),0);
  const low=products.filter(p=>n(p.qty)>0&&n(p.qty)<=n(p.threshold)).length,out=products.filter(p=>n(p.qty)<=0).length;
  const sell=can('sales.create'),see=can('products.read')||can('products.write')||sell;
  return `<div id="bz3Pr" class="bz3">
   <section class="bz3-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">PRODUCTS</span>${glossy('products')}</div>
    <strong class="bz3-big">${products.length} products</strong>
    <small class="bz3-sub">What the shop has to sell</small>
    <div class="bz3-split"><span><small>Units</small><b class="zero">${units.toLocaleString('en-NG')}</b></span><span><small>Low stock</small><b class="${low?'loss':'zero'}">${low}</b></span><span><small>Out of stock</small><b class="${out?'loss':'zero'}">${out}</b></span></div>
   </section>
   ${sell?`<section class="bz3-card bz3-pract"><button type="button" class="bzx-main" data-bz3="prSell">${ic('cart')}Record a sale</button></section>`:''}
   ${see?`<section class="bz3-card"><div class="bz3-head"><h3>Stock</h3><button type="button" class="bz3-link" data-bz3="prStock">See stock ${ic('chev')}</button></div><p class="bz3-empty">${low+out?`${low} low · ${out} out of stock. Tell the owner what needs buying.`:'All products have stock.'}</p></section>`:''}
  </div>`;
 }
 window.BURHAN_PRODUCT_OVERVIEW_HTML=prHTML;
 // money added, adjusted, a sale or an expense: redraw the page if it is showing
 function redrawPr(){const box=$('bz3Pr');if(box&&box.isConnected){try{box.outerHTML=prHTML()||box.outerHTML;}catch(e){}}}
 let prT=0;const prSoon=()=>{clearTimeout(prT);prT=setTimeout(redrawPr,60);};
 function hookPr(){const f=window.BURHAN_renderProductFinance;if(typeof f==='function'&&!f.__bz3pr){const w=function(){const r=f.apply(this,arguments);prSoon();return r;};w.__bz3pr=true;window.BURHAN_renderProductFinance=w;}
  const sv=window.save;if(typeof sv==='function'&&!sv.__bz3pr){const w2=function(){const r=sv.apply(this,arguments);prSoon();return r;};w2.__bz3pr=true;window.save=w2;}}
 hookPr();setTimeout(hookPr,1500);document.addEventListener('DOMContentLoaded',()=>setTimeout(hookPr,300));
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('#bz3Pr [data-bz3]');if(!b)return;
  const a=b.dataset.bz3;e.preventDefault();e.stopPropagation();
  if(a==='prSell'){if(window.BURHAN_HOME?.openSell)return window.BURHAN_HOME.openSell();return window.BURHAN_PRODUCT_WORKSPACE_V4?.activate?.('sale');}
  if(a==='prAdd')return window.BURHAN_openProductMoneyModal?.('add');
  if(a==='bkIn')return window.BURHAN_BANK?.open('in');
  if(a==='bkOut')return window.BURHAN_BANK?.open('out');
  if(a==='bkMove')return window.BURHAN_BANK?.open('move');
  if(a==='bkPay')return window.BURHAN_BANK?.openPay();
  if(a==='bkSt')return window.BURHAN_BANK?.openStatement();
  if(a==='prAdjust')return window.BURHAN_openProductMoneyModal?.('adjust');
  if(a==='prStock')return window.BURHAN_PRODUCT_WORKSPACE_V4?.activate?.('stock');
  if(a==='prMoves'){prHTML.all=!prHTML.all;const box=$('bz3Pr');if(box)box.outerHTML=prHTML();}
 },true);

 // ---------------------------------------------------------------- mount
 const PAGES={posOverview:{html:posHTML,read:'pos.read'},chargingOverview:{html:chHTML,read:'charging.read'}};
 const TIDY=['creditOverview','moneyLent','expenses'];
 let drawing=false;
 function draw(id){
  const sec=$(id),body=$(id+'Body'),pg=PAGES[id];if(!sec||!body||!pg)return;
  const active=sec.querySelector('[data-lux-tab].active')?.dataset.luxTab||'overview';
  if(active!=='overview')return;
  if(staff()&&!perm(pg.read))return; // staff who may only add entries keep the simple old card
  drawing=true;
  try{const y=window.scrollY;body.innerHTML=pg.html();body.classList.add('bz3-body');window.BURHAN_CHARTS?.drop?.();if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y);}
  catch(e){console.warn('BURHAN page draw failed',e);}
  finally{drawing=false;}
 }
 function onClick(e){
  const b=e.target.closest('[data-bz3],[data-held]');if(!b)return;
  const sec=b.closest('#posOverview,#chargingOverview');if(!sec)return;
  if(b.dataset.held){window.ML?.openHeldForSource?.(b.dataset.held);return;}
  const a=b.dataset.bz3;
  if(a==='posForm')return openDay('pos');
  if(a==='floatIn')return window.BURHAN_BANK?.open('floatIn');
  if(a==='floatOut')return window.BURHAN_BANK?.open('floatOut');
  if(a==='chForm')return openDay('charging');
  if(a==='records')return tabBtn(sec,'records')?.click();
 }
 // Records and Reports tabs keep the app's own content; only colours follow the new rule:
 // zero is plain, gains green, losses red, balances plain.
 const CARDS='.lux-report-card,.lux-kpi,.ml-kpi,.ml-net,.bc-stat,.lux-module-hero,.stat,.expense-source-summary-card';
 function tidy(body){
  body.querySelectorAll(CARDS).forEach(card=>{
   const el=[...card.querySelectorAll('strong,b')].find(x=>/₦/.test(x.textContent||''));if(!el)return;
   const raw=el.textContent||'';const v=n(raw.replace(/[^0-9.]/g,''));const neg=/[−-]\s*₦|₦\s*[−-]/.test(raw);
   const label=(card.querySelector('small,span,h3,div')?.textContent||'').toLowerCase();
   let t='plain';
   if(!v)t='zero';
   else if(/net|result|performance|profit/.test(label))t=neg?'loss':'gain';
   else if(/collected|repaid|received|income|gain/.test(label))t='gain';
   else if(/expense|spent|loss|out\b/.test(label)||card.classList.contains('expense-source-summary-card'))t='loss';
   else if(neg)t='loss';
   else if(card.closest('#expenses'))t='loss';
   if(el.dataset.tone!==t)el.dataset.tone=t;
  });
 }
 // Same page header (icon, title, short line) on Money Lent and Expenses as on the other pages.
 const HEADS={summary:['reports','Reports','Profit and spending for any day, week or month'],moneyLent:['lending','Money Lent','Loans, repayments and funds held for others'],expenses:['expenses','Expenses','Record and review business spending'],backup:['backup','Backup & restore','Export, restore and cloud backups'],storageManager:['storage','Storage','Backups, product photos and phone space'],websiteCloud:['cloud','Website & cloud','Online Hub and cloud account'],categories:['tag','Categories','Main groups and subcategories for your products']};
 function heads(){
  Object.entries(HEADS).forEach(([id,[icon,title,sub]])=>{
   const sec=$(id);if(!sec||sec.querySelector(':scope>.bz3-pagehead'))return;
   const h=document.createElement('div');h.className='lux-module-head bz3-pagehead';
   h.innerHTML=`<div class="lux-module-icon bz-module-icon" data-bz-icon="${icon}">${window.BURHAN_ICONS?.svg?window.BURHAN_ICONS.svg(icon,{tile:false}):''}</div><div><h2>${title}</h2><p>${sub}</p></div>`;
   sec.insertBefore(h,sec.firstChild);sec.classList.add('bz3-headed');
  });
 }
 function tidyProduct(){
  const body=$('productOverviewBody')||$('productOverview');if(!body)return;
  body.querySelectorAll('b,strong').forEach(el=>{
   const raw=el.textContent||'';if(!/₦/.test(raw)||el.closest('.bz3,.bzs-card,#bzStock,#bzAdd'))return;
   const label=(el.parentElement?.querySelector('small')?.textContent||'').toLowerCase();
   const v=n(raw.replace(/[^0-9.]/g,'')),neg=/[−-]\s*₦|₦\s*[−-]/.test(raw);
   const t=!v?'zero':/profit|net|gain/.test(label)?(neg?'loss':'gain'):'plain';
   if(el.dataset.tone!==t)el.dataset.tone=t;
  });
 }
 function watch(){
  heads();
  const pb=$('productOverviewBody');if(pb&&!pb.__bz3p){pb.__bz3p=true;new MutationObserver(tidyProduct).observe(pb,{childList:true,subtree:true});tidyProduct();}
  Object.keys(PAGES).forEach(id=>{
   const body=$(id+'Body');if(!body||body.__bz3)return;body.__bz3=true;
   new MutationObserver(()=>{if(drawing)return;if(!body.querySelector('.bz3'))draw(id);tidy(body);}).observe(body,{childList:true,subtree:true});
   draw(id);
  });
  TIDY.forEach(id=>{const body=$(id+'Body')||$(id);if(!body||body.__bz3)return;body.__bz3=true;new MutationObserver(()=>tidy(body)).observe(body,{childList:true,subtree:true});tidy(body);});
 }
 // Close the record window after a successful save (an older fix for this was overwritten).
 function wrapSave(){
  [['savePOSRecord','posRecords'],['saveChargingRecord','chargingRecords']].forEach(([fn,key])=>{
   const f=window[fn];if(typeof f!=='function'||f.__bz3)return;
   const w=function(){const before=JSON.stringify(arr(key));const out=f.apply(this,arguments);
    const check=()=>{if(JSON.stringify(arr(key))!==before&&$('luxRecordEntryModal'))window.BURHAN_STAGE36_RECORDS?.closeModal?.();};
    if(out&&typeof out.then==='function')out.then(()=>setTimeout(check,50));else setTimeout(check,50);return out;};
   w.__bz3=true;window[fn]=w;});
 }
 function start(){
  document.addEventListener('click',onClick);
  wrapSave();setTimeout(wrapSave,1500);setTimeout(wrapSave,4000);
  watch();setTimeout(watch,800);setTimeout(watch,2500);
  ['burhan-owner-ready','burhan-staff-access-ready','focus'].forEach(ev=>window.addEventListener(ev,()=>{watch();Object.keys(PAGES).forEach(draw);}));
 }
 window.BURHAN_RECORDS_V3={draw,openDay,_test:{posHTML,chHTML}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
