/* BURHAN Stage 2: new sale flow (Pick products → Product sheet → Checkout → Done).
 * This is a new screen on top of the existing sale engine. It never writes a sale
 * itself: it fills the app's own cart and checkout fields and then calls the app's
 * own completeSale(), holdSale(), resumeHeldSale() and deleteHeldSale(). So the
 * cloud stock check, "no offline sales", duplicate-sale protection, held sales,
 * credit and price/cost history all stay exactly as they were.
 */
(function(){
 'use strict';
 if(window.BURHAN_SALE)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??'').replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const CART=()=>{try{return typeof cart!=='undefined'&&Array.isArray(cart)?cart:[];}catch(e){return [];}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=(k,c)=>`<svg class="bzi ${c||''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const acc=()=>window.BURHAN_ACCESS||{};
 const staff=()=>acc().role==='staff';
 const canSell=()=>!staff()||acc().permissions?.['sales.create']===true;
 const showProfit=()=>!staff()||acc().permissions?.['sales.profit.view']===true;
 const F=v=>window.BURHAN_NUMBERS?window.BURHAN_NUMBERS.fmt(v):String(v);
 const toast=m=>{if(typeof window.toast==='function')window.toast(m);};
 const price=p=>typeof window.activePrice==='function'?n(window.activePrice(p)):n(p?.price);
 const avail=p=>typeof window.saleProductAvailable==='function'?window.saleProductAvailable(p):(p.productType==='supplier'?(p.supplierAvailability||'available')==='available':n(p.qty)>0);
 const mainCat=p=>String(p.mainCategory||(typeof window.burhanGuessMainCategory==='function'?window.burhanGuessMainCategory(p.category):'')||'Other');
 const vLabel=v=>typeof window.variantLabel==='function'?window.variantLabel(v):[v.color,v.size].filter(Boolean).join(' / ')||'Standard';
 const photos=p=>{const a=(Array.isArray(p.photos)?p.photos:[]).filter(Boolean);if(p.photo&&!a.includes(p.photo))a.unshift(p.photo);return a;};
 const MONS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const when=d=>{const h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0');return `${d.getDate()} ${MONS[d.getMonth()]} ${d.getFullYear()}, ${h%12||12}:${m} ${h>=12?'PM':'AM'}`;};
 const PAY=[['Cash','Cash'],['POS','POS'],['Transfer / OPay','Transfer'],['Split payment','Split'],['Credit','Part / Credit']];
 let tab='sell',cat='',sz='',q='',step='pick',received=null,receivedTouched=false;

 /* ---------- Section ---------- */
 function ensure(){
  let sec=$('bzSale');if(sec)return sec;
  sec=document.createElement('section');sec.id='bzSale';sec.className='view hidden';
  const main=document.querySelector('main'),foot=main?.querySelector(':scope>.foot');if(foot)main.insertBefore(sec,foot);else main?.appendChild(sec);
  sec.addEventListener('click',onClick);sec.addEventListener('input',onInput);sec.addEventListener('change',onChange);
  return sec;
 }
 let lastStep='';
 function slide(sec,to){
  const order={pick:0,checkout:1};
  if(lastStep&&lastStep!==to&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   sec.classList.remove('bzx-in-r','bzx-in-l');void sec.offsetWidth;sec.classList.add(order[to]>order[lastStep]?'bzx-in-r':'bzx-in-l');
  }
  lastStep=to;coMode();
 }
 function coMode(){const vis=!!$('bzSale')&&!$('bzSale').classList.contains('hidden');document.documentElement.classList.toggle('bzx-co',vis&&step==='checkout');document.documentElement.classList.toggle('bzx-pick',vis&&step!=='checkout'&&tab!=='held');}
 function bestSellers(){
  const since=Date.now()-60*864e5,m={};
  (DB().sales||[]).forEach(s=>{if(s.cancelled||Date.parse(s.date)<since)return;(s.items||[]).forEach(x=>{m[x.productId]=(m[x.productId]||0)+n(x.qty);});});
  return m;
 }
 function cartCount(){return CART().reduce((a,x)=>a+n(x.qty),0);}
 function total(){try{return n(window.cartTotal?.());}catch(e){return 0;}}
 function subtotal(){try{return n(window.cartSubtotal?.());}catch(e){return 0;}}
 function profit(){try{const p=window.cartEstimatedProfit?.();return p===null||p===undefined?null:n(p);}catch(e){return null;}}

 function header(title,back){
  const held=(DB().heldSales||[]).length;
  return `<div class="bzx-top"><button type="button" class="bzx-icon" data-a="${back}" aria-label="Back">${ic('back')}</button><h2>${title}</h2><button type="button" class="bzx-icon" data-a="held" aria-label="Held sales">${ic('clock')}${held?`<span class="bzx-badge">${held}</span>`:''}</button></div>`;
 }
 function offlineNote(){return navigator.onLine?'':`<div class="bzx-offline">${ic('alert')}<span><b>Sales paused: no internet.</b> You can still build the cart, hold a sale and check stock.</span></div>`;}

 /* ---------- Step 1: pick products ---------- */
 function renderPick(){
  const sec=ensure();const all=(DB().products||[]);
  const counts={};all.forEach(p=>{if(avail(p)){const c=mainCat(p);counts[c]=(counts[c]||0)+1;}});
  const cats=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);if(cat&&!counts[cat])cat='';
  const held=(DB().heldSales||[]).length;
  const html=header('New Sale','home')+offlineNote()+`
   <div class="bzx-tabs"><button type="button" data-tab="sell" class="${tab==='sell'?'on':''}">Sell</button><button type="button" data-tab="held" class="${tab==='held'?'on':''}">Held sales (${held})</button><button type="button" data-a="recent">Recent sales</button></div>
   ${tab==='held'?`<div id="bzxHeld" class="bzx-held"></div>`:`
   <label class="bzx-search">${ic('search')}<input id="bzxSearch" type="search" placeholder="Search number, product, colour, size…" value="${esc(q)}" autocomplete="off"></label>
   <div class="bzx-chips"><button type="button" data-cat="" class="${!cat?'on':''}">All</button>${cats.map(c=>`<button type="button" data-cat="${esc(c)}" class="${cat===c?'on':''}">${esc(c)} ${counts[c]}</button>`).join('')}</div>
   ${(()=>{const S=sizesInStock();if(sz&&!S.includes(sz))sz='';return S.length>1?`<div class="bzx-chips bzx-sizes"><span class="bzx-szl">Size</span><button type="button" data-sz="" class="${!sz?'on':''}">Any</button>${S.map(x=>`<button type="button" data-sz="${esc(x)}" class="${sz===x?'on':''}">${esc(x)}</button>`).join('')}</div>`:'';})()}
   <div id="bzxGrid" class="bzx-grid"></div>`}
   `;
  // same page as last time: keep it, so photos do not reload and flicker
  if(sec.__h!==html||!sec.querySelector(tab==='held'?'#bzxHeld':'#bzxGrid')){sec.innerHTML=html;sec.__h=html;}
  if(tab==='held')renderHeld();else grid();
  cartBar();slide(sec,'pick');
 }
 // sizes that still have stock, in the chosen group (number order)
 function sizesInStock(){
  const set=new Set();(DB().products||[]).forEach(p=>{if(cat&&mainCat(p)!==cat)return;(p.variants||[]).forEach(v=>{const k=String(v.size||'').trim();if(k&&n(v.qty)>0)set.add(k);});});
  const a=[...set];return a.every(x=>!isNaN(parseFloat(x)))?a.sort((x,y)=>parseFloat(x)-parseFloat(y)):a.sort();
 }
 const hasSize=(p,k)=>(p.variants||[]).some(v=>String(v.size||'').trim()===k&&n(v.qty)>0);
 function grid(){
  const box=$('bzxGrid');if(!box)return;const best=bestSellers(),qq=q.trim().toLowerCase();
  const code=window.BURHAN_CODES?.asCode?.(qq)||'';
  let ps=(DB().products||[]).filter(p=>{if(cat&&mainCat(p)!==cat)return false;if(sz&&!hasSize(p,sz))return false;if(!qq)return true;if(code&&String(window.BURHAN_CODES.num(p))===String(parseInt(code,10)))return true;const v=(p.variants||[]).map(x=>`${x.color||''} ${x.size||''}`).join(' ');return [p.name,p.id,p.productCode,p.sku,p.category,p.mainCategory,v].map(x=>String(x||'').toLowerCase()).join(' ').includes(qq);});
  const exact=p=>code&&String(window.BURHAN_CODES.num(p))===String(parseInt(code,10))?1:0;
  ps=ps.map((p,i)=>({p,i,e:exact(p),a:avail(p)&&price(p)>0?1:0,b:best[p.id]||0,t:Date.parse(p.createdAt||p.savedAt||'')||0})).sort((x,y)=>(y.e-x.e)||(y.a-x.a)||(y.b-x.b)||(y.t-x.t)||(x.i-y.i));
  const inCart={};CART().forEach(x=>{inCart[x.productId]=(inCart[x.productId]||0)+n(x.qty);});
  const html=ps.length?ps.map(({p,a,b})=>{
   const sup=p.productType==='supplier',ph=photos(p)[0];
   const stock=sup?'Supplier order':a?`${n(p.qty).toLocaleString('en-NG')} left`:(price(p)>0?'Sold out':'Price missing');
   return `<div class="bzx-prod ${a?'':'off'}" data-id="${esc(p.id)}"><button type="button" class="bzx-ph" data-a="sheet">${ph?`<img src="${esc(ph)}" alt="" loading="lazy" decoding="async">`:`<span>${ic('products')}</span>`}${b>=2&&a?'<em class="bzx-hot">Best seller</em>':''}${inCart[p.id]?`<em class="bzx-incart">${inCart[p.id]} in cart</em>`:''}</button>
    <div class="bzx-pinfo" data-a="sheet"><b>${window.BURHAN_CODES?.label?.(p)?`<span class="bzx-code">${window.BURHAN_CODES.label(p)}</span> `:''}${esc(p.name)}</b><small class="${a?'':'out'}">${stock}</small><div class="bzx-prow"><strong>${price(p)>0?cash(price(p)):'—'}</strong>${inCart[p.id]?`<span class="bzx-step"><button type="button" data-a="cminus" aria-label="One less ${esc(p.name)}">${ic('minus')}</button><b>${inCart[p.id]}</b><button type="button" data-a="quick" ${a?'':'disabled'} aria-label="One more ${esc(p.name)}">${ic('plus')}</button></span>`:`<button type="button" class="bzx-plus" data-a="quick" ${a?'':'disabled'} aria-label="Add ${esc(p.name)}">${ic('plus')}</button>`}</div></div></div>`;
  }).join(''):'<div class="bzx-empty">No products found.</div>';
  if(box.__h===html&&box.childElementCount)return;box.__h=html;box.innerHTML=html;
 }
 let lastCount=0;
 function cartBar(){
  let bar=$('bzxCartBar');if(!bar){bar=document.createElement('div');bar.id='bzxCartBar';bar.addEventListener('click',e=>{if(e.target.closest('[data-a=checkout]')){step='checkout';receivedTouched=false;renderCheckout();}});document.body.appendChild(bar);}coMode();const c=cartCount();const grew=c>lastCount&&lastCount>0;lastCount=c;
  bar.innerHTML=c?`<button type="button" class="bzx-cartbar" data-a="checkout"><span class="bzx-cb-ico">${ic('cart')}<i>${c}</i></span><span>${c} item${c===1?'':'s'} · <b>${cash(total())}</b></span><span class="bzx-cb-go">Checkout ›</span></button>`:'';
  if(grew)bar.firstElementChild?.classList.add('bump');
 }
 function renderHeld(){
  const box=$('bzxHeld');if(!box)return;const held=DB().heldSales||[];
  box.innerHTML=held.length?held.map(s=>{const items=s.items||[];const qty=items.reduce((a,x)=>a+n(x.qty),0);const t=Math.max(0,items.reduce((a,x)=>a+n(x.qty)*(n(x.unitPrice)-n(x.discount)),0)-n(s.checkout?.cartDiscount));const d=new Date(s.date||Date.now());
   return `<div class="bzx-hrow"><div><b>${esc(s.customer||'Walk-in customer')}</b><small>${qty} item${qty===1?'':'s'} · ${esc(items.map(x=>x.name).slice(0,2).join(', '))}${items.length>2?'…':''}</small><small>${when(d)}</small></div><strong>${cash(t)}</strong><div class="bzx-hbtns"><button type="button" class="bzx-btn" data-a="resume" data-hid="${esc(s.id)}">Resume</button><button type="button" class="bzx-btn ghost danger" data-a="delheld" data-hid="${esc(s.id)}">Delete</button></div></div>`;}).join(''):'<div class="bzx-empty">No held sales. Use “Hold” in checkout to save an unfinished sale.</div>';
 }

 /* ---------- Step 2: product sheet ---------- */
 let sheet=null;
 function openSheet(id){
  const p=(DB().products||[]).find(x=>String(x.id)===String(id));if(!p)return;
  const vs=Array.isArray(p.variants)?p.variants:[];
  const colors=[...new Set(vs.map(v=>String(v.color||'').trim()).filter(Boolean))];
  const sizes=[...new Set(vs.map(v=>String(v.size||'').trim()).filter(Boolean))];
  if(sizes.every(s=>!isNaN(parseFloat(s))))sizes.sort((a,b)=>parseFloat(a)-parseFloat(b));
  sheet={id:p.id,color:'',size:'',qty:1,photo:0};
  const firstIn=vs.find(v=>n(v.qty)>0);
  if(colors.length===1)sheet.color=colors[0];if(sizes.length===1)sheet.size=sizes[0];if(sz&&sizes.includes(sz))sheet.size=sz;
  if(vs.length&&firstIn&&!colors.length&&!sizes.length)sheet.vid=firstIn.id;
  drawSheet();
 }
 function variant(p){
  const vs=p.variants||[];if(!vs.length)return null;
  if(sheet.vid)return vs.find(v=>v.id===sheet.vid)||null;
  return vs.find(v=>String(v.color||'').trim()===sheet.color&&String(v.size||'').trim()===sheet.size)||null;
 }
 function drawSheet(){
  const p=(DB().products||[]).find(x=>String(x.id)===String(sheet?.id));if(!p)return closeSheet();
  const vs=p.variants||[],has=vs.length>0,sup=p.productType==='supplier';
  const colors=[...new Set(vs.map(v=>String(v.color||'').trim()).filter(Boolean))];
  const sizes=[...new Set(vs.map(v=>String(v.size||'').trim()).filter(Boolean))];
  if(sizes.every(s=>!isNaN(parseFloat(s))))sizes.sort((a,b)=>parseFloat(a)-parseFloat(b));
  const qtyFor=(c,s)=>vs.filter(v=>(!c||String(v.color||'').trim()===c)&&(!s||String(v.size||'').trim()===s)).reduce((a,v)=>a+n(v.qty),0);
  const v=variant(p);
  const inCart=CART().filter(x=>x.productId===p.id&&(x.variantId||null)===(v?.id||null)).reduce((a,x)=>a+n(x.qty),0);
  const left=sup?Infinity:(has?(v?n(v.qty):0):n(p.qty))-inCart;
  const ready=price(p)>0&&avail(p)&&(!has||v)&&left>=1;
  if(sheet.qty>left&&left>=1)sheet.qty=left;if(sheet.qty<1)sheet.qty=1;
  const ph=photos(p);
  const cost=sup?null:n(p.cost),pr=price(p),margin=cost===null?null:pr-cost;
  let el=$('bzSheet'),keep=0;if(!el){el=document.createElement('div');el.id='bzSheet';el.addEventListener('click',onSheet);document.body.appendChild(el);}else{el.classList.add('bzx-re');keep=el.querySelector('.bzx-sheet')?.scrollTop||0;}
  el.innerHTML=`<div class="bzx-sheet" role="dialog" aria-modal="true" aria-label="${esc(p.name)}"><div class="bzx-grab"></div>
   <div class="bzx-gal" data-pid="${esc(p.id)}">${ph.length?`<div class="bzx-strip">${ph.map(u=>`<img src="${esc(u)}" alt="" draggable="false">`).join('')}</div>${ph.length>1?`<div class="bzx-dots">${ph.map((u,i)=>`<i class="${i===sheet.photo?'on':''}"></i>`).join('')}</div>`:''}`:`<span>${ic('products')}</span>`}<button type="button" class="bzx-icon bzx-close" data-s="close" aria-label="Close">${ic('close')}</button></div>
   ${ph.length>1?`<div class="bzx-thumbs">${ph.map((u,i)=>`<button type="button" data-s="photo" data-i="${i}" class="${i===sheet.photo?'on':''}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>`:''}
   <div class="bzx-sbody"><b class="bzx-sname">${esc(p.name)}</b><small class="bzx-smeta">${esc(mainCat(p))}${p.category&&p.category!==mainCat(p)?' · '+esc(p.category):''}${sup?' · Supplier order':''}</small>
    <div class="bzx-sprice"><strong>${pr>0?cash(pr):'Price missing'}</strong><span class="${left<1&&!(has&&!v)?'out':''}">${sup?'Order from supplier':has&&!v?`${n(p.qty)} in stock`:left>=1?`${left} available`:'None left'}</span></div>
    ${showProfit()&&cost!==null?`<div class="bzx-cost">Cost ${cash(cost)} · Profit <b class="${margin<0?'neg':''}">${cash(margin)}</b> each</div>`:''}
    ${colors.length?`<div class="bzx-opt"><small>Colour</small><div class="bzx-ochips">${colors.map(c=>{const q2=qtyFor(c,sheet.size);return `<button type="button" data-s="color" data-v="${esc(c)}" class="${sheet.color===c?'on':''}" ${q2>0?'':'disabled'}>${esc(c)}</button>`;}).join('')}</div></div>`:''}
    ${sizes.length?`<div class="bzx-opt"><small>Size</small><div class="bzx-ochips">${sizes.map(s=>{const q2=qtyFor(sheet.color,s);return `<button type="button" data-s="size" data-v="${esc(s)}" class="${sheet.size===s?'on':''}" ${q2>0?'':'disabled'}>${esc(s)}</button>`;}).join('')}</div></div>`:''}
    ${has&&!colors.length&&!sizes.length?`<div class="bzx-opt"><small>Option</small><div class="bzx-ochips">${vs.map(x=>`<button type="button" data-s="vid" data-v="${esc(x.id)}" class="${sheet.vid===x.id?'on':''}" ${n(x.qty)>0?'':'disabled'}>${esc(vLabel(x))}</button>`).join('')}</div></div>`:''}
    <div class="bzx-qrow"><small>Quantity</small><div class="bzx-step"><button type="button" data-s="minus" aria-label="Less">${ic('minus')}</button><b>${sheet.qty}</b><button type="button" data-s="plus" aria-label="More" ${sheet.qty>=left?'disabled':''}>${ic('plus')}</button></div></div>
    <button type="button" class="bzx-main" data-s="add" ${ready?'':'disabled'}>${!avail(p)?'Sold out':pr<=0?'Price missing: sync first':has&&!v?'Choose '+(colors.length&&!sheet.color?'a colour':'a size'):left<1?'All in cart already':`Add to cart · ${cash(pr*sheet.qty)}`}</button>
   </div></div>`;
  if(keep){const sh=el.querySelector('.bzx-sheet');if(sh)sh.scrollTop=keep;}
  const strip=el.querySelector('.bzx-strip');if(strip){strip.scrollLeft=sheet.photo*strip.clientWidth;strip.addEventListener('scroll',onStrip,{passive:true});}
  dragClose(el);
  el.classList.add('open');document.documentElement.classList.add('bzx-lock');
 }
 function onStrip(e){
  const st=e.currentTarget;if(!sheet||!st.clientWidth)return;const i=Math.round(st.scrollLeft/st.clientWidth);if(i===sheet.photo)return;sheet.photo=i;
  const el=$('bzSheet');el?.querySelectorAll('.bzx-dots i').forEach((d,k)=>d.classList.toggle('on',k===i));el?.querySelectorAll('.bzx-thumbs button').forEach((b,k)=>b.classList.toggle('on',k===i));
 }
 function goPhoto(i){const st=$('bzSheet')?.querySelector('.bzx-strip');if(!st)return;st.scrollTo({left:i*st.clientWidth,behavior:'smooth'});}
 // Pull the sheet down to close it (from the handle or the photo, or anywhere when scrolled to the top).
 function dragClose(el){
  if(el.__drag)return;el.__drag=true;let y0=null,x0=0,dy=0,lock='';
  el.addEventListener('touchstart',e=>{const sh=el.querySelector('.bzx-sheet');if(!sh||sh.scrollTop>2||e.target.closest('input,select,textarea'))return;y0=e.touches[0].clientY;x0=e.touches[0].clientX;dy=0;lock='';},{passive:true});
  el.addEventListener('touchmove',e=>{if(y0===null)return;const sh=el.querySelector('.bzx-sheet');const t=e.touches[0];const mx=t.clientX-x0,my=t.clientY-y0;
   if(!lock){if(Math.abs(mx)>8||Math.abs(my)>8)lock=Math.abs(my)>Math.abs(mx)&&my>0?'y':'x';else return;}
   if(lock!=='y'){y0=null;return;}dy=Math.max(0,my);sh.style.transition='none';sh.style.transform=`translateY(${dy}px)`;el.style.background=`rgba(5,10,16,${Math.max(.15,.62-dy/600)})`;},{passive:true});
  el.addEventListener('touchend',()=>{if(y0===null)return;y0=null;const sh=el.querySelector('.bzx-sheet');if(!sh)return;
   if(dy>110){closeSheet();return;}sh.style.transition='transform .22s cubic-bezier(.2,.8,.2,1)';sh.style.transform='';el.style.background='';},{passive:true});
 }
 function closeSheet(){
  const el=$('bzSheet');sheet=null;document.documentElement.classList.remove('bzx-lock');if(!el)return;
  if(el.classList.contains('closing'))return el.remove();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return el.remove();
  el.id='bzSheetClosing';el.classList.add('closing');const sh=el.querySelector('.bzx-sheet');if(sh){sh.style.transition='transform .22s ease-in';sh.style.transform='translateY(105%)';}
  setTimeout(()=>el.remove(),230);
 }
 function addToCart(id,variantId,qty){
  if(!canSell())return toast('Access restricted: you cannot record sales.');
  if(window.BURHAN_ACTIVE_WEBSITE_ORDER)return toast('Finish the website order first.');
  const before=CART().find(x=>x.productId===id&&(x.variantId||null)===(variantId||null));const had=before?n(before.qty):0;
  if(typeof window.addVariantToCart!=='function')return toast('Cart is not ready yet.');
  window.addVariantToCart(id,variantId||null);
  const items=CART();const i=items.findIndex(x=>x.productId===id&&(x.variantId||null)===(variantId||null));
  if(i<0||n(items[i].qty)<=had)return false;
  if(qty>1&&typeof window.changeCartQty==='function')window.changeCartQty(i,qty-1);
  return true;
 }
 function onSheet(e){
  if(e.target.id==='bzSheet')return closeSheet();
  const b=e.target.closest('[data-s]');if(!b||!sheet)return;const a=b.dataset.s;
  const p=(DB().products||[]).find(x=>String(x.id)===String(sheet.id));
  if(a==='close')return closeSheet();
  if(a==='photo'){goPhoto(+b.dataset.i);return;}
  if(a==='color'){sheet.color=sheet.color===b.dataset.v?'':b.dataset.v;sheet.qty=1;return drawSheet();}
  if(a==='size'){sheet.size=sheet.size===b.dataset.v?'':b.dataset.v;sheet.qty=1;return drawSheet();}
  if(a==='vid'){sheet.vid=b.dataset.v;sheet.qty=1;return drawSheet();}
  if(a==='minus'){sheet.qty=Math.max(1,sheet.qty-1);return drawSheet();}
  if(a==='plus'){sheet.qty++;return drawSheet();}
  if(a==='add'&&p){const v=variant(p);if(addToCart(p.id,v?.id||null,sheet.qty)!==false){closeSheet();refresh();}}
 }

 /* ---------- Step 3: checkout ---------- */
 function field(id){return $(id);}
 function setField(id,val,ev){const el=field(id);if(!el)return;el.value=val;el.dispatchEvent(new Event(ev||'input',{bubbles:true}));}
 function payment(){return field('salePayment')?.value||'Cash';}
 let webWas=false;
 const doneLabel=()=>window.BURHAN_ACTIVE_WEBSITE_ORDER?'Complete online order':'Complete Sale';
 const reqDep=()=>{try{return n(window.BURHAN_REQUESTS?.pendingDeposit?.())||0;}catch(e){return 0;}};
 function renderCheckout(){
  const sec=ensure();if(!CART().length){step='pick';return renderPick();}
  const pay=payment();const t=total();const web=window.BURHAN_ACTIVE_WEBSITE_ORDER;webWas=!!web;
  sec.innerHTML=header(web?'Online order':'Checkout','pick')+offlineNote()+(()=>{const rq=window.BURHAN_REQUESTS?.pendingInfo?.();return rq&&!web?`<div class="bzx-weborder bzx-reqdep">${ic('tag')}<span><b>${esc(rq.customer||'Customer')}'s request</b>${rq.deposit>0?` · ${cash(rq.deposit)} deposit already paid. It is taken off what they pay now.`:' · this sale finishes the request.'}</span><button type="button" data-a="nodep">Not this sale</button></div>`:'';})()+(web?`<div class="bzx-weborder">${ic('cart')}<span><b>Order ${esc(web.order_number||'')}</b> · ${esc(web.customer_name||'Customer')}. Items and prices are locked as the customer ordered them. You can add a discount.</span></div>`:'')+`
   <div class="bzx-steps"><span class="done">${ic('check')}Cart</span><i></i><span class="on">Payment</span><i></i><span>Done</span></div>
   <div id="bzxItems" class="bzx-items"></div>
   ${web?'':`<button type="button" class="bzx-addmore" data-a="pick">${ic('plus')}Add more products</button>`}
   <div id="bzxTotals" class="bzx-card bzx-totals"></div>
   <div class="bzx-card"><h3>Payment</h3><div class="bzx-pay">${PAY.map(([v,l])=>`<button type="button" data-pay="${v}" class="${pay===v?'on':''}">${l}</button>`).join('')}</div><div id="bzxPayFields"></div></div>
   <div class="bzx-card"><h3>Customer <small>${pay==='Credit'?'(required for credit)':'(optional, for WhatsApp receipt)'}</small></h3>
    <div class="bzx-two" style="grid-template-columns:minmax(0,2fr) minmax(0,3fr)!important"><label>Name<input id="bzxCust" value="${esc(field('saleCustomer')?.value||'')}" placeholder="Walk-in customer" autocomplete="off"${web?' readonly':''}></label><label>Phone<span style="display:flex;gap:6px;align-items:center"><input id="bzxPhone" style="flex:1;min-width:0;padding-left:10px!important;padding-right:6px!important" inputmode="tel" value="${esc(field('salePhone')?.value||'')}" placeholder="080…" autocomplete="off"${web?' readonly':''}>${!web&&window.BURHAN_ANDROID_PICK_CONTACT?`<button type="button" data-a="contact" aria-label="Choose from phone book" style="flex:0 0 40px;height:44px;padding:0;display:grid;place-items:center;border-radius:12px;border:1px solid var(--bz-line2);background:transparent;color:var(--bz-gold)">${ic('user')}</button>`:''}</span></label></div></div>
   <div class="bzx-actions">${web?`<button type="button" class="bzx-btn ghost danger" data-a="clear">Remove order from cart</button>`:`<button type="button" class="bzx-btn ghost" data-a="hold">${ic('clock')}Hold</button><button type="button" class="bzx-btn ghost danger" data-a="clear">Clear</button>`}</div>
   <div class="bzx-paybar"><button type="button" class="bzx-main" data-a="complete" id="bzxComplete">${ic('check')}<span>${doneLabel()} · ${cash(t)}</span></button></div>`;
  items();totals();payFields();mirrorButton();slide(sec,'checkout');
 }
 async function pickContact(){
  try{
   const c=await window.BURHAN_ANDROID_PICK_CONTACT();if(!c?.phone)return;
   let num=String(c.phone).replace(/[^0-9+]/g,'');num=num.replace(/^\+?234/,'0');
   const ph=$('bzxPhone'),nm=$('bzxCust');
   if(ph){ph.value=num;setField('salePhone',num);}
   if(nm&&c.name){nm.value=c.name;nm.dispatchEvent(new Event('input',{bubbles:true}));setField('saleCustomer',c.name);}
  }catch(e){console.warn(e);window.toast?.('Could not open your phone book.');}
 }
 function items(){
  const box=$('bzxItems');if(!box)return;const prof=showProfit(),web=!!window.BURHAN_ACTIVE_WEBSITE_ORDER;
  box.innerHTML=CART().map((x,i)=>{
   const net=n(x.unitPrice)-n(x.discount),cost=x.unitCost===null||x.unitCost===''||x.unitCost===undefined?null:n(x.unitCost);
   const below=prof&&cost!==null&&net<cost?(cost-net)*n(x.qty):0;
   const p=(DB().products||[]).find(z=>z.id===x.productId);const v=x.variantId&&p?(p.variants||[]).find(z=>z.id===x.variantId):null;
   const left=p&&p.productType!=='supplier'?(v?n(v.qty):n(p.qty)):null;
   return `<div class="bzx-item" data-i="${i}"><div class="bzx-ithumb">${(()=>{const u=(p&&photos(p)[0])||x.photo;return u?`<img src="${esc(u)}" alt="" onerror="this.replaceWith(document.createRange().createContextualFragment(window.BURHAN_SALE.icon))">`:ic('products');})()}</div>
    <div class="bzx-iinfo"><b>${esc(x.name)}</b><small>${esc(x.variantLabel||'')}${x.variantLabel&&left!==null?' · ':''}${left!==null?left+' left':esc(x.supplierName||'Supplier order')}</small>
     <strong>${cash(n(x.qty)*net)}</strong>${n(x.discount)?`<small class="bzx-disc">${cash(x.unitPrice)} − ${cash(x.discount)} discount each</small>`:''}
     ${below?`<span class="bzx-warn">${ic('alert')}Selling ${cash(below)} below cost</span>`:''}</div>
    <div class="bzx-icol">${web?`<b class="bzx-qty">× ${x.qty}</b>`:`<button type="button" class="bzx-x" data-a="remove" aria-label="Remove">${ic('close')}</button><div class="bzx-step sm"><button type="button" data-a="qminus" aria-label="Less">${ic('minus')}</button><b>${x.qty}</b><button type="button" data-a="qplus" aria-label="More">${ic('plus')}</button></div>`}</div>
    ${web&&x.isSupplierSourced?`<div class="bzx-supcost"><label>What you paid the supplier, per unit (₦) <em>*</em><input class="bzx-icost" inputmode="numeric" value="${x.unitCost??''}" placeholder="Enter cost"></label></div>`:''}
    ${web?'':`<details class="bzx-more"${n(x.discount)||x.isSupplierSourced?' open':''}><summary>${staff()?'Item discount':'Change price or discount'}${x.isSupplierSourced?' · supplier cost':''}</summary>${staff()?'':`<label>Selling price per unit (₦)<input class="bzx-iprice" inputmode="numeric" value="${n(x.unitPrice)||''}"></label>`}<div class="bzx-two"><label>Discount per unit (₦)<input class="bzx-idisc" inputmode="numeric" value="${n(x.discount)||''}" placeholder="0"></label>${x.isSupplierSourced?`<label>Supplier cost per unit (₦)<input class="bzx-icost" inputmode="numeric" value="${x.unitCost??''}" placeholder="Enter cost"></label>`:''}</div>${x.isSupplierSourced?`<label class="bzx-check"><input type="checkbox" class="bzx-iexp" ${x.recordPurchaseExpense?'checked':''}> Record purchase as expenditure</label>`:''}</details>`}</div>`;
  }).join('');
 }
 function totals(){
  const box=$('bzxTotals');if(!box)return;const sub=subtotal(),t=total(),pr=profit(),c=cartCount();
  if(!$('bzxDiscount')){
   const disc=field('cartDiscount')?.value||'0';
   box.innerHTML=`<div class="bzx-line"><span id="bzxSubL"></span><b id="bzxSub"></b></div>
    <div class="bzx-line bzx-dline"><span>Discount</span><label class="bzx-mini">−₦<input id="bzxDiscount" inputmode="numeric" value="${esc(n(disc)?disc:'')}" placeholder="0"></label></div>
    ${showProfit()?`<div class="bzx-line"><span>Your profit <small>(owner only)</small></span><b id="bzxProfit"></b></div><div id="bzxBelow"></div>`:''}
    <div class="bzx-line bzx-total"><span>Total</span><strong id="bzxTot"></strong></div>`;
  }
  $('bzxSubL').textContent=`Subtotal · ${c} item${c===1?'':'s'}`;$('bzxSub').textContent=cash(sub);$('bzxTot').textContent=cash(t);
  const pe=$('bzxProfit');if(pe){pe.textContent=pr===null?'Enter supplier cost':cash(pr);pe.className=pr!==null&&pr<0?'neg':'gain';}
  const be=$('bzxBelow');if(be)be.innerHTML=pr!==null&&pr<0?`<div class="bzx-warn">${ic('alert')}This sale is ${cash(-pr)} below cost. You can still sell.</div>`:'';
  const btn=$('bzxComplete');if(btn&&!btn.disabled)btn.querySelector('span').textContent=`${doneLabel()} · ${cash(t)}`;
 }
 function payFields(){
  const box=$('bzxPayFields');if(!box)return;const pay=payment(),t=total();
  if(pay==='Split payment'){
   box.innerHTML=`<div class="bzx-three"><label>Cash (₦)<input id="bzxSplitCash" inputmode="numeric" value="${esc(n(field('splitCash')?.value)||'')}" placeholder="0"></label><label>Transfer (₦)<input id="bzxSplitTransfer" inputmode="numeric" value="${esc(n(field('splitTransfer')?.value)||'')}" placeholder="0"></label><label>POS (₦)<input id="bzxSplitPos" inputmode="numeric" value="${esc(n(field('splitPos')?.value)||'')}" placeholder="0"></label></div><div id="bzxPayNote" class="bzx-note"></div>`;
  }else if(pay==='Credit'){
   const m=field('creditDepositMethod')?.value||'Cash';
   box.innerHTML=`<div class="bzx-two"><label>Paid now (₦)<input id="bzxDeposit" inputmode="numeric" value="${esc(Math.max(0,n(field('creditDeposit')?.value)-reqDep())||'')}" placeholder="0"></label><label>Paid by<select id="bzxDepMethod">${['Cash','POS','Transfer / OPay'].map(x=>`<option ${x===m?'selected':''}>${x}</option>`).join('')}</select></label></div>
    <div class="bzx-two"><label>Due date<input id="bzxDue" type="date" value="${esc(field('creditDue')?.value||'')}"></label><label>Credit limit (optional)<input id="bzxLimit" inputmode="numeric" value="${esc(field('creditLimit')?.value||'')}" placeholder="No limit"></label></div><div id="bzxPayNote" class="bzx-note"></div>`;
  }else{
   box.innerHTML=`<label class="bzx-recv">Amount received (₦)<input id="bzxReceived" inputmode="numeric" value="${esc(F(receivedTouched&&received!==null?received:Math.max(0,t-reqDep())))}"></label>${reqDep()>0?`<small class="bzx-depnote">Deposit ${cash(reqDep())} is added to what you receive now.</small>`:''}<div id="bzxPayNote" class="bzx-note"></div>`;
  }
  syncPay();
 }
 /* Write our fields into the app's own checkout fields. */
 function syncPay(){
  const pay=payment(),t=total(),note=$('bzxPayNote');
  if(pay==='Split payment'){
   const parts=['Cash','Transfer','Pos'].map(k=>n($('bzxSplit'+k)?.value));
   setField('splitCash',String(parts[0]));setField('splitTransfer',String(parts[1]));setField('splitPos',String(parts[2]));
   const s=parts[0]+parts[1]+parts[2]+reqDep();
   if(note)note.innerHTML=s>t?`<span class="loss">Payments add up to ${cash(s)}, more than the total.</span>`:s<t?`<span class="wait">Balance ${cash(t-s)} will be recorded as credit. Customer name needed.</span>`:`<span class="gain">Fully paid.</span>`;
  }else if(pay==='Credit'){
   const d=n($('bzxDeposit')?.value)+reqDep();setField('creditDeposit',String(d));
   if($('bzxDepMethod'))setField('creditDepositMethod',$('bzxDepMethod').value,'change');
   if($('bzxDue'))setField('creditDue',$('bzxDue').value);
   if($('bzxLimit'))setField('creditLimit',$('bzxLimit').value);
   if(note)note.innerHTML=d>t?`<span class="loss">Paid now is more than the total.</span>`:`<span class="wait">Customer will owe ${cash(Math.max(0,t-d))}.</span>`;
  }else{
   const raw=$('bzxReceived')?.value;const r=(raw===undefined||String(raw).trim()===''?0:n(raw))+reqDep();
   setField('salePaid',String(Math.min(r,t)));
   if(note)note.innerHTML=r>t?`<span class="gain big">Change to give: ${cash(r-t)}</span>`:r<t?(r<=0?`<span class="wait">Enter the amount received.</span>`:`<span class="wait">Balance ${cash(t-r)} will be recorded as credit. Customer name needed.</span>`):`<span class="gain">Fully paid.</span>`;
  }
 }
 function mirrorButton(){
  const old=document.querySelector('#sellingPanel button[onclick="completeSale()"]'),btn=$('bzxComplete');if(!old||!btn)return;
  const busy=old.disabled;btn.disabled=busy;btn.classList.toggle('busy',busy);
  btn.querySelector('span').textContent=busy?'Confirming online sale…':`${doneLabel()} · ${cash(total())}`;
 }
 function complete(){
  if(!canSell())return toast('Access restricted: you cannot record sales.');
  const name=$('bzxCust')?.value.trim()||'',phone=$('bzxPhone')?.value.trim()||'';
  setField('saleCustomer',name);setField('salePhone',phone);syncPay();
  // a supplier item needs what you paid the supplier, or the profit is counted too high
  const miss=CART().findIndex(x=>x.isSupplierSourced&&(x.unitCost===null||x.unitCost===undefined||x.unitCost===''||!(n(x.unitCost)>0)));
  if(miss>=0){const row=document.querySelector(`#bzxItems .bzx-item[data-i="${miss}"]`);const d=row?.querySelector('details');if(d)d.open=true;const inp=row?.querySelector('.bzx-icost');if(inp){inp.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>inp.focus(),250);}toast(`Type what you paid the supplier for ${CART()[miss].name||'the supplier item'}.`);return;}
  if(typeof window.completeSale==='function')window.completeSale();
 }

 /* ---------- Step 4: done ---------- */
 function done(id){
  const s=(DB().sales||[]).find(x=>String(x.id)===String(id));if(!s)return;
  $('bzDone')?.remove();
  try{if(window.Capacitor?.Plugins?.Haptics?.notification)window.Capacitor.Plugins.Haptics.notification({type:'SUCCESS'});else navigator.vibrate?.([40,60,90]);}catch(e){}
  const whenTxt=when(new Date(s.date||Date.now()));
  const logo=typeof BURHAN_LOGO!=='undefined'?BURHAN_LOGO:'';
  const el=document.createElement('div');el.id='bzDone';el.className='sale-success-backdrop';
  el.innerHTML=`<div class="bzx-done"><div class="bzx-steps light"><span class="done">${ic('check')}Cart</span><i></i><span class="done">${ic('check')}Payment</span><i></i><span class="on">Done</span></div>
   <div class="bzx-tick"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
   <h2>${s.source==='Website Order'?'Website order completed':'Sale successful'}</h2>
   <div class="bzx-receipt">${logo?`<img src="${logo}" alt="BURHAN">`:''}<small>BURHAN Business Store</small><strong>${cash(s.total)}</strong><span class="bzx-ok">${ic('check')}Successful</span>
    <div class="bzx-rlines"><div><span>Payment</span><b>${esc(s.method)}</b></div><div><span>Amount paid</span><b>${cash(s.paid)}</b></div>${n(s.balance)>0?`<div><span>Balance owed</span><b class="loss">${cash(s.balance)}</b></div>`:''}<div><span>Customer</span><b>${esc(s.customer||'Walk-in')}</b></div><div><span>Reference</span><b>${esc(s.receiptNo||s.id)}</b></div><div><span>Date</span><b>${whenTxt}</b></div>${s.source==='Website Order'?`<div><span>Online order</span><b>${esc(s.orderNumber||'—')}</b></div>`:''}</div></div>
   <div class="bzx-dbtns"><button type="button" class="bzx-btn ghost" data-d="view">${ic('receipt')}View</button><button type="button" class="bzx-btn wa" data-d="wa">${ic('whatsapp')}WhatsApp</button></div>
   ${s.source==='Website Order'&&window.BURHAN_ORDER_WA?`<button type="button" class="bzx-btn wa bzx-owa" data-d="owa">${ic('whatsapp')}Tell customer: collected or delivered</button>`:''}
   <button type="button" class="bzx-main" data-d="new">${ic('plus')}New sale</button></div>`;
  el.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const a=b.dataset.d;
   if(a==='view'){el.remove();window.showReceiptModal?.(s.id);}
   else if(a==='owa'){window.BURHAN_ORDER_WA?.afterComplete(s);}
   else if(a==='wa'){
    const num=typeof window.burhanWhatsAppNumber==='function'?window.burhanWhatsAppNumber(s.phone):'';
    if(num||typeof window.receiptText!=='function'){window.shareReceipt?.(s.id);return;}
    const box=el.querySelector('.bzx-wabox');if(box){box.remove();return;}
    b.closest('.bzx-dbtns').insertAdjacentHTML('afterend',`<div class="bzx-wabox"><label>Customer's WhatsApp number<input id="bzxWaNum" type="tel" inputmode="tel" placeholder="080…" autocomplete="off"></label><div class="bzx-two"><button type="button" class="bzx-btn wa" data-d="wasend">${ic('whatsapp')}Send</button><button type="button" class="bzx-btn ghost" data-d="wapick">Pick contact</button></div></div>`);
    setTimeout(()=>el.querySelector('#bzxWaNum')?.focus(),50);
   }
   else if(a==='wasend'){const num=window.burhanWhatsAppNumber(el.querySelector('#bzxWaNum')?.value||'');if(!num){toast('Enter a valid phone number, like 0803 123 4567.');return;}window.burhanOpenWhatsApp(num,window.burhanWithHub(window.receiptText(s)));}
   else if(a==='wapick'){window.burhanOpenWhatsApp('',window.burhanWithHub(window.receiptText(s)));}
   else{el.remove();step='pick';tab='sell';if(!$('bzSale')?.classList.contains('hidden'))renderPick();}
  });
  document.body.appendChild(el);
 }
 function wrapSuccess(){
  const o=window.showSaleSuccess;if(typeof o!=='function'||o.__bzx)return;
  const w=function(id){if(!window.BURHAN_SALE_CLASSIC){try{done(id);if($('bzDone'))return;}catch(e){console.warn('BURHAN done screen failed',e);}}return o.apply(this,arguments);};
  w.__bzx=true;window.showSaleSuccess=w;
 }

 /* ---------- Events ---------- */
 function onClick(e){
  const t=e.target.closest('[data-tab]');if(t){tab=t.dataset.tab;return renderPick();}
  const c=e.target.closest('[data-cat]');if(c){cat=c.dataset.cat;return renderPick();}
  const zb=e.target.closest('[data-sz]');if(zb){sz=zb.dataset.sz;return renderPick();}
  const p=e.target.closest('[data-pay]');if(p){setField('salePayment',p.dataset.pay,'change');receivedTouched=false;$('bzSale').querySelectorAll('[data-pay]').forEach(b=>b.classList.toggle('on',b===p));payFields();renderCheckoutHead();return;}
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  const prod=b.closest('.bzx-prod')?.dataset.id;const row=b.closest('.bzx-item');const i=row?+row.dataset.i:-1;
  if(a==='home')return window.BURHAN_HOME?.go('home');
  if(a==='pick'){if(window.BURHAN_ACTIVE_WEBSITE_ORDER&&step==='checkout'){window.clearSaleCart?.();return;}step='pick';tab='sell';return renderPick();}
  if(a==='held'){step='pick';tab='held';return renderPick();}
  if(a==='recent')return window.BURHAN_HOME?.product('sales');
  if(a==='checkout'){step='checkout';receivedTouched=false;return renderCheckout();}
  if(a==='contact')return pickContact();
  if(a==='nodep'){window.BURHAN_REQUESTS?.clearPending?.();receivedTouched=false;return renderCheckout();}
  if(a==='sheet'&&prod)return openSheet(prod);
  if(a==='cminus'&&prod){const c=CART();let i=-1;for(let k=c.length-1;k>=0;k--)if(String(c[k].productId)===String(prod)){i=k;break;}if(i>=0){window.changeCartQty?.(i,-1);refresh();}return;}
  if(a==='quick'&&prod){const pr=(DB().products||[]).find(x=>String(x.id)===String(prod));if(!pr)return;if((pr.variants||[]).length)return openSheet(prod);if(addToCart(pr.id,null,1)!==false){refresh();}return;}
  if(a==='resume'){if(typeof window.resumeHeldSale==='function'){window.resumeHeldSale(b.dataset.hid);if(CART().length){step='checkout';tab='sell';receivedTouched=true;received=null;renderCheckout();const paid=n(field('salePaid')?.value);if($('bzxReceived')){$('bzxReceived').value=F(paid||total());syncPay();}}}return;}
  if(a==='delheld'){Promise.resolve(window.deleteHeldSale?.(b.dataset.hid)).then(()=>renderPick());return;}
  if(a==='remove'&&i>=0){window.removeCart?.(i);return refresh();}
  if(a==='qminus'&&i>=0){window.changeCartQty?.(i,-1);return refresh();}
  if(a==='qplus'&&i>=0){window.changeCartQty?.(i,1);return refresh();}
  if(a==='hold'){setField('saleCustomer',$('bzxCust')?.value||'');setField('salePhone',$('bzxPhone')?.value||'');syncPay();window.holdSale?.();if(!CART().length){step='pick';tab='held';renderPick();}return;}
  if(a==='clear'){Promise.resolve(window.clearSaleCart?.()).then(()=>refresh());return;}
  if(a==='complete')return complete();
 }
 function renderCheckoutHead(){const h=$('bzSale')?.querySelector('.bzx-card h3 small');if(h){const pay=payment();const cust=$('bzSale').querySelectorAll('.bzx-card h3 small');cust.forEach(s=>s.textContent=pay==='Credit'?'(required for credit)':'(optional, for WhatsApp receipt)');}}
 function onInput(e){
  const t=e.target;
  if(t.id==='bzxSearch'){q=t.value;return grid();}
  if(t.id==='bzxDiscount'){setField('cartDiscount',t.value===''?'0':t.value);afterCartChange(true);return;}
  if(t.id==='bzxReceived'){receivedTouched=true;received=t.value;return syncPay();}
  if(/^bzx(Split|Deposit|Due|Limit)/.test(t.id))return syncPay();
  if(t.id==='bzxCust')return setField('saleCustomer',t.value);
  if(t.id==='bzxPhone')return setField('salePhone',t.value);
 }
 function onChange(e){
  const t=e.target,row=t.closest('.bzx-item'),i=row?+row.dataset.i:-1;
  if(t.id==='bzxDepMethod')return syncPay();
  if(i<0)return;
  if(t.classList.contains('bzx-iprice')){
   const c=CART()[i],v=n(t.value);if(!c||staff())return;
   if(!(v>0)){toast('Enter a selling price.');return items();}
   if(n(c.discount)>v)c.discount=0;
   window.setCartValue?.(i,'unitPrice',String(v));window.persistSaleDraft?.();items();afterCartChange(true);
  }
  else if(t.classList.contains('bzx-idisc')){window.setCartValue?.(i,'discount',t.value===''?'0':t.value);items();afterCartChange(true);}
  else if(t.classList.contains('bzx-icost')){window.setCartValue?.(i,'unitCost',t.value);items();afterCartChange(true);}
  else if(t.classList.contains('bzx-iexp')){const c=CART()[i];if(c){c.recordPurchaseExpense=t.checked;window.persistSaleDraft?.();}}
 }
 function afterCartChange(keepInputs){
  if(step!=='checkout'||$('bzSale')?.classList.contains('hidden'))return;
  if(!CART().length){step='pick';return renderPick();}
  if(keepInputs){totals();if(!receivedTouched&&$('bzxReceived')){$('bzxReceived').value=F(total());}syncPay();}
 }

 /* ---------- Refresh and open ---------- */
 let rq=false;
 function refresh(){
  if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;
   const sec=$('bzSale');if(!sec||sec.classList.contains('hidden'))return;
   if(step==='checkout'){if(!CART().length){step='pick';
     // the website order was finished or taken out of the cart: back to the orders list
     if(webWas&&!window.BURHAN_ACTIVE_WEBSITE_ORDER){webWas=false;if(window.BURHAN_STORE?.openOrders){window.BURHAN_STORE.openOrders('all');return;}}
     return renderPick();}
    if(!sec.querySelector('#bzxItems'))return renderCheckout();
    const focus=document.activeElement&&sec.contains(document.activeElement)&&document.activeElement.matches('input,select');
    if(!(focus&&document.activeElement.closest('#bzxItems')))items();totals();if(!receivedTouched&&$('bzxReceived')&&!focus){$('bzxReceived').value=F(total());}syncPay();mirrorButton();
   }else{if(!sec.querySelector('#bzxGrid,#bzxHeld'))return renderPick();if(tab==='held')renderHeld();else grid();cartBar();
    const hb=sec.querySelector('[data-tab="held"]');if(hb)hb.textContent=`Held sales (${(DB().heldSales||[]).length})`;}
  });
 }
 function open(opts){
  if(window.BURHAN_SALE_CLASSIC){window.BURHAN_HOME?.product('sale');return;}
  // a website order opens straight at payment, with its items locked
  if(window.BURHAN_ACTIVE_WEBSITE_ORDER&&CART().length)opts={...(opts||{}),checkout:true};
  if(!canSell())return toast('Access restricted: your staff account cannot record sales.');
  ensure();step=opts?.checkout&&CART().length?'checkout':'pick';tab='sell';
  if(typeof window.showTab==='function')window.showTab('bzSale');
  if(step==='checkout')renderCheckout();else renderPick();
  window.scrollTo({top:0,behavior:'instant'});
 }
 function wrap(){
  ['renderCart','renderHeldSales','renderAll','refreshSaleProducts'].forEach(name=>{const o=window[name];if(typeof o==='function'&&!o.__bzx){const w=function(){const r=o.apply(this,arguments);refresh();return r;};w.__bzx=true;window[name]=w;}});
  wrapSuccess();
  const st=window.showTab;if(typeof st==='function'&&!st.__bzx){const w=function(tab){const r=st.apply(this,arguments);coMode();if(tab==='bzSale'&&!$('bzSale')?.classList.contains('hidden')&&!$('bzSale').children.length)renderPick();return r;};w.__bzx=true;window.showTab=w;}
 }
 function start(){
  ensure();wrap();setTimeout(wrap,900);
  // while the keyboard is up in checkout, keep the pay bar out of the way of the boxes
  // Android can close the keyboard without leaving the box (Back or swipe): then the box stays focused,
  // so "typing" is also ended when the screen grows back to full height (the keyboard went away).
  const inBox=()=>{const a=document.activeElement;return !!(a&&a.closest?.('#bzSale')&&a.matches('input:not([type=checkbox]),textarea,select'));};
  let tall=innerHeight,kbSeen=false;
  const vh=()=>Math.min(window.visualViewport?.height||innerHeight,innerHeight);
  const kb=()=>{const h=vh();tall=Math.max(tall,h);const up=h<tall*0.8;if(up)kbSeen=true;
   document.documentElement.classList.toggle('bzx-typing',inBox()&&up);};
  document.addEventListener('focusin',e=>{const t=e.target;if(t.closest?.('#bzSale')&&t.matches('input:not([type=checkbox]),textarea,select')){kbSeen=false;document.documentElement.classList.add('bzx-typing');setTimeout(()=>{if(!kbSeen&&vh()>=tall*0.8)document.documentElement.classList.remove('bzx-typing');},900);}});
  document.addEventListener('focusout',()=>setTimeout(()=>{if(!inBox())document.documentElement.classList.remove('bzx-typing');},120));
  window.visualViewport?.addEventListener('resize',kb);window.addEventListener('resize',kb);
  window.addEventListener('online',refresh);window.addEventListener('offline',()=>{const s=$('bzSale');if(s&&!s.classList.contains('hidden')){step==='checkout'?renderCheckout():renderPick();}});
  window.addEventListener('online',()=>{const s=$('bzSale');if(s&&!s.classList.contains('hidden')){step==='checkout'?renderCheckout():renderPick();}});
  const old=document.querySelector('#sellingPanel button[onclick="completeSale()"]');
  if(old)new MutationObserver(mirrorButton).observe(old,{attributes:true,childList:true,characterData:true,subtree:true});
 }
 function goCheckout(){if(!CART().length)return;step='checkout';receivedTouched=false;received=null;renderCheckout();}
 window.BURHAN_SALE={icon:'',open,refresh,done,checkout:goCheckout,_test:{addToCart,openSheet,complete,syncPay}};
 window.BURHAN_SALE.icon=ic('products');
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
