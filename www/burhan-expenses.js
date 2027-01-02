/* BURHAN Stage 3d: Expenses, rebuilt.
 * New Overview, Add and History screens. The add/edit screen is a new face on
 * the app's own #expenseForm: on Save the values are copied into that form and
 * its submit runs saveExpense(), so the date/amount checks, the "not more than
 * the available balance" rule, the actor stamp and the sync all stay as before.
 * Edit uses editExpense(), delete uses deleteExpense() (reason required) and a
 * tap opens phase51ExpenseDetails(), all unchanged.
 */
(function(){
 'use strict';
 if(window.BURHAN_EXPENSES_V3)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?Math.round((x+Number.EPSILON)*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const nice=s=>{const d=new Date(String(s||'').slice(0,10)+'T12:00:00');if(isNaN(d))return esc(s||'');const k=ymd(d),t=ymd(new Date()),y=ymd(new Date(Date.now()-864e5));return k===t?'Today':k===y?'Yesterday':`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;};
 const acc=()=>window.BURHAN_ACCESS||{};
 const staff=()=>acc().role==='staff';
 const perm=k=>!staff()||acc().permissions?.[k]===true;
 const isRestock=e=>typeof window.phase51IsRestockExpense==='function'?window.phase51IsRestockExpense(e):/restock/i.test(String(e?.name||''));
 const label=e=>typeof window.phase51ExpenseLabel==='function'?window.phase51ExpenseLabel(e):(e?.name||'Expense');
 const normSrc=v=>typeof window.phase51NormalizeExpenseSource==='function'?window.phase51NormalizeExpenseSource(v):(v||'Other');
 const list=()=>Array.isArray(DB().expenses)?DB().expenses:[];
 const SRC=[['POS','POS Float','pos'],['Charging','Charging','charging'],['Product','Product money','products'],['Other','Other money','']];
 const srcName=k=>(SRC.find(s=>s[0]===k)||[k,k])[1];
 const avail=k=>{const s=SRC.find(x=>x[0]===k);if(!s||!s[2]||typeof window.BURHAN_financeBalance!=='function')return null;return n(window.BURHAN_spendable?window.BURHAN_spendable(s[2]):window.BURHAN_financeBalance(s[2]));};
 // small category pictures (stroke icons)
 const P={
  electricity:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  transportation:'<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  maintenance:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  packaging:'<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9"/>',
  supplies:'<path d="M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0"/>',
  food:'<path d="M5 3v8a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"/>',
  personal:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  rent:'<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  restock:'<path d="M4 4h4l2 12h9l2-8H8"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/>',
  other:'<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'
 };
 const catKey=c=>{const s=String(c||'').toLowerCase();return /electric|light|power|fuel|diesel|gen/.test(s)?'electricity':/transport|transp|delivery|fare/.test(s)?'transportation':/mainten|repair/.test(s)?'maintenance':/pack/.test(s)?'packaging':/suppl/.test(s)?'supplies':/food/.test(s)?'food':/rent/.test(s)?'rent':/personal|self|family|house/.test(s)?'personal':/restock|stock/.test(s)?'restock':'other';};
 const catIc=(c,e)=>{const k=e&&isRestock(e)?'restock':catKey(c);return `<span class="bze-cat c-${k}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[k]}</svg></span>`;};
 const cats=()=>{const s=$('expenseCategory');const o=s?[...s.options].map(x=>x.value||x.textContent):[];return o.length?o:['Food','Electricity','Transportation','Shop maintenance','Packaging','Business supplies','Rent','Personal','Other'];};

 let tab='overview',srcFilter='all',q='',busy=false,drawing=false;
 const blank=()=>({id:'',date:ymd(new Date()),name:'',cat:cats()[0],src:'POS',amt:'',desc:''});
 let f=blank();

 // ---- overview ----------------------------------------------------------
 function overview(){
  const all=list(),T=ymd(new Date()),mo=T.slice(0,7);
  const pd=new Date();pd.setDate(1);pd.setMonth(pd.getMonth()-1);const pm=ymd(pd).slice(0,7);
  const ops=e=>!isRestock(e);
  const inM=(m)=>all.filter(e=>String(e.date||'').slice(0,7)===m);
  const cur=inM(mo).filter(ops),prev=inM(pm).filter(ops);
  // compare with the same days of last month, so the 15th is matched with the 15th
  const dom=Number(T.slice(8,10));
  const prevSame=prev.filter(e=>Number(String(e.date).slice(8,10))<=dom);
  const sum=a=>a.reduce((s,e)=>s+n(e.amount),0);
  const curSum=sum(cur),prevSum=sum(prevSame),today=sum(all.filter(e=>String(e.date||'').slice(0,10)===T&&ops(e)));
  const restock=sum(inM(mo).filter(isRestock));
  const diff=curSum-prevSum;const pct=prevSum>0?Math.round(Math.abs(diff)/prevSum*100):null;
  const bySrc={POS:0,Charging:0,Product:0,Other:0};cur.forEach(e=>{const k=normSrc(e.source);bySrc[k]=(bySrc[k]||0)+n(e.amount);});
  const byCat={};cur.forEach(e=>{const k=e.category||'Other';byCat[k]=(byCat[k]||0)+n(e.amount);});
  const catRows=Object.entries(byCat).sort((a,b)=>b[1]-a[1]);const maxCat=Math.max(1,...catRows.map(r=>r[1]));
  const recent=all.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,5);
  const monthName=new Date().toLocaleDateString('en-NG',{month:'long'});
  return `<section class="bz3-hero bze-hero">
    <div class="bz3-hero-top"><span class="bz3-kicker">SPENT IN ${esc(monthName.toUpperCase())}</span>${pct!==null&&curSum>0?`<span class="bze-trend ${diff>0?'up':'down'}">${diff>0?'▲':'▼'} ${pct}% vs last month</span>`:''}</div>
    <strong class="bz3-big">${cash(curSum)}</strong>
    <small class="bz3-sub">${prevSum>0?`Same days last month: ${cash(prevSum)}`:'Running costs only. Restocking is counted apart.'}</small>
    <div class="bz3-split"><span><small>Last month</small><b>${cash(sum(prev))}</b></span><span><small>This year</small><b>${cash(sum(all.filter(e=>String(e.date||'').slice(0,4)===T.slice(0,4)&&ops(e))))}</b></span><span><small>Today</small><b>${cash(today)}</b></span></div>
    ${restock>0?`<small class="bze-restock">Restocking this month: <b>${cash(restock)}</b> · kept apart from running costs</small>`:''}
   </section>
   ${perm('expenses.write')?`<button type="button" class="bze-addbig" data-etab="new">${ic('plus')}<span><b>Add an expense</b><small>Light, transport, rent, food and more</small></span>${ic('chev')}</button>`:''}
   <section class="bz3-card"><div class="bz3-head"><h3>Paid from</h3><small>This month</small></div>
    <div class="bze-srcs">${SRC.map(([k,l])=>`<button type="button" class="bze-src" data-srcf="${k}"><small>${esc(l)}</small><b class="${bySrc[k]>0?'loss':''}">${cash(bySrc[k]||0)}</b></button>`).join('')}</div>
   </section>
   <section class="bz3-card"><div class="bz3-head"><h3>Where the money went</h3><small>This month</small></div>
    ${catRows.length?catRows.map(([c,v])=>`<div class="bze-crow">${catIc(c)}<span class="bze-cmain"><span><b>${esc(c)}</b><b>${cash(v)}</b></span><span class="bzl-sbar"><i style="width:${Math.round(v/maxCat*100)}%"></i></span></span></div>`).join(''):`<p class="bz3-empty">No running costs this month.</p>`}
   </section>
   <section class="bz3-card"><div class="bz3-head"><h3>Recent</h3><button type="button" class="bz3-link" data-etab="history">All ${ic('chev')}</button></div>
    ${recent.length?`<div class="bz3-list">${recent.map(row).join('')}</div>`:`<p class="bz3-empty">No expenses recorded yet.</p>`}
   </section>`;
 }
 function row(e){
  return `<button type="button" class="bze-row" data-eid="${esc(e.id)}">${catIc(e.category,e)}<span class="bze-rmain"><b>${esc(label(e))}</b><small>${nice(e.date)} · ${esc(isRestock(e)?'Restocking':e.category||'Other')} · ${esc(srcName(normSrc(e.source)))}</small></span><b class="bze-amt">−${cash(e.amount)}</b></button>`;
 }

 // ---- add / edit --------------------------------------------------------
 function form(){
  const editing=!!f.id;
  const recentNames=[];if(!editing)list().filter(e=>!isRestock(e)).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).forEach(e=>{const k=String(e.name||'').trim();if(k&&!recentNames.some(r=>r.name.toLowerCase()===k.toLowerCase())&&recentNames.length<6)recentNames.push({name:k,cat:e.category,src:normSrc(e.source)});});
  const a=avail(f.src);let extra=0;if(editing){const o=list().find(x=>x.id===f.id);if(o&&normSrc(o.source)===f.src)extra=n(o.amount);}
  const room=a===null?null:a+extra,over=room!==null&&n(f.amt)>room+0.0001;
  return `<div class="bzl-top"><div><h3>${editing?'Edit expense':'Add an expense'}</h3><small>${editing?'Change what you need, then save.':'Money spent to run the shop.'}</small></div>${editing?`<button type="button" class="bze-cancel" data-ecancel="1">${ic('close')}Cancel edit</button>`:''}</div>
   ${recentNames.length?`<div class="bze-quick"><small>Use again</small><div>${recentNames.map((r,i)=>`<button type="button" class="bzc-chip" data-again="${i}" data-name="${esc(r.name)}" data-cat="${esc(r.cat||'')}" data-src="${esc(r.src)}">${esc(r.name)}</button>`).join('')}</div></div>`:''}
   <section class="bz3-card bze-form">
    <label class="bze-f"><span>How much? <em>*</em></span><div class="bze-amt-in ${over?'bad':''}"><i>₦</i><input id="bzeAmt" inputmode="decimal" placeholder="0" value="${esc(f.amt)}" autocomplete="off"></div>
     <small class="bze-hint ${over?'bad':''}" id="bzeHint">${room===null?'Paid from money outside the business records':over?`Only ${cash(room)} is in ${esc(srcName(f.src))}`:`${cash(room)} available in ${esc(srcName(f.src))}`}</small></label>
    <label class="bze-f"><span>What was it for? <em>*</em></span><input id="bzeName" maxlength="100" placeholder="e.g. Shop electricity" value="${esc(f.name)}" autocomplete="off"></label>
    <div class="bze-f"><span>Type</span><div class="bze-cats">${cats().map(c=>`<button type="button" class="bze-catb ${f.cat===c?'on':''}" data-cat-pick="${esc(c)}">${catIc(c)}<small>${esc(c)}</small></button>`).join('')}</div></div>
    <div class="bze-f"><span>Paid from</span><div class="bze-srcpick">${SRC.map(([k,l])=>{const v=avail(k);return `<button type="button" class="bze-sp ${f.src===k?'on':''}" data-src-pick="${k}"><b>${esc(l)}</b><small>${v===null?'Not counted':cash(v)}</small></button>`;}).join('')}</div></div>
    <div class="bze-row2"><label class="bze-f"><span>Date</span><input id="bzeDate" type="date" value="${esc(f.date)}" max="${ymd(new Date())}"></label></div>
    <label class="bze-f"><span>Note <small>(optional)</small></span><textarea id="bzeDesc" rows="2" placeholder="Add details if needed">${esc(f.desc)}</textarea></label>
   </section>
   <button type="button" class="bze-save" data-esave="1" ${busy?'disabled':''}>${ic('check')}${editing?'Save changes':'Save expense'}</button>`;
 }
 function readInputs(){const v=id=>$(id)?.value;if($('bzeAmt'))f.amt=v('bzeAmt');if($('bzeName'))f.name=v('bzeName');if($('bzeDate'))f.date=v('bzeDate');if($('bzeDesc'))f.desc=v('bzeDesc');}
 function hint(){
  const a=avail(f.src);let extra=0;if(f.id){const o=list().find(x=>x.id===f.id);if(o&&normSrc(o.source)===f.src)extra=n(o.amount);}
  const room=a===null?null:a+extra,over=room!==null&&n(f.amt)>room+0.0001,h=$('bzeHint');
  if(h){h.textContent=room===null?'Paid from money outside the business records':over?`Only ${cash(room)} is in ${srcName(f.src)}`:`${cash(room)} available in ${srcName(f.src)}`;h.classList.toggle('bad',over);}
  $('bzeAmt')?.parentElement.classList.toggle('bad',over);
 }
 function save(){
  readInputs();
  const missing=[];if(!(n(f.amt)>0))missing.push('bzeAmt');if(!String(f.name).trim())missing.push('bzeName');if(!f.date)missing.push('bzeDate');
  document.querySelectorAll('#bzExp .bze-f.miss').forEach(x=>x.classList.remove('miss'));
  if(missing.length){missing.forEach(id=>$(id)?.closest('.bze-f')?.classList.add('miss'));if(typeof window.toast==='function')window.toast('Fill in the boxes marked in red');$(missing[0])?.focus();return;}
  const form=$('expenseForm');if(!form)return;
  const set=(id,v)=>{const el=$(id);if(el)el.value=v;};
  set('expenseEditId',f.id);set('expenseDate',f.date);set('expenseName',String(f.name).trim());
  const sel=$('expenseCategory');if(sel){if(![...sel.options].some(o=>o.value===f.cat))sel.add(new Option(f.cat,f.cat));sel.value=f.cat;}
  const r=document.querySelector(`#expenseForm input[name="expenseSource"][value="${f.src}"]`);if(r)r.checked=true;
  set('expenseAmount',String(n(f.amt)));set('expenseDescription',f.desc||'');
  busy=true;
  const wasEdit=!!f.id,before=list().length;
  try{form.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));}catch(e){console.warn(e);}
  busy=false;
  // saveExpense() clears its own form only when the record was saved
  const ok=!($('expenseName')?.value)&&!($('expenseEditId')?.value)&&(wasEdit||list().length>before);
  if(ok){f=blank();tab='overview';draw();window.scrollTo(0,0);}
  else draw();
 }

 // ---- history -----------------------------------------------------------
 function history(){
  const s=q.toLowerCase();
  const rows=list().filter(e=>(srcFilter==='all'||normSrc(e.source)===srcFilter)&&(!s||`${label(e)} ${e.category||''} ${e.description||''}`.toLowerCase().includes(s)))
   .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  const g={};rows.forEach(e=>{const k=String(e.date||'').slice(0,7);(g[k]=g[k]||[]).push(e);});
  const canW=perm('expenses.write');
  return `<div class="bzl-top"><div><h3>History</h3><small>${rows.length} record${rows.length===1?'':'s'} · ${cash(rows.reduce((x,e)=>x+n(e.amount),0))}</small></div></div>
   <label class="bzl-search">${ic('search')}<input id="bzeSearch" placeholder="Search expenses" value="${esc(q)}" autocomplete="off"></label>
   <div class="bzc-chips">${[['all','All']].concat(SRC.map(x=>[x[0],x[1]])).map(([k,l])=>`<button type="button" class="bzc-chip ${srcFilter===k?'on':''}" data-srcf="${k}">${esc(l)}</button>`).join('')}</div>
   ${rows.length?Object.entries(g).map(([k,rs])=>{const [y,mo]=k.split('-');return `<section class="bz3-card bzl-month"><div class="bz3-head"><h3>${MON[+mo-1]||''} ${y||''}</h3><small class="loss">−${cash(rs.reduce((x,e)=>x+n(e.amount),0))}</small></div><div class="bze-hlist">${rs.map(e=>`<div class="bze-hitem">${row(e)}${canW?`<div class="bze-acts">${isRestock(e)?'':`<button type="button" data-eedit="${esc(e.id)}">${ic('edit')}Edit</button>`}<button type="button" class="del" data-edel="${esc(e.id)}">${ic('close')}Delete</button></div>`:''}</div>`).join('')}</div></section>`;}).join(''):`<p class="bz3-empty bzl-emptycard">${list().length?'No expense matches.':'No expenses recorded yet.'}</p>`}`;
 }

 // ---- mount ---------------------------------------------------------------
 function mount(){
  const root=$('expenses');if(!root)return null;
  let box=$('bzExp');
  if(!box){box=document.createElement('div');box.id='bzExp';const ws=root.querySelector('.expense-workspace');if(ws)root.insertBefore(box,ws);else root.appendChild(box);root.classList.add('bze-on');}
  return box;
 }
 function draw(){
  const box=mount();if(!box)return;
  if(tab==='new'&&!perm('expenses.write'))tab='overview';
  const y=window.scrollY;drawing=true;
  try{
   const tabs=[['overview','Overview']].concat(perm('expenses.write')?[['new',f.id?'Edit':'Add']]:[]).concat([['history','History']]);
   box.innerHTML=`<div class="lux-tabs bze-tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" class="${tab===k?'active':''}" aria-selected="${tab===k}" data-etab="${k}">${l}</button>`).join('')}</div>
    <div class="bzl bze bz3">${tab==='new'?form():tab==='history'?history():overview()}</div>`;
   const s=$('bzeSearch');if(s)s.addEventListener('input',()=>{q=s.value;const p=s.selectionStart;draw();const x=$('bzeSearch');x?.focus();try{x?.setSelectionRange(p,p);}catch(e){}});
   const amt=$('bzeAmt');if(amt)amt.addEventListener('input',()=>{f.amt=amt.value.replace(/[^\d.,]/g,'');hint();amt.closest('.bze-f')?.classList.remove('miss');});
   ['bzeName','bzeDate','bzeDesc'].forEach(id=>$(id)?.addEventListener('input',()=>{readInputs();$(id)?.closest('.bze-f')?.classList.remove('miss');}));
  }catch(e){console.warn('BURHAN expenses draw failed',e);}
  finally{drawing=false;}
  if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y);
 }
 function go(t){readInputs();tab=t;draw();window.scrollTo(0,0);}
 function onClick(e){
  if(!e.target.closest('#bzExp'))return;
  const t=e.target.closest('[data-etab]');if(t){go(t.dataset.etab);return;}
  const sf=e.target.closest('[data-srcf]');if(sf){srcFilter=sf.dataset.srcf;if(tab!=='history')go('history');else draw();return;}
  const ed=e.target.closest('[data-eedit]');if(ed){window.editExpense?.(ed.dataset.eedit);return;}
  const dl=e.target.closest('[data-edel]');if(dl){window.deleteExpense?.(dl.dataset.edel);return;}
  const r=e.target.closest('.bze-row');if(r){window.phase51ExpenseDetails?.(r.dataset.eid);return;}
  const c=e.target.closest('[data-cat-pick]');if(c){readInputs();f.cat=c.dataset.catPick;draw();return;}
  const sp=e.target.closest('[data-src-pick]');if(sp){readInputs();f.src=sp.dataset.srcPick;draw();return;}
  const ag=e.target.closest('[data-again]');if(ag){readInputs();f.name=ag.dataset.name;if(ag.dataset.cat)f.cat=ag.dataset.cat;f.src=ag.dataset.src||f.src;draw();setTimeout(()=>$('bzeAmt')?.focus(),30);return;}
  if(e.target.closest('[data-ecancel]')){f=blank();if(typeof window.resetExpenseForm==='function')window.resetExpenseForm();go('history');return;}
  if(e.target.closest('[data-esave]')){save();return;}
 }
 function hook(){
  if(typeof window.renderExpenses==='function'&&!window.renderExpenses.__bze){const o=window.renderExpenses;const w=function(){const r=o.apply(this,arguments);if(!busy&&!drawing&&$('expenses')&&!$('expenses').classList.contains('hidden'))draw();return r;};w.__bze=true;window.renderExpenses=w;}
  if(typeof window.editExpense==='function'&&!window.editExpense.__bze){const o=window.editExpense;const w=function(id){const r=o.apply(this,arguments);const e=list().find(x=>x.id===id);if(e){f={id:e.id,date:e.date||ymd(new Date()),name:e.name||'',cat:e.category||cats()[0],src:normSrc(e.source),amt:String(n(e.amount)),desc:e.description||''};tab='new';if(typeof window.showTab==='function'&&$('expenses')?.classList.contains('hidden'))window.showTab('expenses');draw();window.scrollTo(0,0);}return r;};w.__bze=true;window.editExpense=w;}
  if(typeof window.showTab==='function'&&!window.showTab.__bze){const o=window.showTab;const w=function(id){const r=o.apply(this,arguments);if(id==='expenses')setTimeout(draw,0);return r;};w.__bze=true;Object.keys(o).forEach(k=>{try{w[k]=o[k];}catch(e){}});window.showTab=w;}
 }
 function start(){hook();document.addEventListener('click',onClick);draw();setTimeout(()=>{hook();draw();},800);}
 window.BURHAN_EXPENSES_V3={draw,open:t=>{tab=t||'overview';draw();},_test:{state:()=>f,catKey}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
