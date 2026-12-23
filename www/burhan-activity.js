/* BURHAN Activity history: shown on Home, with everything that happened in the business.
 * (Owner, APK 384: no separate page. Filters, search, dates, staff filter.)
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
  if(can('sales.read','sales.create'))(d.sales||[]).forEach(s=>out.push(who(s,{k:'sale',t:s.cancelled?`Sale cancelled · ${s.receiptNo||s.id}`:`Sale · ${s.customer||'Walk-in'}`,sub:(s.items||[]).map(x=>x.name).slice(0,2).join(', '),d:s.date,a:s.cancelled?0:n(s.total),sign:s.cancelled?'':'+',open:()=>window.showReceiptModal?.(s.id),q:[s.receiptNo,s.customer,s.phone,(s.items||[]).map(x=>x.name).join(' ')].join(' ')})));
  if(can('expenses.read','expenses.write'))(d.expenses||[]).forEach(e=>out.push(who(e,{k:'expense',t:`Expense · ${e.name||e.category||'Expense'}`,sub:e.category||'',d:e.date,a:n(e.amount),sign:'−',open:()=>{window.showTab?.('expenses');setTimeout(()=>window.phase51ExpenseDetails?.(e.id),150);},q:[e.name,e.category,e.description].join(' ')})));
  if(can('debts.read','debts.write'))(d.debts||[]).forEach(x=>(x.payments||[]).forEach(p=>out.push(who(p,{k:'credit',t:`Credit payment · ${x.customer||'Customer'}`,sub:p.method||'',d:p.date,a:n(p.amount),sign:'+',open:()=>window.BURHAN_CREDIT?.open?.(),q:[x.customer,x.phone].join(' ')}))));
  if(can('pos.read','pos.write'))(d.posRecords||[]).forEach(r=>{const has=r.closing!==null&&r.closing!==undefined&&r.closing!=='';const g=has?(typeof window.posResult==='function'?n(window.posResult(r)):n(r.closing)-n(r.opening)-n(r.added)+n(r.withdrawn)):null;out.push(who(r,{k:'pos',t:has?'POS day closed':'POS day opened',sub:has?(staff()?'':`${g<0?(window.BURHAN_POSDAY?.label(r.missingStatus)||'Loss'):'Gain'} ${cash(g)}`):`Opening ${cash(r.opening)}`,d:r.date,a:staff()||!has?n(has?r.closing:r.opening):g,sign:staff()||!has?'':g<0?'−':'+',cls:!staff()&&has?(g<0?'loss':'gain'):'',open:()=>window.BURHAN_HOME?._record?.('pos',dkey(r.date)),q:'pos'}));});
  if(can('charging.read','charging.write'))(d.chargingRecords||[]).forEach(r=>out.push(who(r,{k:'charging',t:'Charging income',sub:r.notes||'',d:r.date,a:n(r.income),sign:'+',open:()=>window.BURHAN_HOME?._record?.('charging',dkey(r.date)),q:'charging '+(r.notes||'')})));
  const ml=d.moneyLent;
  if(!staff()&&ml){const nm=id=>(ml.borrowers||[]).find(b=>b.id===id)?.name||'Person';const person=id=>()=>{window.showTab?.('moneyLent');setTimeout(()=>window.ML?.borrowerDetail?.(id),180);};
   (ml.loans||[]).forEach(l=>out.push(who(l,{k:'loan',t:`Lent to ${nm(l.borrowerId)}`,sub:l.note||'',d:l.date,a:n(l.amount),sign:'−',cls:'loss',open:person(l.borrowerId),q:nm(l.borrowerId)})));
   (ml.repayments||[]).forEach(r=>out.push(who(r,{k:'loan',t:`Loan repayment · ${nm(r.borrowerId)}`,sub:'',d:r.date,a:n(r.received),sign:'+',cls:'gain',open:person(r.borrowerId),q:nm(r.borrowerId)})));
   (ml.fundsHeld||[]).forEach(f=>out.push(who(f,{k:'loan',t:`Keeping money for ${nm(f.borrowerId)}`,sub:f.note||'',d:f.date,a:n(f.amount),sign:'',open:person(f.borrowerId),q:nm(f.borrowerId)})));}
  if(can('products.read','products.write'))(d.history||[]).forEach(h=>{if(!h.type||/^sale/i.test(h.type))return;const isExp=/expense/i.test(h.type);out.push(who(h,{k:isExp?'expense':'stock',t:`${h.type}${h.product?' · '+h.product:''}`,sub:h.note?String(h.note).split(';')[0]:'',d:h.date,a:isExp?n(h.cost):n(h.qty),unit:isExp?'':' pcs',sign:isExp?'':n(h.qty)>0?'+':n(h.qty)<0?'−':'',cls:isExp?'':'info',open:()=>h.productId&&window.openItemInfo?.(h.productId,'details'),q:[h.product,h.type,h.note].join(' ')}));});
  return out.filter(e=>e.d).sort((a,b)=>String(b.d).localeCompare(String(a.d)));
 }
 function who(rec,e){if(rec){e.by=String(rec.performedBy||'').trim()||(rec.performedByRole==='owner'?'Owner':rec.performedByRole==='staff'?'Staff':'');e.role=rec.performedByRole||'';}return e;
 }
 function filtered(all){
  const qq=q.trim().toLowerCase(),bb=String(by||'').toLowerCase();
  return all.filter(e=>(kind==='all'||e.k===kind)&&(!from||dkey(e.d)>=from)&&(!to||dkey(e.d)<=to)
   &&(!bb||(bb==='@staff'?e.role==='staff':String(e.by||'').toLowerCase()===bb))
   &&(!qq||(e.t+' '+e.sub+' '+(e.q||'')+' '+(e.by||'')).toLowerCase().includes(qq)));
 }
 /* ---------- on Home: the activity history itself (no separate page) ---------- */
 const CAL='<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
 let rows=[],limit=10,showDates=false,by='',lastHtml='';
 const dayName=k=>{const t=ymd(new Date()),y=ymd(new Date(Date.now()-864e5));if(k===t)return 'Today';if(k===y)return 'Yesterday';const d=new Date(k+'T12:00:00');return isNaN(d)?k:d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:d.getFullYear()===new Date().getFullYear()?undefined:'numeric'});};
 const timeOf=v=>{const s=String(v||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return '';const d=new Date(s);return isNaN(d)?'':d.toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true});};
 function host(){
  const home=$('home');if(!home)return null;
  let sec=$('bzAct');
  if(!sec){
   sec=document.createElement('section');sec.id='bzAct';sec.className='bza-home';
   sec.addEventListener('click',onClick);
   sec.addEventListener('input',e=>{if(e.target.id==='bzaSearch'){q=e.target.value;limit=10;list();}});
   sec.addEventListener('change',e=>{if(e.target.id==='bzaFrom'){from=e.target.value;limit=10;draw(true);}if(e.target.id==='bzaTo'){to=e.target.value;limit=10;draw(true);}});
  }
  // right after the new Home, before the old dashboard parts
  const after=$('bzHome');
  if(after&&after.parentElement===home){if(after.nextElementSibling!==sec)after.after(sec);}else if(!sec.isConnected)home.prepend(sec);
  // the old "General Activity History" panel did the same job: it is replaced by this one
  const old=$('generalActivity')?.closest('.panel');if(old&&!old.classList.contains('bza-old'))old.classList.add('bza-old');
  return sec;
 }
 function onClick(e){
  const r=e.target.closest('[data-ai]');if(r){const x=rows[+r.dataset.ai];if(x?.open){try{navigator.vibrate?.(5);}catch(err){}x.open();}return;}
  const t=e.target.closest('[data-ak]');if(t){kind=t.dataset.ak;limit=10;draw(true);return;}
  if(e.target.closest('[data-adates]')){showDates=!showDates;draw(true);return;}
  if(e.target.closest('[data-aclear]')){from='';to='';q='';by='';kind='all';showDates=false;limit=10;draw(true);return;}
  if(e.target.closest('[data-aby]')){by='';limit=10;draw(true);return;}
  if(e.target.closest('[data-amore]')){limit+=30;list();}
 }
 function draw(force){
  const sec=host();if(!sec)return;
  const all=entries(),present=KINDS.filter(([k])=>k==='all'||all.some(e=>e.k===k));
  if(!present.some(([k])=>k===kind))kind='all';
  const dateTxt=from||to?`${from?dayName(from):'Start'} – ${to?dayName(to):'Today'}`:'Any date';
  const byTxt=by?(by==='@staff'?'All staff':by):'';
  const head=`<div class="bza-hd"><h3>Activity</h3><button type="button" class="bza-datebtn ${from||to?'on':''}" data-adates aria-expanded="${showDates}">${CAL}${esc(dateTxt)}</button></div>
   <div class="bza-tabs" role="tablist">${present.map(([k,l])=>`<button type="button" role="tab" data-ak="${k}" class="${kind===k?'on':''}" aria-selected="${kind===k}">${k==='all'?'All':l}</button>`).join('')}</div>
   ${showDates?`<div class="bza-dates"><label><small>From</small><input type="date" id="bzaFrom" value="${esc(from)}"></label><label><small>To</small><input type="date" id="bzaTo" value="${esc(to)}"></label></div>`:''}
   <div class="bza-tools"><label class="bzo-search">${ic('search')}<input id="bzaSearch" type="search" placeholder="Search activity…" value="${esc(q)}" autocomplete="off"></label>${from||to||q||by||kind!=='all'?`<button type="button" class="bza-clear" data-aclear>Clear</button>`:''}</div>
   ${byTxt?`<button type="button" class="bza-by" data-aby>${ic('staff')}Saved by <b>${esc(byTxt)}</b><span aria-label="Remove">✕</span></button>`:''}
   <div id="bzaList" class="bza-list"></div>`;
  if(force||sec.__head!==head){
   const keep=document.activeElement?.id==='bzaSearch',pos=keep?document.activeElement.selectionStart:0;
   sec.innerHTML=head;sec.__head=head;lastHtml='';
   if(keep){const i=$('bzaSearch');i.focus();try{i.setSelectionRange(pos,pos);}catch(err){}}
  }
  list();
 }
 function list(){
  const box=$('bzaList');if(!box)return;const f=filtered(entries());rows=f.slice(0,limit);
  let html='',day='';
  rows.forEach((e,i)=>{const k=dkey(e.d);if(k!==day){day=k;html+=`<div class="bza-day">${esc(dayName(k))}</div>`;}
   const [icon,tone]=STYLE[e.k];const cls=e.cls!==undefined?e.cls:tone;const tm=timeOf(e.d);
   html+=`<button type="button" class="bza-row" data-ai="${i}"><span class="bza-ic ${e.k}">${ic(icon)}</span><span class="bza-m"><b>${esc(e.t)}</b><small>${[tm,e.sub,e.by&&(by||staff()===false)?'by '+e.by:''].filter(Boolean).map(esc).join(' · ')}</small></span><strong class="bza-amt ${cls}">${e.a?`${e.sign||''}${e.unit?Math.abs(n(e.a))+e.unit:cash(e.a)}`:''}</strong><i>${ic('chev')}</i></button>`;});
  if(f.length>limit)html+=`<button type="button" class="bza-more" data-amore>Show more · ${f.length-limit} left</button>`;
  if(!rows.length)html=`<div class="bzo-empty">${ic('history')}<b>No activity found</b><small>${q||from||to||by||kind!=='all'?'Try another type, date or search.':'Sales, expenses and records appear here.'}</small></div>`;
  // new rows fade in once; coming back to the page must not fade them in again (looked like a flicker)
  if(html!==lastHtml){box.innerHTML=html;lastHtml=html;box.classList.remove('bza-shown');clearTimeout(box.__st);box.__st=setTimeout(()=>box.classList.add('bza-shown'),400);}
 }
 // open = show it on Home with a filter (from search, staff window, "history" links)
 function open(k,opts){
  if(k)kind=k;else kind='all';
  by=opts?.by||'';q='';from=opts?.from||'';to=opts?.to||'';showDates=!!(from||to);limit=10;
  const go=()=>{draw(true);const sec=$('bzAct');if(sec){const top=sec.getBoundingClientRect().top+window.scrollY-84;window.scrollTo({top,behavior:'smooth'});}};
  if($('home')?.classList.contains('hidden')){const prev=document.querySelector('main .view:not(.hidden)')?.id;if(window.BURHAN_LUX?.go)window.BURHAN_LUX.go('home');else window.showTab?.('home');window.BURHAN_NAV_REMEMBER?.(prev);setTimeout(go,60);}else go();
 }
 function refresh(){if(!$('home')||$('home').classList.contains('hidden'))return;try{draw(false);}catch(e){console.warn('BURHAN activity',e);}}
 window.BURHAN_ACTIVITY={open,entries,refresh,_test:{filtered,setBy:v=>{by=v;}}};
 window.BURHAN_V3_NAV=Object.assign(window.BURHAN_V3_NAV||{},{history:()=>open()});
})();
