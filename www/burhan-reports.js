/* BURHAN Reports, rebuilt with five tabs (owner's plan):
 *   Overview · Sales · POS & Charging · Expenses · Profit
 * Every money figure comes from the app's own accounting engine,
 * BURHAN_ACCOUNTING.period(from,to), so profit, expense and restocking rules
 * are unchanged. Counts (items, sales, top products, payment methods,
 * categories) are read straight from db.sales / db.products / db.expenses.
 * #reportPeriod and #reportDate are kept in step for any old code.
 * Chart colours: the validated categorical slots (blue, orange, aqua,
 * yellow, magenta) in fixed order, grey for "Other"; green/red only for
 * gain/loss.
 */
(function(){
 'use strict';
 if(window.BURHAN_REPORTS_V4)return;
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
 const today=()=>ymd(new Date());
 const tone=v=>v>0?'gain':v<0?'loss':'zero';
 const signed=v=>(v<0?'−':'')+cash(Math.abs(v));
 const compact=v=>{const a=Math.abs(v),s=v<0?'−':'';return a>=1e6?s+(a/1e6).toFixed(a>=1e7?0:1).replace(/\.0$/,'')+'m':a>=1e3?s+(a>=1e4?Math.round(a/1e3):(a/1e3).toFixed(1).replace(/\.0$/,''))+'k':s+Math.round(a);};
 const ACC=()=>window.BURHAN_ACCOUNTING;
 const SLOT={day:['#257de0','#f47230','#00b894','#f2a600','#ee7fac'],night:['#338ced','#e76624','#00a888','#d28e05','#e24d8b']};
 const OTHER={day:'#a3adb8',night:'#6b7c8c'};
 const mode=()=>document.documentElement.getAttribute('data-bz-theme')==='night'?'night':'day';
 const col=i=>SLOT[mode()][i];
 const GAIN={day:'#13824f',night:'#3BCB8B'},LOSS={day:'#d0392b',night:'#F26D6D'};
 // swatches outside SVG use classes (the theme colour mapper would repaint inline colours)
 const swc=c=>{const i=SLOT[mode()].indexOf(c);return i>=0?'s'+i:c===OTHER[mode()]?'so':c===GAIN[mode()]?'sg':c===LOSS[mode()]?'sl':'s0';};

 const TABS=[['overview','Overview'],['sales','Sales'],['service','POS & Charging'],['expenses','Expenses'],['profit','Profit']];
 let tab='overview',period='monthly',ref=today(),first=true;
 const charts={};let cid=0;

 // ---- periods -------------------------------------------------------------
 function win(p,r){const d=D(r);let from,to;if(p==='daily')from=to=ymd(d);else if(p==='weekly'){d.setDate(d.getDate()-((d.getDay()+6)%7));from=ymd(d);d.setDate(d.getDate()+6);to=ymd(d);}else if(p==='yearly'){from=d.getFullYear()+'-01-01';to=d.getFullYear()+'-12-31';}else{from=ymd(new Date(d.getFullYear(),d.getMonth(),1));to=ymd(new Date(d.getFullYear(),d.getMonth()+1,0));}return {from,to};}
 function shift(p,r,k){const d=D(r);if(p==='daily')d.setDate(d.getDate()+k);else if(p==='weekly')d.setDate(d.getDate()+7*k);else if(p==='yearly'){d.setDate(1);d.setFullYear(d.getFullYear()+k);}else{d.setDate(1);d.setMonth(d.getMonth()+k);}return ymd(d);}
 function title(p,w){const a=D(w.from),b=D(w.to),t=today();if(p==='daily'){const y=ymd(new Date(Date.now()-864e5));return w.from===t?'Today':w.from===y?'Yesterday':`${WD[a.getDay()]}, ${a.getDate()} ${MON[a.getMonth()]}`;}if(p==='weekly')return win('weekly',t).from===w.from?'This week':`${a.getDate()} ${MON[a.getMonth()]} – ${b.getDate()} ${MON[b.getMonth()]}`;if(p==='yearly')return w.from.slice(0,4)===t.slice(0,4)?'This year':w.from.slice(0,4);return win('monthly',t).from===w.from?'This month':`${FULL[a.getMonth()]} ${a.getFullYear()}`;}
 const nice=s=>{const d=D(s);return `${pad(d.getDate())} ${MON[d.getMonth()]}`;};
 const prevWord={daily:'yesterday',weekly:'last week',monthly:'last month',yearly:'last year'};
 // in the Year view each chart point is a month ('YYYY-MM'), otherwise a day
 const Q=d=>d.length===7?P(d+'-01',win('monthly',d+'-01').to):P(d,d);
 const tipName=d=>d.length===7?`${FULL[Number(d.slice(5))-1]} ${d.slice(0,4)}`:nice(d);
 const isNow=d=>d===today().slice(0,d.length);
 // days drawn in the daily charts: the period's days up to today (a single day shows its last 7 days)
 function chartDays(w){if(period==='yearly'){const y=w.from.slice(0,4),last=y===today().slice(0,4)?Number(today().slice(5,7)):12;return Array.from({length:last},(_,i)=>y+'-'+pad(i+1));}const out=[];let a=D(period==='daily'?shift('daily',w.from,-6):w.from);const end=D(w.to<today()?w.to:today());while(a<=end){out.push(ymd(a));a.setDate(a.getDate()+1);}return out.length?out:[w.from];}
 const dayLabel=k=>{if(k.length===7)return MON[Number(k.slice(5))-1][0];const d=D(k);return period==='monthly'?pad(d.getDate()):WD[d.getDay()];};

 // ---- data ----------------------------------------------------------------
 let cache=new Map();
 const P=(from,to)=>{const k=from+'|'+to;if(!cache.has(k))cache.set(k,ACC().period(from,to));return cache.get(k);};
 const prodById=id=>(DB().products||[]).find(p=>String(p.id)===String(id));
 const mainCat=p=>String(p?.mainCategory||(typeof window.burhanGuessMainCategory==='function'?window.burhanGuessMainCategory(p?.category):'')||'Other');
 function itemsOf(f){return (f.sales||[]).flatMap(s=>(Array.isArray(s.items)?s.items:[]).map(i=>({...i,sale:s})));}
 function salesStats(f){
  const items=itemsOf(f),qty=items.reduce((a,i)=>a+n(i.qty),0),count=(f.sales||[]).length;
  const byProd=new Map(),byCat=new Map(),byCatProfit=new Map(),byMethod=new Map();
  items.forEach(i=>{const p=prodById(i.productId);const key=String(i.productId||i.name);const rev=n(i.qty)*n(i.unitPrice??i.price);const cost=(i.unitCost===null||i.unitCost===undefined||i.unitCost==='')?null:n(i.qty)*n(i.unitCost);
   const o=byProd.get(key)||{name:i.name||p?.name||'Product',cat:p?mainCat(p):'Other',photo:p?.photo||'',qty:0,rev:0};o.qty+=n(i.qty);o.rev+=rev;byProd.set(key,o);
   const c=p?mainCat(p):'Other';byCat.set(c,(byCat.get(c)||0)+rev);if(cost!==null)byCatProfit.set(c,(byCatProfit.get(c)||0)+rev-cost);});
  (f.sales||[]).forEach(s=>{const m=String(s.method||'Other').replace(/\s*\/\s*OPay/i,'');byMethod.set(m,(byMethod.get(m)||0)+n(s.total));});
  // item prices are before any sale discount, so category money is scaled to match the sales total
  const itemTotal=[...byCat.values()].reduce((a,v)=>a+v,0),scale=itemTotal>0?f.revenue/itemTotal:1;
  [...byCat.keys()].forEach(k=>byCat.set(k,byCat.get(k)*scale));
  return {items,qty,count,avg:count?f.revenue/count:0,top:[...byProd.values()].sort((a,b)=>b.qty-a.qty||b.rev-a.rev),byCat:[...byCat.entries()].filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),byCatProfit:[...byCatProfit.entries()].sort((a,b)=>b[1]-a[1]),byMethod:[...byMethod.entries()].filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1])};
 }
 const change=(cur,prev)=>prev?Math.round((cur-prev)/Math.abs(prev)*1000)/10:null;

 // ---- small parts -----------------------------------------------------------
 // good=true when going up is good (sales, profit); false for costs
 function chip(cur,prev,good=true){const c=change(cur,prev);if(c===null||!isFinite(c))return `<span class="bzr-chg none">Nothing to compare</span>`;const up=c>0,ok=c===0?null:(up===good);return `<span class="bzr-chg ${ok===null?'':ok?'good':'bad'}">${c===0?'':up?'↑ ':'↓ '}${c>0?'+':''}${c}% <small>vs ${prevWord[period]}</small></span>`;}
 const TIC={sales:'cart',exp:'expenses',net:'reports',items:'products'};
 function tile(k,label,value,cls,chipHtml){return `<div class="bzr-tile t-${k}"><span class="bzr-tic">${ic(TIC[k]||k)}</span><small>${label}</small><b class="${cls||''}">${value}</b>${chipHtml||''}</div>`;}
 const head=(icon,t,extra)=>`<div class="bzr-ch"><span class="bzr-chi">${ic(icon)}</span><h3>${t}</h3>${extra||''}</div>`;
 const empty=t=>`<p class="bz3-empty">${t}</p>`;

 // ---- charts (SVG) ------------------------------------------------------------
 const W=320,H=150,L=34,R=8,T=10,B=22;
 function nicestep(x){const p=Math.pow(10,Math.floor(Math.log10(x||1))),m=x/p;return (m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p;}
 function scale(vals){let lo=Math.min(0,...vals),hi=Math.max(0,...vals);if(hi===lo)hi=lo+1;const step=nicestep((hi-lo)/3);hi=Math.ceil(hi/step-1e-9)*step;lo=Math.floor(lo/step+1e-9)*step;const ticks=[];for(let v=lo;v<=hi+step/1e6;v+=step)ticks.push(Math.round(v*100)/100);return {lo,hi,ticks,y:v=>T+(H-T-B)*(1-(v-lo)/(hi-lo))};}
 function axes(s,labels,xAt){
  const cnt=labels.length,every=Math.max(1,Math.ceil(cnt/7));
  const show=i=>i===cnt-1||(i%every===0&&(cnt-1-i)>=every*0.6);
  return s.ticks.map(v=>`<line class="g${v===0?' z':''}" x1="${L}" x2="${W-R}" y1="${s.y(v).toFixed(1)}" y2="${s.y(v).toFixed(1)}"/><text class="ty" x="${L-5}" y="${(s.y(v)+3.5).toFixed(1)}">${compact(v)}</text>`).join('')+
   labels.map((l,i)=>show(i)?`<text class="tx" x="${xAt(i).toFixed(1)}" y="${H-6}">${esc(l)}</text>`:'').join('');
 }
 function bars(pts,opt={}){
  const id=(opt.pre||'c')+(++cid),s=scale(pts.map(p=>p.v)),bw=(W-L-R)/Math.max(1,pts.length),w=Math.max(3,Math.min(22,bw-2)),xAt=i=>L+bw*i+bw/2;
  charts[id]={n:pts.length,x0:L+bw/2,step:bw,tips:pts.map(p=>p.tip)};
  const rects=pts.map((p,i)=>{const y0=s.y(0),y1=s.y(p.v),h=Math.abs(y1-y0);if(!p.v||h<.5)return '';const c=opt.signed?(p.v>=0?GAIN[mode()]:LOSS[mode()]):(opt.color||col(0));const r=Math.min(4,w/2,h),x1=xAt(i)-w/2,x2=xAt(i)+w/2;
   const d=p.v>=0?`M${x1},${y0}V${y1+r}Q${x1},${y1} ${x1+r},${y1}H${x2-r}Q${x2},${y1} ${x2},${y1+r}V${y0}Z`:`M${x1},${y0}V${y1-r}Q${x1},${y1} ${x1+r},${y1}H${x2-r}Q${x2},${y1} ${x2},${y1-r}V${y0}Z`;
   return `<path class="bar${p.v<0?' neg':''}${p.on?' on':''}" style="--d:${(i*0.045).toFixed(3)}s" data-i="${i}" d="${d}" fill="${c}"/>`;}).join('');
  return `<div class="bzr-chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" class="bzr-svg" role="img" aria-label="${esc(opt.label||'Chart')}">${axes(s,pts.map(p=>p.l),xAt)}${rects}<line class="cross" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/></svg><div class="bzr-tip" hidden></div></div>`;
 }
 function lines(series,labels,opt={}){
  const id=(opt.pre||'c')+(++cid),s=scale(series.flatMap(se=>se.vals)),cnt=labels.length,step=(W-L-R-8)/Math.max(1,cnt-1),xAt=i=>cnt===1?(L+W-R)/2:L+4+step*i;
  charts[id]={n:cnt,x0:xAt(0),step:cnt===1?1:step,tips:labels.map((l,i)=>`<b>${esc(opt.tipLabels?.[i]||l)}</b>`+series.map(se=>`<span><i class="sw ${swc(se.color)}"></i>${esc(se.name)}: ${signed(se.vals[i])}</span>`).join(''))};
  const paths=series.map(se=>{const pts=se.vals.map((v,i)=>[xAt(i),s.y(v)]);const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join('');const base=s.y(Math.max(0,s.lo)).toFixed(1);
   const area=se.area&&pts.length>1?`<path d="${d}L${pts[pts.length-1][0].toFixed(1)},${base}L${pts[0][0].toFixed(1)},${base}Z" class="ar" fill="${se.color}" opacity=".13"/>`:'';
   const last=pts[pts.length-1];return area+`<path class="ln" pathLength="1" d="${d}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4" fill="${se.color}" class="ring"/>`;}).join('');
  const legend=series.length>1?`<div class="bzr-legend">${series.map(se=>`<span><i class="sw ${swc(se.color)}"></i>${esc(se.name)}</span>`).join('')}</div>`:'';
  return `${legend}<div class="bzr-chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" class="bzr-svg" role="img" aria-label="${esc(opt.label||'Chart')}">${axes(s,labels,xAt)}${paths}<line class="cross" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/></svg><div class="bzr-tip" hidden></div></div>`;
 }
 function donut(entries,centre,sub){
  const top=entries.slice(0,5),rest=entries.slice(5).reduce((a,e)=>a+e[1],0),list=rest>0?top.concat([['Other',rest,true]]):top;
  const tot=list.reduce((a,e)=>a+e[1],0)||1,R0=50,cx=60,cy=60,sw=16;let a0=-Math.PI/2;
  const colors=list.map((e,i)=>e[2]?OTHER[mode()]:col(i));
  const arc=(v,c)=>{const frac=v/tot;if(frac>=.9999)return `<circle cx="${cx}" cy="${cy}" r="${R0}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;const gap=list.length>1?.035:0,a1=a0+frac*2*Math.PI,st=a0+gap/2,en=a1-gap/2;a0=a1;if(en<=st)return '';const p=a=>[(cx+R0*Math.cos(a)).toFixed(2),(cy+R0*Math.sin(a)).toFixed(2)];const [x1,y1]=p(st),[x2,y2]=p(en);return `<path class="dn" pathLength="1" d="M${x1},${y1}A${R0},${R0} 0 ${en-st>Math.PI?1:0} 1 ${x2},${y2}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;};
  return `<div class="bzr-donut"><div class="bzr-dwrap"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(sub)}">${list.map((e,i)=>arc(e[1],colors[i])).join('')}</svg><span class="bzr-dc"><b>${compact(centre)}</b><small>${esc(sub)}</small></span></div>
   <div class="bzr-dleg">${list.map((e,i)=>`<div><i class="sw ${swc(colors[i])}"></i><span>${esc(e[0])}</span><b>${cash(e[1])}</b><em>${Math.round(e[1]/tot*1000)/10}%</em></div>`).join('')}</div></div>`;
 }
 function hbars(entries,colorFn){const max=Math.max(1,...entries.map(e=>Math.abs(e[1])));return entries.map(([k,v],i)=>`<div class="bzr-hb"><span>${esc(k)}</span><span class="bzr-hbt"><i class="sw ${swc(colorFn?colorFn(v,i):col(i%5))}" style="width:${Math.max(v?3:0,Math.round(Math.abs(v)/max*100))}%"></i></span><b class="${v<0?'loss':''}">${signed(v)}</b></div>`).join('');}
 const histLabel=ww=>period==='yearly'?ww.from.slice(0,4):period==='monthly'?MON[D(ww.from).getMonth()]:period==='weekly'?nice(ww.from):WD[D(ww.from).getDay()];
 const unitWord=()=>period==='daily'?'days':period==='weekly'?'weeks':period==='yearly'?'years':'months';

 // ---- tabs ------------------------------------------------------------------
 function overview(w,f,pf,S,PS){
  const days=chartDays(w),dd=days.map(d=>Q(d));
  return `<div class="bzr-tiles">
    ${tile('sales','Total sales',cash(f.revenue),'',chip(f.revenue,pf.revenue))}
    ${tile('exp','Total expenses',cash(f.expenseTotal),f.expenseTotal?'loss':'',chip(f.expenseTotal,pf.expenseTotal,false))}
    ${tile('net','Net profit',signed(f.businessNet),tone(f.businessNet),chip(f.businessNet,pf.businessNet))}
    ${tile('items','Items sold',S.qty.toLocaleString('en-NG'),'',chip(S.qty,PS.qty))}
   </div>
   <section class="bz3-card">${head('reports','Sales and expenses')}
    ${lines([{name:'Sales',color:col(0),vals:dd.map(x=>x.revenue),area:true},{name:'Expenses',color:col(1),vals:dd.map(x=>x.expenseTotal)}],days.map(dayLabel),{label:'Sales and expenses by day',tipLabels:days.map(tipName)})}
   </section>
   <section class="bz3-card">${head('tag','Sales by category')}${S.byCat.length?donut(S.byCat,f.revenue,'Total sales'):empty('No sales in this period.')}</section>
   <section class="bz3-card">${head('pos','Where the profit came from')}
    ${hbars([['Products',f.salesNet],['POS',f.posNet],['Charging',f.chargingNet]],v=>v<0?LOSS[mode()]:GAIN[mode()])}
    <div class="bzr-line grand ${tone(f.businessNet)}"><span>Net profit</span><b>${signed(f.businessNet)}</b></div>
   </section>`;
 }
 function sales(w,f,pf,S){
  const days=chartDays(w);
  return `<section class="bz3-card">${head('cart','Sales summary',chip(f.revenue,pf.revenue))}
    <div class="bzr-trio"><span><small>Total sales</small><b>${cash(f.revenue)}</b></span><span><small>Items sold</small><b>${S.qty.toLocaleString('en-NG')}</b></span><span><small>Average sale</small><b>${cash(Math.round(S.avg))}</b></span></div>
    <div class="bzr-foot">${S.count} sale${S.count===1?'':'s'} · ${esc(title(period,w).toLowerCase())}</div></section>
   <section class="bz3-card">${head('reports',period==='yearly'?'Sales by month':'Daily sales')}${bars(days.map(d=>{const x=Q(d),c=(x.sales||[]).length;return {l:dayLabel(d),v:x.revenue,on:isNow(d),tip:`<b>${tipName(d)}</b><span>${cash(x.revenue)} · ${c} sale${c===1?'':'s'}</span>`};}),{label:'Sales by day'})}</section>
   <section class="bz3-card">${head('tag','Best-selling products',`<button type="button" class="bz3-link" data-rgo="stock">Stock ${ic('chev')}</button>`)}
    ${S.top.length?`<div class="bzr-top">${S.top.slice(0,5).map((p,i)=>`<div class="bzr-trow"><span class="bzr-rank r${i}">${i+1}</span><span class="bzr-ph">${p.photo?`<img src="${esc(p.photo)}" alt="" loading="lazy">`:ic('products')}</span><span class="bzr-tm"><b>${esc(p.name)}</b><small>${esc(p.cat)}</small></span><span class="bzr-tv"><small>${p.qty} sold</small><b>${cash(p.rev)}</b></span></div>`).join('')}</div>`:empty('No sales in this period.')}</section>
   <section class="bz3-card">${head('tag','Sales by category')}${S.byCat.length?donut(S.byCat,f.revenue,'Total sales'):empty('No sales in this period.')}</section>
   <section class="bz3-card">${head('receipt','How customers paid')}${S.byMethod.length?donut(S.byMethod,f.revenue,'Total sales'):empty('No sales in this period.')}</section>`;
 }
 function service(w,f,pf){
  const days=chartDays(w);
  const hist=[];for(let k=5;k>=0;k--){const ww=win(period,shift(period,ref,-k));hist.push({w:ww,x:P(ww.from,ww.to),on:k===0});}
  const pr=(f.posRecords||[]).length,cr=(f.chargingRecords||[]).length,pe=n(f.bySource.POS),ce=n(f.bySource.Charging);
  return `<section class="bz3-card">${head('pos','POS performance',chip(f.posNet,pf.posNet))}
    <div class="bzr-trio"><span><small>Float gain</small><b class="${tone(f.posGain)}">${signed(f.posGain)}</b></span><span><small>POS expenses</small><b class="${pe?'loss':''}">${pe?'−':''}${cash(pe)}</b></span><span class="hl"><small>POS profit</small><b class="${tone(f.posNet)}">${signed(f.posNet)}</b></span></div>
    ${(()=>{const t=window.BURHAN_POSDAY?.totals?.(f.posRecords)||{};return (t.loss||t.missing||t.check||t.miscalc)?`<div class="bzr-short">${t.loss?`<div class="bzr-line"><span>POS losses (reason known)</span><b class="loss">−${cash(t.loss)}</b></div>`:''}${t.missing?`<div class="bzr-line"><span>Missing money</span><b class="loss">−${cash(t.missing)}</b></div>`:''}${t.miscalc?`<div class="bzr-line"><span>Miscalculated</span><b class="loss">−${cash(t.miscalc)}</b></div>`:''}${t.check?`<div class="bzr-line"><span>Short, still to check</span><b class="loss">−${cash(t.check)}</b></div>`:''}</div>`:'';})()}
    <div class="bzr-sub">Gain or loss each day</div>
    ${bars(days.map(d=>{const x=Q(d),has=(x.posRecords||[]).length>0;return {l:dayLabel(d),v:x.posGain,on:isNow(d),tip:`<b>${tipName(d)}</b><span>${has?signed(x.posGain):'Not closed'}</span>`};}),{signed:true,label:'POS gain or loss by day'})}
    <div class="bzr-foot">${pr} day${pr===1?'':'s'} closed</div></section>
   <section class="bz3-card">${head('charging','Charging performance',chip(f.chargingNet,pf.chargingNet))}
    <div class="bzr-trio"><span><small>Income</small><b class="${f.chargingIncome?'gain':''}">${cash(f.chargingIncome)}</b></span><span><small>Expenses</small><b class="${ce?'loss':''}">${ce?'−':''}${cash(ce)}</b></span><span class="hl"><small>Charging profit</small><b class="${tone(f.chargingNet)}">${signed(f.chargingNet)}</b></span></div>
    <div class="bzr-sub">Income each day</div>
    ${bars(days.map(d=>{const x=Q(d);return {l:dayLabel(d),v:x.chargingIncome,on:isNow(d),tip:`<b>${tipName(d)}</b><span>${cash(x.chargingIncome)}</span>`};}),{color:col(3),label:'Charging income by day'})}
    <div class="bzr-foot">${cr} record${cr===1?'':'s'}</div></section>
   <section class="bz3-card">${head('history',`Last 6 ${unitWord()}`)}
    <div class="bzr-table"><div class="th"><span></span><span>POS</span><span>Charging</span><span>Total</span></div>${hist.slice().reverse().map(h=>`<div class="${h.on?'on':''}"><span>${esc(histLabel(h.w))}</span><b class="${tone(h.x.posNet)}">${signed(h.x.posNet)}</b><b class="${tone(h.x.chargingNet)}">${signed(h.x.chargingNet)}</b><b class="${tone(h.x.posNet+h.x.chargingNet)}">${signed(h.x.posNet+h.x.chargingNet)}</b></div>`).join('')}</div>
    <div class="bzr-btns"><button type="button" data-rgo="posOverview">${ic('pos')}POS records</button><button type="button" data-rgo="chargingOverview">${ic('charging')}Charging records</button></div></section>`;
 }
 function expenses(w,f,pf){
  const days=chartDays(w);
  const cats=Object.entries(f.byCategory||{}).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const months=[];for(let k=5;k>=0;k--){const d=D(ref);d.setDate(1);d.setMonth(d.getMonth()-k);const ww=win('monthly',ymd(d)),x=P(ww.from,ww.to);months.push({l:MON[d.getMonth()],v:x.expenseTotal,on:k===0,tip:`<b>${FULL[d.getMonth()]} ${d.getFullYear()}</b><span>${cash(x.expenseTotal)}</span>`});}
  const recent=(f.operatingExpenses||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,5);
  const label=e=>typeof window.phase51ExpenseLabel==='function'?window.phase51ExpenseLabel(e):(e.name||'Expense');
  return `<section class="bz3-card bzr-big"><span class="bzr-bigic">${ic('expenses')}</span><span class="bzr-bigm"><small>Total expenses</small><b class="${f.expenseTotal?'loss':''}">${cash(f.expenseTotal)}</b>${chip(f.expenseTotal,pf.expenseTotal,false)}</span></section>
   <section class="bz3-card">${head('reports',period==='yearly'?'Spending each month':'Spending each day')}${lines([{name:'Expenses',color:LOSS[mode()],vals:days.map(d=>Q(d).expenseTotal),area:true}],days.map(dayLabel),{label:'Expenses by day',tipLabels:days.map(tipName)})}</section>
   <section class="bz3-card">${head('tag','Spending by type')}${cats.length?donut(cats,f.expenseTotal,'Total spent'):empty('No running costs in this period.')}
    ${f.restockTotal?`<div class="bzr-line sep"><span>Restocking<small>Counted apart, not taken from profit again</small></span><b>${cash(f.restockTotal)}</b></div>`:''}</section>
   <section class="bz3-card">${head('history','Month by month')}${bars(months,{color:LOSS[mode()],label:'Expenses by month'})}</section>
   <section class="bz3-card">${head('receipt','Recent expenses',`<button type="button" class="bz3-link" data-rgo="expenses">All ${ic('chev')}</button>`)}
    ${recent.length?`<div class="bz3-list">${recent.map(e=>`<div class="bz3-row"><span><b>${esc(label(e))}</b><small>${nice(e.date)} · ${esc(e.category||'Other')}</small></span><b class="bz3-amt loss">−${cash(e.amount)}</b></div>`).join('')}</div>`:empty('No running costs in this period.')}</section>`;
 }
 function profit(w,f,pf,S){
  const days=chartDays(w),dd=days.map(d=>Q(d));
  const six=[];for(let k=5;k>=0;k--){const ww=win(period,shift(period,ref,-k)),x=P(ww.from,ww.to);six.push({l:histLabel(ww),v:x.businessNet,on:k===0,tip:`<b>${esc(title(period,ww))}</b><span>${signed(x.businessNet)}</span>`});}
  const margin=f.revenue>0?Math.round(f.grossProfit/f.revenue*1000)/10:null,prodOther=n(f.bySource.Product)+n(f.bySource.Other);
  const plus=v=>(v>0?'+':'')+signed(v);
  return `<div class="bzr-tiles three">
    ${tile('sales','Total sales',cash(f.revenue),'',chip(f.revenue,pf.revenue))}
    ${tile('exp','Total expenses',cash(f.expenseTotal),f.expenseTotal?'loss':'',chip(f.expenseTotal,pf.expenseTotal,false))}
    ${tile('net','Net profit',signed(f.businessNet),tone(f.businessNet),chip(f.businessNet,pf.businessNet))}
   </div>
   ${!f.cogsComplete?`<div class="bzc-alert">${ic('alert')}<span><b>${f.missingCostItems} sold item${f.missingCostItems===1?' has':'s have'} no cost price</b><small>Profit may look higher than it really is. Add the cost price on those products.</small></span></div>`:''}
   <section class="bz3-card">${head('reports',period==='yearly'?'Profit each month':'Profit each day')}${lines([{name:'Sales',color:col(0),vals:dd.map(x=>x.revenue)},{name:'Expenses',color:col(1),vals:dd.map(x=>x.expenseTotal)},{name:'Profit',color:col(2),vals:dd.map(x=>x.businessNet),area:true}],days.map(dayLabel),{label:'Sales, expenses and profit by day',tipLabels:days.map(tipName)})}</section>
   <section class="bz3-card">${head('alert','Profit breakdown')}
    <div class="bzr-line"><span>Sales</span><b>${cash(f.revenue)}</b></div>
    <div class="bzr-line"><span>Cost of the goods sold</span><b class="${f.cogs?'loss':''}">${f.cogs?'−':''}${cash(f.cogs)}</b></div>
    <div class="bzr-line total"><span>Gross profit${margin!==null?`<small>${margin}% of sales</small>`:''}</span><b class="${tone(f.grossProfit)}">${signed(f.grossProfit)}</b></div>
    <div class="bzr-line"><span>Product and other expenses</span><b class="${prodOther?'loss':''}">${prodOther?'−':''}${cash(prodOther)}</b></div>
    <div class="bzr-line"><span>POS profit</span><b class="${tone(f.posNet)}">${plus(f.posNet)}</b></div>
    <div class="bzr-line"><span>Charging profit</span><b class="${tone(f.chargingNet)}">${plus(f.chargingNet)}</b></div>
    <div class="bzr-line grand ${tone(f.businessNet)}"><span>Net profit</span><b>${signed(f.businessNet)}</b></div>
   </section>
   <section class="bz3-card">${head('tag','Gross profit by category')}${S.byCatProfit.length?hbars(S.byCatProfit):empty('No sales with cost prices in this period.')}</section>
   <section class="bz3-card">${head('history',`Net profit, last 6 ${unitWord()}`)}${bars(six,{signed:true,label:'Net profit by period'})}</section>
   <details class="bzr-how"><summary>How profit is worked out</summary><p>Products: sales minus the cost of the goods sold, minus Product and Other expenses. POS: the float gain or loss, minus POS expenses. Charging: income minus Charging expenses. Restocking is shown apart, because the cost of goods sold already counts the stock you sold.</p></details>`;
 }

 // ---- page ------------------------------------------------------------------
 function page(){
  const A=ACC();if(!A)return '<p class="bz3-empty">Reports are loading…</p>';
  cache=new Map();Object.keys(charts).forEach(k=>{if(k[0]==='c')delete charts[k];});
  const w=win(period,ref),pw=win(period,shift(period,ref,-1)),f=P(w.from,w.to),pf=P(pw.from,pw.to);
  const S=salesStats(f),PS=salesStats(pf);
  const canNext=win(period,shift(period,ref,1)).from<=today();
  const body=tab==='sales'?sales(w,f,pf,S):tab==='service'?service(w,f,pf):tab==='expenses'?expenses(w,f,pf):tab==='profit'?profit(w,f,pf,S):overview(w,f,pf,S,PS);
  const range=w.from===w.to?nice(w.from)+' '+D(w.from).getFullYear():`${nice(w.from)} – ${nice(w.to)} ${D(w.to).getFullYear()}`;
  return `<div class="bzr-tabs" role="tablist">${TABS.map(([k,l])=>`<button type="button" role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-rt="${k}">${l}</button>`).join('')}</div>
   <div class="bzr-when"><div class="bzr-periods">${[['daily','Day'],['weekly','Week'],['monthly','Month'],['yearly','Year']].map(([k,l])=>`<button type="button" class="${period===k?'on':''}" data-rp="${k}">${l}</button>`).join('')}</div>
    <div class="bzr-nav"><button type="button" class="bzr-arrow" data-rstep="-1" aria-label="Earlier">${ic('back')}</button><span><b>${esc(title(period,w))}</b><small>${range}</small></span><button type="button" class="bzr-arrow next" data-rstep="1" aria-label="Later" ${canNext?'':'disabled'}>${ic('chev')}</button></div></div>
   <div class="bzr-body">${body}</div>`;
 }
 function mount(){
  const sec=$('summary');if(!sec)return null;
  let box=$('bzRep');
  if(!box){box=document.createElement('div');box.id='bzRep';const hd=sec.querySelector(':scope>.bz3-pagehead');if(hd)hd.insertAdjacentElement('afterend',box);else sec.insertBefore(box,sec.firstChild);sec.classList.add('bzr-on');}
  box.className='bzl bzr bzc bz3';
  return box;
 }
 function sync(){const p=$('reportPeriod'),r=$('reportDate');if(p&&p.value!==period)p.value=period;if(r&&r.value!==ref)r.value=ref;}
 function draw(){
  const box=mount();if(!box)return;
  if(first){const p=$('reportPeriod')?.value,r=$('reportDate')?.value;if(['daily','weekly','monthly'].includes(p))period=p;if(r&&r<=today())ref=r;first=false;}
  const tabsX=box.querySelector('.bzr-tabs')?.scrollLeft||0;
  try{box.innerHTML=page();sync();}catch(e){console.warn('BURHAN reports draw failed',e);box.innerHTML='<p class="bz3-empty">The report could not be drawn. Please reopen Reports.</p>';}
  const tb=box.querySelector('.bzr-tabs');if(tb){tb.scrollLeft=tabsX;const on=tb.querySelector('.on');if(on&&(on.offsetLeft<tb.scrollLeft||on.offsetLeft+on.offsetWidth>tb.scrollLeft+tb.clientWidth))tb.scrollLeft=on.offsetLeft-12;}
 }
 // ---- chart touch: crosshair + tooltip ---------------------------------------
 function point(e){
  const wrap=e.target.closest?.('.bzr-chart');if(!wrap)return;const c=charts[wrap.dataset.chart];if(!c)return;
  const svg=wrap.querySelector('svg'),r=svg.getBoundingClientRect();if(!r.width)return;const x=(e.clientX-r.left)/r.width*W;
  const i=Math.max(0,Math.min(c.n-1,Math.round((x-c.x0)/c.step))),cx=c.x0+c.step*i;
  const cross=svg.querySelector('.cross');cross.setAttribute('x1',cx);cross.setAttribute('x2',cx);cross.style.display='';
  svg.querySelectorAll('.bar').forEach(b=>b.classList.toggle('hot',Number(b.dataset.i)===i));
  const tip=wrap.querySelector('.bzr-tip');tip.innerHTML=c.tips[i]||'';tip.hidden=false;
  const px=cx/W*r.width;tip.style.left=Math.max(0,Math.min(r.width-tip.offsetWidth,px-tip.offsetWidth/2))+'px';
 }
 function clearTips(except){document.querySelectorAll('.bzr-chart').forEach(w=>{if(w===except)return;w.querySelector('.bzr-tip').hidden=true;const c=w.querySelector('.cross');if(c)c.style.display='none';w.querySelectorAll('.bar.hot').forEach(b=>b.classList.remove('hot'));});}
 function onClick(e){
  if(!e.target.closest('#bzRep')){const ch=e.target.closest?.('.bzr-chart');clearTips(ch);if(ch)point(e);return;}
  const t=e.target.closest('[data-rt]');if(t){tab=t.dataset.rt;draw();return;}
  const p=e.target.closest('[data-rp]');if(p){period=p.dataset.rp;draw();return;}
  const s=e.target.closest('[data-rstep]');if(s&&!s.disabled){ref=shift(period,ref,Number(s.dataset.rstep));if(ref>today())ref=today();draw();return;}
  const g=e.target.closest('[data-rgo]');if(g){const k=g.dataset.rgo;if(k==='stock'&&window.BURHAN_HOME?.openStock)window.BURHAN_HOME.openStock();else if(window.BURHAN_LUX?.go&&['posOverview','chargingOverview'].includes(k))window.BURHAN_LUX.go(k);else window.showTab?.(k);return;}
  const ch=e.target.closest('.bzr-chart');clearTips(ch);if(ch)point(e);
 }
 function hook(){
  if(typeof window.showTab==='function'&&!window.showTab.__bzr4){const o=window.showTab;const w=function(id){const r=o.apply(this,arguments);if(id==='summary')setTimeout(draw,0);return r;};w.__bzr4=true;Object.keys(o).forEach(k=>{try{w[k]=o[k];}catch(e){}});window.showTab=w;}
 }
 function start(){
  hook();document.addEventListener('click',onClick);
  document.addEventListener('pointermove',e=>{if(e.target.closest?.('.bzr-chart')&&(e.pointerType==='mouse'||e.buttons))point(e);},{passive:true});
  new MutationObserver(()=>{if($('bzRep')&&!$('summary')?.classList.contains('hidden'))draw();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-bz-theme']});
  if($('summary')&&!$('summary').classList.contains('hidden'))draw();
  setTimeout(hook,800);
 }
 // shared with the POS, Charging and Products pages (ids start with b, kept apart from Reports)
 window.BURHAN_CHARTS={bars:(pts,opt={})=>bars(pts,Object.assign({pre:'b'},opt)),lines:(se,l,opt={})=>lines(se,l,Object.assign({pre:'b'},opt)),drop:()=>Object.keys(charts).forEach(k=>{if(k[0]==='b'&&!document.querySelector(`.bzr-chart[data-chart="${k}"]`))delete charts[k];})};
 window.BURHAN_REPORTS_V3=window.BURHAN_REPORTS_V4={run:draw,draw,open:t=>{if(t)tab=t;draw();},_test:{win,shift,salesStats:()=>{const w=win(period,ref);return salesStats(P(w.from,w.to));}}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
