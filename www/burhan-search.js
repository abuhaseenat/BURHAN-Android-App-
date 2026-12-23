/* BURHAN: one search for everything, and the customer book.
 * A search button in the header opens a full screen search:
 * products, customers, sales and receipts, people in Money Lent, expenses and pages.
 * Customers are gathered from sales and credit (by phone, or by name when there is
 * no phone). Nothing here changes records: results open the app's own screens.
 */
(function(){
 'use strict';
 if(window.BURHAN_SEARCH)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>'₦'+Math.round(n(v)).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const when=v=>{const d=new Date(v);return isNaN(d)?'':`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;};
 const acc=()=>window.BURHAN_ACCESS||{};
 const staff=()=>acc().role==='staff';
 const can=(...k)=>!staff()||k.some(x=>acc().permissions?.[x]===true);
 const digits=p=>String(p||'').replace(/\D/g,'').slice(-10);
 const RKEY='burhan_recent_search_v1';

 /* ---------- customers ---------- */
 function customers(){
  const m=new Map(),d=DB();
  const key=(name,phone)=>{const p=digits(phone);if(p.length>=7)return 'p'+p;const nm=String(name||'').trim().toLowerCase();if(!nm||/^walk[- ]?in/.test(nm))return '';return 'n'+nm;};
  const get=(name,phone)=>{const k=key(name,phone);if(!k)return null;let c=m.get(k);if(!c){c={key:k,name:String(name||'').trim()||'Customer',phone:String(phone||'').trim(),sales:[],spent:0,owes:0,debts:[],last:0};m.set(k,c);}if(!c.phone&&phone)c.phone=String(phone).trim();if((c.name==='Customer'||/^walk/i.test(c.name))&&name)c.name=String(name).trim();return c;};
  (d.sales||[]).forEach(s=>{if(s.cancelled)return;const c=get(s.customer,s.phone);if(!c)return;c.sales.push(s);c.spent+=n(s.total);c.last=Math.max(c.last,Date.parse(s.date)||0);});
  (d.debts||[]).forEach(x=>{const c=get(x.customer,x.phone);if(!c)return;c.debts.push(x);c.owes+=Math.max(0,n(x.balance));c.last=Math.max(c.last,Date.parse(x.date)||0);});
  return [...m.values()].sort((a,b)=>b.last-a.last);
 }

 /* ---------- regulars (loyal customers) ----------
  * Automatic: 3 or more visits in the last 90 days, or one of the 5 biggest
  * spenders of the last 90 days. The owner can also star or unstar anyone;
  * that choice is kept on this phone only. */
 const STARKEY='burhan_regulars_v1';
 const stars=()=>{try{return JSON.parse(localStorage.getItem(STARKEY)||'{}')||{};}catch(e){return {};}};
 function setStar(key,on){const st=stars();st[key]=!!on;try{localStorage.setItem(STARKEY,JSON.stringify(st));}catch(e){}}
 function markRegulars(list){
  const since=Date.now()-90*864e5,st=stars();
  list.forEach(c=>{const r=c.sales.filter(x=>(Date.parse(x.date)||0)>=since);c.v90=r.length;c.s90=r.reduce((a,x)=>a+n(x.total),0);});
  const top=new Set(list.filter(c=>c.s90>0).sort((a,b)=>b.s90-a.s90).slice(0,5).map(c=>c.key));
  list.forEach(c=>{c.auto=c.v90>=3||top.has(c.key);c.star=st[c.key];c.regular=c.star===undefined?c.auto:!!c.star;});
  return list;
 }

 /* ---------- pages ---------- */
 const go=id=>{close();setTimeout(()=>window.showTab?.(id),60);};
 const PAGES=[
  ['home dashboard','Home','dashboard',()=>{close();window.BURHAN_HOME?.go?.('home');}],
  ['stock products shoes inventory','Stock','inventory',()=>{close();window.BURHAN_STOCK?.open?.();},()=>can('products.read','sales.create')],
  ['sell sale new sale checkout cart','Sell','sale',()=>{close();window.BURHAN_SALE?.open?.();},()=>can('sales.create')],
  ['money','Money','lending',()=>{close();window.BURHAN_HOME?.showMoney?.();},()=>!staff()],
  ['reports profit report','Reports','reports',()=>go('summary'),()=>!staff()],
  ['pos float opening closing','POS Float','pos',()=>go('posOverview'),()=>can('pos.read','pos.write')],
  ['charging income','Charging','charging',()=>go('chargingOverview'),()=>can('charging.read','charging.write')],
  ['money lent loan borrower repayment held','Money Lent','lending',()=>go('moneyLent'),()=>!staff()],
  ['credit debt owe customers owing','Credit given','credit',()=>go('creditOverview'),()=>can('debts.read','debts.write')],
  ['expenses spending rent transport','Expenses','expenses',()=>go('expenses'),()=>can('expenses.read','expenses.write')],
  ['customers customer book buyers','Customers','user',()=>openCustomers(),()=>!staff()||can('sales.read')],
  ['close the day closing evening','Close the day','moon',()=>{close();window.BURHAN_CLOSEDAY?.open?.();},()=>can('pos.write','charging.write')],
  ['what to buy restock order supplier low stock','What to buy','cart',()=>{close();window.BURHAN_STOCKTOOLS?.buy?.();},()=>can('products.read')],
  ['month lock locked months close month','Month lock','history',()=>{close();window.BURHAN_GUARD?.open?.();},()=>!staff()],
  ['change log edits deleted before after audit','Change log','edit',()=>{close();window.BURHAN_CHANGELOG?.open?.();},()=>!staff()],
  ['suppliers supplier book vendors','Suppliers','restock',()=>{close();window.BURHAN_SUPPLIERS?.open?.();},()=>!staff()],
  ['stock count counting shelves','Count stock','check',()=>{close();window.BURHAN_STOCKCOUNT?.open?.();},()=>can('products.write')],
  ['slow movers not selling','Slow movers','clock',()=>{close();window.BURHAN_STOCKTOOLS?.slow?.();},()=>can('products.read')],
  ['target monthly goal','Monthly target','reports',()=>{close();window.BURHAN_HOME?.go?.('home');setTimeout(()=>document.querySelector('[data-bzh=target]')?.click(),300);},()=>!staff()],
  ['online orders website hub','Online orders','cart',()=>{close();window.BURHAN_MENU_V3?.openOrders?.();},()=>!staff()],
  ['receipt business shop phone address','Business & receipt','receipt',()=>{close();window.BURHAN_MENU_V3?.openBiz?.();},()=>!staff()],
  ['staff accounts permissions','Staff accounts','staff',()=>{close();window.BURHAN_STAFF_MODAL?.open?.();},()=>!staff()],
  ['backup restore','Backup & restore','backup',()=>go('backup'),()=>!staff()],
  ['storage space photos','Storage','storage',()=>go('storageManager'),()=>!staff()],
  ['website cloud sync online store backup','Online store','cloud',()=>{close();window.BURHAN_STORE?window.BURHAN_STORE.openStore():go('websiteCloud');},()=>!staff()],
  ['orders online orders customers website','Orders','cart',()=>{close();window.BURHAN_STORE?.openOrders?.('all');},()=>!staff()],
  ['categories groups','Categories','tag',()=>go('categories'),()=>can('products.write')],
  ['health check mistakes problems errors','Health check','check',()=>{close();window.BURHAN_HEALTH?.open?.();},()=>!staff()],
  ['history activity','Activity history','history',()=>{close();window.BURHAN_V3_NAV?.history?.();}]
 ].filter(p=>!p[4]||true);

 /* ---------- search ---------- */
 let mode='all',q='',cache=null,ctab='all';
 function hit(text,qq){return String(text||'').toLowerCase().includes(qq);}
 function results(qq){
  const d=DB(),out={pages:[],products:[],customers:[],sales:[],people:[],expenses:[]};
  out.pages=qq.length<2?[]:PAGES.filter(p=>(!p[4]||p[4]())&&(` ${p[0]} ${p[1]}`.toLowerCase().includes(' '+qq)));
  if(can('products.read','sales.create'))out.products=(d.products||[]).filter(p=>{const v=(p.variants||[]).map(x=>`${x.color||''} ${x.size||''}`).join(' ');return [p.name,p.productCode,p.sku,p.id,p.category,p.mainCategory,v].some(x=>hit(x,qq));});
  if(!staff()||can('sales.read')){
   cache=cache||customers();
   out.customers=cache.filter(c=>hit(c.name,qq)||(qq.replace(/\D/g,'').length>=3&&digits(c.phone).includes(qq.replace(/\D/g,''))));
   out.sales=(d.sales||[]).filter(s=>[s.receiptNo,s.id,s.customer,s.phone,(s.items||[]).map(x=>x.name).join(' '),String(Math.round(n(s.total)))].some(x=>hit(x,qq))).sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
  }
  if(!staff())out.people=(d.moneyLent?.borrowers||[]).filter(b=>hit(b.name,qq)||hit(b.phone,qq));
  if(can('expenses.read'))out.expenses=(d.expenses||[]).filter(e=>[e.name,e.category,e.note,e.description].some(x=>hit(x,qq))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return out;
 }
 function row(a,icon,title,sub,right,extra){return `<button type="button" class="bzq-row" data-q="${a}"${extra||''}><span class="bzq-ic">${icon}</span><span class="bzq-tx"><b>${title}</b><small>${sub}</small></span>${right?`<strong>${right}</strong>`:''}</button>`;}
 const av=name=>`<span class="bzq-av">${esc((String(name||'?').trim()[0]||'?').toUpperCase())}</span>`;
 function custRow(c){return row('cust',av(c.name)+(c.regular?`<i class="bzq-star" aria-label="Regular">★</i>`:''),esc(c.name),`${c.phone?esc(c.phone)+' · ':''}${c.sales.length} visit${c.sales.length===1?'':'s'}${c.last?' · last '+when(c.last):''}`,c.owes?`<em class="owe">owes ${cash(c.owes)}</em>`:cash(c.spent),` data-key="${esc(c.key)}"`);}
 function regRow(c){return row('cust',av(c.name)+`<i class="bzq-star" aria-label="Regular">★</i>`,esc(c.name),`${c.v90} visit${c.v90===1?'':'s'} in 90 days · ${c.star?'starred by you':'automatic'}`,cash(c.s90),` data-key="${esc(c.key)}"`);}
 function group(title,items,fn,all){if(!items.length)return '';const max=mode==='all'?4:999;return `<section class="bzq-group"><h4>${title} <span>${items.length}</span></h4>${items.slice(0,max).map(fn).join('')}${items.length>max?`<button type="button" class="bzq-more" data-q="more" data-g="${all}">See all ${items.length}</button>`:''}</section>`;}
 function draw(){
  const box=out();if(!box)return;const qq=q.trim().toLowerCase();
  if(mode==='customers'){
   cache=cache||markRegulars(customers());
   const owingL=cache.filter(c=>c.owes>0).sort((a,b)=>b.owes-a.owes),regL=cache.filter(c=>c.regular).sort((a,b)=>b.s90-a.s90||b.spent-a.spent);
   const base=ctab==='owing'?owingL:ctab==='regular'?regL:cache;
   const list=qq?base.filter(c=>hit(c.name,qq)||digits(c.phone).includes(qq.replace(/\D/g,'')||'#')):base;
   const sum=(l,f)=>l.reduce((a,c)=>a+f(c),0);
   const tabs=`<div class="bzq-tabs" role="tablist">${[['all','All',cache.length],['owing','Owing you',owingL.length],['regular','Regulars',regL.length]].map(([k,l,c])=>`<button type="button" role="tab" data-q="ctab" data-t="${k}" class="${ctab===k?'on':''}" aria-selected="${ctab===k}">${l}<span>${c}</span></button>`).join('')}</div>`;
   const card=ctab==='owing'?`<div class="bzq-sum owe"><small>Customers owe you</small><b>${cash(sum(owingL,c=>c.owes))}</b><span>${owingL.length} customer${owingL.length===1?'':'s'} · biggest first</span></div>`
    :ctab==='regular'?`<div class="bzq-sum reg"><small>Regulars bought in 90 days</small><b>${cash(sum(regL,c=>c.s90))}</b><span>3+ visits or top spenders. Tap ★ on a customer to add or remove.</span></div>`
    :staff()?'':`<div class="bzq-sum"><small>All customers bought</small><b>${cash(sum(cache,c=>c.spent))}</b><span>${cache.length} customer${cache.length===1?'':'s'} · most recent first</span></div>`;
   const empty=ctab==='owing'?'Nobody owes you money right now.':ctab==='regular'?'No regulars yet. Customers with 3 visits in 90 days show here, or star one yourself.':(cache.length?'':'Customers appear here after you record a sale or credit with a name or phone number.');
   box.innerHTML=`${tabs}${qq?'':card}
    ${list.length?`<section class="bzq-group">${qq?`<h4>Found <span>${list.length}</span></h4>`:''}${list.map(ctab==='regular'?regRow:custRow).join('')}</section>`:`<div class="bzq-empty">${qq?'No customer with that name or number.':empty}</div>`}`;
   return;
  }
  if(!qq){
   const rec=JSON.parse(localStorage.getItem(RKEY)||'[]');
   box.innerHTML=`${rec.length?`<section class="bzq-group"><h4>Recent searches</h4><div class="bzq-chips">${rec.map(r=>`<button type="button" data-q="recent" data-v="${esc(r)}">${ic('clock')}${esc(r)}</button>`).join('')}</div></section>`:''}
    <section class="bzq-group"><h4>Go to</h4><div class="bzq-pages">${PAGES.filter(p=>!p[4]||p[4]()).slice(0,12).map((p,i)=>`<button type="button" data-q="page" data-i="${PAGES.indexOf(p)}"><span>${ic(p[2])}</span>${esc(p[1])}</button>`).join('')}</div></section>
    <p class="bzq-tip">Search a product, colour or size, a customer's name or phone, a receipt number, an amount, or a page.</p>`;
   return;
  }
  const r=results(qq),d=DB();
  const html=group('Pages',r.pages,p=>row('page',ic(p[2]),esc(p[1]),'Open page','',` data-i="${PAGES.indexOf(p)}"`),'pages')
   +group('Products',r.products,p=>row('prod',p.photo?`<img src="${esc(p.photo)}" alt="">`:ic('products'),esc(p.name),`${esc(p.mainCategory||p.category||'')} · ${p.productType==='supplier'?'Supplier':n(p.qty)+' left'}`,cash(window.activePrice?window.activePrice(p):p.price),` data-id="${esc(p.id)}"`),'products')
   +group('Customers',r.customers,custRow,'customers')
   +group('Sales and receipts',r.sales,s=>row('sale',ic('receipt'),`${esc(s.receiptNo||s.id)} · ${esc(s.customer||'Walk-in')}`,`${when(s.date)} · ${esc((s.items||[]).map(x=>x.name).slice(0,2).join(', '))}${s.cancelled?' · cancelled':''}`,cash(s.total),` data-id="${esc(s.id)}"`),'sales')
   +group('Money Lent',r.people,b=>row('person',av(b.name),esc(b.name),esc(b.phone||'Money Lent'),'',` data-id="${esc(b.id)}"`),'people')
   +group('Expenses',r.expenses,e=>row('exp',ic('expenses'),esc(e.name||e.category||'Expense'),`${when(e.date)} · ${esc(e.category||'')}`,cash(e.amount)),'expenses');
  box.innerHTML=html||`<div class="bzq-empty">${ic('search')}<br>Nothing found for “${esc(q)}”.<br><small>Try fewer letters, a phone number or a receipt number.</small></div>`;
  void d;
 }
 function remember(){const v=q.trim();if(v.length<2)return;let r=JSON.parse(localStorage.getItem(RKEY)||'[]').filter(x=>x.toLowerCase()!==v.toLowerCase());r.unshift(v);localStorage.setItem(RKEY,JSON.stringify(r.slice(0,6)));}

 /* ---------- screen ---------- */
 function open(m){
  mode=m||'all';q='';cache=null;ctab='all';$('bzQ')?.remove();
  const el=document.createElement('div');el.id='bzQ';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.innerHTML=`<div class="bzq-top"><button type="button" class="bzq-back" data-q="close" aria-label="Back">${ic('back')}</button><label class="bzq-box">${ic('search')}<input id="bzqIn" type="search" placeholder="${mode==='customers'?'Search customers by name or phone':'Search everything'}" autocomplete="off" enterkeyhint="search"></label></div>${mode==='customers'?'<h2 class="bzq-title">Customers</h2>':''}<div id="bzqOut" class="bzq-out"></div>`;
  el.addEventListener('click',onClick);
  el.querySelector('#bzqIn').addEventListener('input',e=>{q=e.target.value;draw();});
  el.querySelector('#bzqIn').addEventListener('keydown',e=>{if(e.key==='Enter'){remember();e.target.blur();}});
  document.body.appendChild(el);document.documentElement.classList.add('bzx-lock');draw();
  if(mode!=='customers')setTimeout(()=>el.querySelector('#bzqIn')?.focus(),120);
 }
 function openCustomers(){open('customers');}
 // A closing window stays on screen a moment (fade out) with its inner ids, so always look inside the open one.
 const out=()=>document.querySelector('#bzQ:not(.closing) #bzqOut');
 function close(){const el=$('bzQ');if(!el)return;el.classList.add('closing');document.documentElement.classList.remove('bzx-lock');setTimeout(()=>el.remove(),160);}
 function onClick(e){
  const b=e.target.closest('[data-q]');if(!b)return;const a=b.dataset.q;
  if(a==='close')return close();
  if(a==='ctab'){ctab=b.dataset.t||'all';draw();out()?.scrollTo?.({top:0});return;}
  if(a==='recent'){q=b.dataset.v;const inp=document.querySelector('#bzQ:not(.closing) #bzqIn');if(inp)inp.value=q;return draw();}
  if(a==='more'){if(b.dataset.g==='customers'){mode='customers';return draw();}mode='one';draw();mode='all';return;}
  remember();
  if(a==='page'){const p=PAGES[+b.dataset.i];return p&&p[3]();}
  if(a==='prod'){close();setTimeout(()=>window.openItemInfo?.(b.dataset.id,'details'),80);return;}
  if(a==='sale'){close();setTimeout(()=>window.showReceiptModal?.(b.dataset.id),80);return;}
  if(a==='person'){close();window.showTab?.('moneyLent');setTimeout(()=>window.ML?.borrowerDetail?.(b.dataset.id),150);return;}
  if(a==='exp'){close();window.showTab?.('expenses');setTimeout(()=>window.BURHAN_EXPENSES_V3?.open?.('history'),100);return;}
  if(a==='cust'){const c=(cache||markRegulars(customers())).find(x=>x.key===b.dataset.key);if(c)customer(c);}
 }

 /* ---------- one customer ---------- */
 function customer(c){
  $('bzCust')?.remove();
  const intl=typeof window.burhanWhatsAppNumber==='function'?window.burhanWhatsAppNumber(c.phone):'';
  const items={};c.sales.forEach(s=>(s.items||[]).forEach(x=>{items[x.name]=(items[x.name]||0)+n(x.qty);}));
  const fav=Object.entries(items).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>`${k} ×${v}`).join(', ');
  const avg=c.sales.length?c.spent/c.sales.length:0;
  const el=document.createElement('div');el.id='bzCust';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="${esc(c.name)}"><div class="bzd-grab"></div>
   <div class="bzd-head"><div class="bzq-chead">${av(c.name)}<div><b>${esc(c.name)}</b><small>${esc(c.phone||'No phone saved')}</small></div></div><button type="button" class="bzq-starbtn ${c.regular?'on':''}" data-cu="star" aria-pressed="${!!c.regular}">${c.regular?'★ Regular':'☆ Regular'}</button><button type="button" class="bzd-x" data-cu="close" aria-label="Close">✕</button></div>
   <div class="bzk-body">
    <div class="bzq-stats"><div><small>Bought</small><b>${cash(c.spent)}</b></div><div><small>Visits</small><b>${c.sales.length}</b></div><div><small>Owes</small><b class="${c.owes?'owe':''}">${cash(c.owes)}</b></div></div>
    ${fav?`<p class="bzk-intro">Likes: <b>${esc(fav)}</b>${avg?` · about ${cash(avg)} per visit`:''}</p>`:''}
    <div class="bzq-cbtns">${c.phone?`<a href="tel:${encodeURIComponent(c.phone)}">${ic('user')}Call</a>`:''}${intl?`<button type="button" data-cu="wa">${ic('whatsapp')}New arrivals</button>`:''}${c.owes?`<button type="button" data-cu="credit">${ic('credit')}Credit</button>`:''}</div>
    <h4 class="bzq-h4">Purchases</h4>
    ${c.sales.length?c.sales.slice().sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)).map(s=>row('sale',ic('receipt'),`${when(s.date)} · ${esc(s.receiptNo||s.id)}`,esc((s.items||[]).map(x=>`${x.name}${n(x.qty)>1?' ×'+x.qty:''}`).join(', ')),cash(s.total),` data-id="${esc(s.id)}"`)).join(''):'<div class="bzq-empty">No purchases yet.</div>'}
   </div></div>`;
  el.addEventListener('click',e=>{
   if(e.target===el||e.target.closest('[data-cu=close]'))return el.remove();
   const s=e.target.closest('[data-q=sale]');if(s){el.remove();close();setTimeout(()=>window.showReceiptModal?.(s.dataset.id),80);return;}
   const a=e.target.closest('[data-cu]')?.dataset.cu;
   if(a==='wa'){const first=String(c.name).split(' ')[0];window.burhanOpenWhatsApp(intl,`Hello ${first}, new arrivals are in at BURHAN Business Store! Come and see the latest shoes and bags. 🛍️\n\nSee our shop online: https://burhan-style-hub.pages.dev`);}
   if(a==='credit'){el.remove();close();window.BURHAN_CREDIT?.open?.();}
   if(a==='star'){
    if(!c.v90&&c.v90!==0)markRegulars([c]);
    const now=!c.regular;
    // back to automatic when the choice matches the automatic rule
    if(now===c.auto){const st=stars();delete st[c.key];try{localStorage.setItem(STARKEY,JSON.stringify(st));}catch(err){}}else setStar(c.key,now);
    c.star=now===c.auto?undefined:now;c.regular=now;
    const btn=e.target.closest('[data-cu=star]');btn.classList.toggle('on',now);btn.setAttribute('aria-pressed',String(now));btn.textContent=now?'★ Regular':'☆ Regular';
    try{navigator.vibrate?.(8);}catch(err){}
    cache=null;draw();
   }
  });
  document.body.appendChild(el);
 }

 /* ---------- header button ---------- */
 function button(){
  if($('bzSearchBtn'))return;const g=document.querySelector('.bz-head-right');if(!g)return;
  const b=document.createElement('button');b.type='button';b.id='bzSearchBtn';b.className='burhan-header-control bz-eye';b.setAttribute('aria-label','Search');b.innerHTML=ic('search');
  b.addEventListener('click',e=>{e.stopPropagation();open();});g.insertBefore(b,g.firstChild);
 }
 function start(){button();const t=setInterval(()=>{button();if($('bzSearchBtn'))clearInterval(t);},500);}
 window.BURHAN_SEARCH={open,openCustomers,customers,openCustomer:key=>{const c=markRegulars(customers()).find(x=>x.key===key);if(c)customer(c);return !!c;},_test:{results}};
 window.BURHAN_SEARCH_BACK=()=>{if($('bzCust')){$('bzCust').remove();return true;}if($('bzQ')){close();return true;}return false;};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
