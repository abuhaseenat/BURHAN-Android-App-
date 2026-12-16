/* BURHAN Activity history: one page with everything that happened in the business.
 * Read-only. It reads sales, expenses, credit payments, POS and charging days, Money Lent
 * and stock history, and opens the app's own detail windows when you tap a row.
 */
(function(){
 'use strict';
 if(window.BURHAN_ACTIVITY)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>'₦'+Math.round(Math.abs(n(v))).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||{};
 const staff=()=>acc().role==='staff';
 const can=(...k)=>!staff()||k.some(x=>acc().permissions?.[x]===true);
 const ymd=d=>{const x=new Date(d);return isNaN(x)?'':`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;};
 const dkey=v=>{const s=String(v||'');return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:ymd(s);};
 const when=v=>{const s=String(v||'');const d=new Date(/^\d{4}-\d{2}-\d{2}$/.test(s)?s+'T12:00:00':s);if(isNaN(d))return '';const day=d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});return /^\d{4}-\d{2}-\d{2}$/.test(s)?day:day+', '+d.toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true});};

 const KINDS=[['all','All activities'],['sale','Sales'],['expense','Expenses'],['credit','Credit payments'],['pos','POS'],['charging','Charging'],['loan','Money Lent'],['stock','Stock']];
 const STYLE={sale:['cart','gain'],expense:['expenses','loss'],credit:['credit','gain'],pos:['pos',''],charging:['charging','gain'],loan:['lending',''],stock:['inventory','info']};
 let kind='all',from='',to='',q='';

 function entries(){
  const d=DB(),out=[];
  if(can('sales.read','sales.create'))(d.sales||[]).forEach(s=>out.push({k:'sale',t:s.cancelled?`Sale cancelled · ${s.receiptNo||s.id}`:`Sale · ${s.customer||'Walk-in'}`,sub:(s.items||[]).map(x=>x.name).slice(0,2).join(', '),d:s.date,a:s.cancelled?0:n(s.total),sign:s.cancelled?'':'+',open:()=>window.showReceiptModal?.(s.id),q:[s.receiptNo,s.customer,s.phone,(s.items||[]).map(x=>x.name).join(' ')].join(' ')}));
  if(can('expenses.read','expenses.write'))(d.expenses||[]).forEach(e=>out.push({k:'expense',t:`Expense · ${e.name||e.category||'Expense'}`,sub:e.category||'',d:e.date,a:n(e.amount),sign:'−',open:()=>{window.showTab?.('expenses');setTimeout(()=>window.phase51ExpenseDetails?.(e.id),150);},q:[e.name,e.category,e.description].join(' ')}));
  if(can('debts.read','debts.write'))(d.debts||[]).forEach(x=>(x.payments||[]).forEach(p=>out.push({k:'credit',t:`Credit payment · ${x.customer||'Customer'}`,sub:p.method||'',d:p.date,a:n(p.amount),sign:'+',open:()=>window.BURHAN_CREDIT?.open?.(),q:[x.customer,x.phone].join(' ')})));
  if(can('pos.read','pos.write'))(d.posRecords||[]).forEach(r=>{const has=r.closing!==null&&r.closing!==undefined&&r.closing!=='';const g=has?n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn):null;out.push({k:'pos',t:has?'POS day closed':'POS day opened',sub:has?(staff()?'':`${g<0?'Loss':'Gain'} ${cash(g)}`):`Opening ${cash(r.opening)}`,d:r.date,a:staff()||!has?n(has?r.closing:r.opening):g,sign:staff()||!has?'':g<0?'−':'+',cls:!staff()&&has?(g<0?'loss':'gain'):'',open:()=>window.BURHAN_HOME?._record?.('pos',dkey(r.date)),q:'pos'});});
  if(can('charging.read','charging.write'))(d.chargingRecords||[]).forEach(r=>out.push({k:'charging',t:'Charging income',sub:r.notes||'',d:r.date,a:n(r.income),sign:'+',open:()=>window.BURHAN_HOME?._record?.('charging',dkey(r.date)),q:'charging '+(r.notes||'')}));
  const ml=d.moneyLent;
  if(!staff()&&ml){const nm=id=>(ml.borrowers||[]).find(b=>b.id===id)?.name||'Person';const person=id=>()=>{window.showTab?.('moneyLent');setTimeout(()=>window.ML?.borrowerDetail?.(id),180);};
   (ml.loans||[]).forEach(l=>out.push({k:'loan',t:`Lent to ${nm(l.borrowerId)}`,sub:l.note||'',d:l.date,a:n(l.amount),sign:'−',cls:'loss',open:person(l.borrowerId),q:nm(l.borrowerId)}));
   (ml.repayments||[]).forEach(r=>out.push({k:'loan',t:`Loan repayment · ${nm(r.borrowerId)}`,sub:'',d:r.date,a:n(r.received),sign:'+',cls:'gain',open:person(r.borrowerId),q:nm(r.borrowerId)}));
   (ml.fundsHeld||[]).forEach(f=>out.push({k:'loan',t:`Keeping money for ${nm(f.borrowerId)}`,sub:f.note||'',d:f.date,a:n(f.amount),sign:'',open:person(f.borrowerId),q:nm(f.borrowerId)}));}
  if(can('products.read','products.write'))(d.history||[]).forEach(h=>{if(!/restock|adjust|deleted|restored|count/i.test(h.type||''))return;const isExp=/expense/i.test(h.type);out.push({k:isExp?'expense':'stock',t:`${h.type}${h.product?' · '+h.product:''}`,sub:h.note?String(h.note).split(';')[0]:'',d:h.date,a:isExp?n(h.cost):n(h.qty),unit:isExp?'':' pcs',sign:isExp?'':n(h.qty)>0?'+':n(h.qty)<0?'−':'',cls:isExp?'':'info',open:()=>h.productId&&window.openItemInfo?.(h.productId,'details'),q:[h.product,h.type,h.note].join(' ')});});
  return out.filter(e=>e.d).sort((a,b)=>String(b.d).localeCompare(String(a.d)));
 }
 function filtered(all){
  const qq=q.trim().toLowerCase();
  return all.filter(e=>(kind==='all'||e.k===kind)&&(!from||dkey(e.d)>=from)&&(!to||dkey(e.d)<=to)&&(!qq||(e.t+' '+e.sub+' '+(e.q||'')).toLowerCase().includes(qq)));
 }
 let rows=[];
 function view(){
  let sec=$('bzActivity');if(sec)return sec;
  sec=document.createElement('section');sec.id='bzActivity';sec.className='view hidden bzo-page';
  const main=document.querySelector('main'),foot=main?.querySelector(':scope>.foot');if(foot)main.insertBefore(sec,foot);else (main||document.body).appendChild(sec);
  sec.addEventListener('click',e=>{
   const r=e.target.closest('[data-ai]');if(r){const x=rows[+r.dataset.ai];if(x?.open)x.open();return;}
   const t=e.target.closest('[data-ak]');if(t){kind=t.dataset.ak;draw();return;}
   const more=e.target.closest('[data-amore]');if(more){limit+=60;list();}
  });
  sec.addEventListener('input',e=>{if(e.target.id==='bzaSearch'){q=e.target.value;list();}});
  sec.addEventListener('change',e=>{if(e.target.id==='bzaKind'){kind=e.target.value;draw();}if(e.target.id==='bzaFrom'){from=e.target.value;draw();}if(e.target.id==='bzaTo'){to=e.target.value;draw();}});
  return sec;
 }
 let limit=60;
 function draw(){
  const sec=view(),all=entries(),f=filtered(all);
  const count=k=>f.filter(e=>e.k===k).length;
  const tiles=[['sale','Sales'],['expense','Expenses'],['loan','Loans'],['charging','Charging']].filter(([k])=>all.some(e=>e.k===k));
  sec.innerHTML=`<div class="bzo-top bza-top"><span class="bza-hico">${ic('history')}</span><div><h2>Activity history</h2><p>Everything recorded in the business.</p></div></div>
   <div class="bza-filters">
    <label class="bza-sel"><select id="bzaKind" aria-label="Type of activity">${KINDS.filter(([k])=>k==='all'||all.some(e=>e.k===k)).map(([k,l])=>`<option value="${k}" ${kind===k?'selected':''}>${l}</option>`).join('')}</select></label>
    <div class="bza-dates"><input type="date" id="bzaFrom" value="${esc(from)}" aria-label="From date"><span>–</span><input type="date" id="bzaTo" value="${esc(to)}" aria-label="To date"></div>
   </div>
   ${tiles.length?`<div class="bza-tiles">${tiles.map(([k,l])=>`<button type="button" class="bza-tile ${k} ${kind===k?'on':''}" data-ak="${kind===k?'all':k}"><span>${ic(STYLE[k][0])}</span><b>${count(k)}</b><small>${l}</small></button>`).join('')}</div>`:''}
   <label class="bzo-search">${ic('search')}<input id="bzaSearch" type="search" placeholder="Search activity…" value="${esc(q)}" autocomplete="off"></label>
   <div id="bzaList"></div>`;
  limit=60;list(f);
 }
 function list(pre){
  const box=$('bzaList');if(!box)return;const f=pre||filtered(entries());rows=f.slice(0,limit);
  box.innerHTML=rows.length?rows.map((e,i)=>{const [icon,tone]=STYLE[e.k];const cls=e.cls!==undefined?e.cls:tone;return `<button type="button" class="bza-row" data-ai="${i}"><span class="bza-ic ${e.k}">${ic(icon)}</span><span class="bza-m"><b>${esc(e.t)}</b><small>${ic('clock')}${esc(when(e.d))}${e.sub?' · '+esc(e.sub):''}</small></span><strong class="bza-amt ${cls}">${e.a?`${e.sign||''}${e.unit?Math.abs(n(e.a))+e.unit:cash(e.a)}`:''}</strong><i>${ic('chev')}</i></button>`;}).join('')+(f.length>limit?`<button type="button" class="bza-more" data-amore>Show more (${f.length-limit})</button>`:'')
   :`<div class="bzo-empty">${ic('history')}<b>No activity found</b><small>Try another type, date or search.</small></div>`;
 }
 function open(k){if(k)kind=k;view();draw();window.showTab?.('bzActivity');window.scrollTo({top:0,behavior:'instant'});}
 window.BURHAN_ACTIVITY={open,entries,_test:{filtered}};
 window.BURHAN_V3_NAV=Object.assign(window.BURHAN_V3_NAV||{},{history:()=>open()});
})();
