/* BURHAN Stage 2: Add / Edit Product in 4 short steps.
 * 1 Basics  2 Sizes & colours  3 Price  4 Check & save
 * The wizard only fills the app's existing product form (hidden) and then
 * submits it, so every save rule stays exactly as before: whole-number stock,
 * no duplicate size/colour, variations used in sales cannot be removed, stock
 * history, photo storage, Hub flags and cloud sync.
 * Work in progress is kept when you leave the screen (photos only until the
 * app is closed; text is kept even after a restart).
 */
(function(){
 'use strict';
 if(window.BURHAN_PRODUCT_WIZARD)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??'').replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const toast=m=>{if(typeof window.toast==='function')window.toast(m);};
 const acc=()=>window.BURHAN_ACCESS||{};
 const owner=()=>acc().role==='owner';
 const seeProfit=()=>acc().role!=='staff'||acc().permissions?.['sales.profit.view']===true;
 const uidv=()=>typeof window.uid==='function'?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 const LS='burhan_add_draft_v1';
 const MAINS=()=>Array.isArray(window.BURHAN_MAIN_CATEGORIES)?window.BURHAN_MAIN_CATEGORIES:['Shoes','Bags','Accessories','Other Products'];
 const SIZE_PRESETS={Shoes:['36','37','38','39','40','41','42','43','44','45','46'],Bags:['Small','Medium','Large'],Accessories:['S','M','L','XL'],'Other Products':['S','M','L','XL','XXL']};
 const BASE_COLOURS=['Black','White','Brown','Tan','Navy','Blue','Grey','Red','Green','Cream','Beige','Gold','Silver','Pink'];
 // sizes and colours the owner typed once are kept on this phone (and in backups) for next time
 const custom=()=>{const d=DB();if(!d.customVariants||typeof d.customVariants!=='object')d.customVariants={sizes:{},colors:[]};if(!d.customVariants.sizes)d.customVariants.sizes={};if(!Array.isArray(d.customVariants.colors))d.customVariants.colors=[];return d.customVariants;};
 const uniq=a=>{const m=new Map();a.forEach(x=>{const k=String(x).toLowerCase();if(!m.has(k))m.set(k,x);});return [...m.values()];};
 const sizesFor=main=>uniq([...(SIZE_PRESETS[main]||SIZE_PRESETS['Other Products']),...((custom().sizes||{})[main]||[])]);
 const COLOURS_LIST=()=>uniq([...BASE_COLOURS,...custom().colors]);
 const STEPS=['Basics','Sizes','Price','Save'];
 // swatch drawn as SVG so the theme colour mapper leaves the real colour alone
 const swatch=c=>typeof window.burhanVariantSwatch==='function'&&c?`<svg class="bza-sw" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.2" fill="${esc(window.burhanVariantSwatch(c))}" stroke="rgba(127,127,127,.6)" stroke-width="1.2"/></svg>`:'';

 // ---- state -------------------------------------------------------------
 const slot={new:null,edit:null};let cur='new';let busy=false,inEdit=false,saving=false,resetting=false,note='';
 const blank=()=>({labels:{},editId:'',name:'',main:'Shoes',sub:'',type:'regular',supplier:'',avail:'available',desc:'',hasVar:false,sizes:[],colors:[],q:{},ids:{},keep:[],qty:'',cost:'',price:'',threshold:'',online:true,featured:false,onlinePrice:'',step:1,photos:[],orig:[],dirty:false,photoCount:0});
 const W=()=>slot[cur]||(slot[cur]=blank());
 const key=(c,s)=>JSON.stringify([String(c||'').trim().toLowerCase(),String(s||'').trim().toLowerCase()]);
 const sup=w=>w.type==='supplier';

 function rows(w){
  const out=[],seen=new Set();
  const add=(c,s)=>{const k=key(c,s);if(seen.has(k))return;seen.add(k);out.push({c,s,k,qty:n(w.q[k]),id:w.ids[k]||'',kept:w.keep.includes(k)});};
  if(w.colors.length&&w.sizes.length)w.colors.forEach(c=>w.sizes.forEach(s=>add(c,s)));
  else if(w.sizes.length)w.sizes.forEach(s=>add('',s));
  else if(w.colors.length)w.colors.forEach(c=>add(c,''));
  // existing variations always stay listed (stock history)
  w.keep.forEach(k=>{if(seen.has(k))return;const [c,s]=JSON.parse(k);const orig=w.labels?.[k]||[c,s];add(orig[0],orig[1]);});
  return out;
 }
 function total(w){if(sup(w))return 0;return w.hasVar?rows(w).reduce((a,r)=>a+r.qty,0):n(w.qty);}

 function store(){
  try{
   const data={};['new','edit'].forEach(k=>{const w=slot[k];if(w&&w.dirty){const c={...w,photos:[],orig:[],photoCount:w.photos.length};data[k]=c;}});
   if(data.new||data.edit)localStorage.setItem(LS,JSON.stringify(data));else localStorage.removeItem(LS);
  }catch(e){}
 }
 function load(){try{const d=JSON.parse(localStorage.getItem(LS)||'null');if(d&&typeof d==='object'){['new','edit'].forEach(k=>{if(d[k]&&!slot[k])slot[k]={...blank(),...d[k],photos:[],orig:[]};});}}catch(e){}}
 let storeT=0;function changed(){const w=W();w.dirty=true;clearTimeout(storeT);storeT=setTimeout(store,250);}

 // ---- bridge to the old form -------------------------------------------
 function setVal(id,v){const el=$(id);if(el)el.value=v;}
 function push(w){
  busy=true;
  try{
   setVal('editId',w.editId||'');setVal('pname',w.name);
   setVal('pMainCategory',w.main);if(typeof window.burhanUpdateSubcategoryPicker==='function')window.burhanUpdateSubcategoryPicker(w.sub||'');
   setVal('productType',w.type);if(typeof window.toggleSupplierProductFields==='function')window.toggleSupplierProductFields();
   setVal('supplierName',w.supplier);setVal('supplierAvailability',w.avail);
   setVal('cost',sup(w)?'0':String(w.cost));setVal('price',String(w.price));setVal('qty',String(total(w)));setVal('threshold',String(w.threshold===''?0:w.threshold));
   const ev=$('enableVariants');if(ev)ev.checked=!sup(w)&&w.hasVar;
   const list=(!sup(w)&&w.hasVar)?rows(w).filter(r=>r.qty>0||r.id).map(r=>({id:r.id||(w.ids[r.k]=uidv()),color:String(r.c||'').trim(),size:String(r.s||'').trim(),qty:r.qty})):[];
   try{variantDraft=list;}catch(e){}
   const ov=$('onlineVisible'),fe=$('isFeatured');if(ov)ov.checked=!!w.online;if(fe)fe.checked=!!w.featured;
   setVal('onlinePrice',w.onlinePrice===''||w.onlinePrice==null?'':String(w.onlinePrice));setVal('onlineDescription',w.desc);
   try{productPhotos=[...w.photos];productPhotoOriginals=[...w.orig];photoData=productPhotos[0]||'';}catch(e){}
   if(typeof window.renderPhotoEditor==='function')window.renderPhotoEditor();
  }finally{busy=false;}
 }
 function pull(){
  const w=blank();
  w.editId=$('editId')?.value||'';w.name=$('pname')?.value||'';w.main=$('pMainCategory')?.value||'Shoes';w.sub=$('pcat')?.value||'';
  w.type=$('productType')?.value||'regular';w.supplier=$('supplierName')?.value||'';w.avail=$('supplierAvailability')?.value||'available';
  w.cost=$('cost')?.value||'';w.price=$('price')?.value||'';w.qty=$('qty')?.value||'';w.threshold=$('threshold')?.value||'';
  w.online=!!$('onlineVisible')?.checked;w.featured=!!$('isFeatured')?.checked;w.onlinePrice=$('onlinePrice')?.value||'';w.desc=$('onlineDescription')?.value||'';
  let vd=[];try{vd=Array.isArray(variantDraft)?variantDraft:[];}catch(e){}
  w.hasVar=!!$('enableVariants')?.checked&&vd.length>0;w.labels={};
  vd.forEach(v=>{const c=String(v.color||'').trim(),s=String(v.size||'').trim(),k=key(c,s);w.q[k]=n(v.qty);w.ids[k]=v.id;w.keep.push(k);w.labels[k]=[c,s];
   if(c&&!w.colors.some(x=>x.toLowerCase()===c.toLowerCase()))w.colors.push(c);if(s&&!w.sizes.some(x=>x.toLowerCase()===s.toLowerCase()))w.sizes.push(s);});
  try{w.photos=[...productPhotos];w.orig=[...productPhotoOriginals];}catch(e){}
  return w;
 }

 // ---- validation ---------------------------------------------------------
 function problems(w,step){
  const p={};
  if(step===1){if(sup(w)&&!w.supplier.trim())p.supplier='Type the supplier name';}
  if(step===2&&!sup(w)){
   if(w.hasVar){const r=rows(w);if(!r.length)p.var='Tap a size or a colour. A size is not needed: a colour alone is fine.';else if(!w.editId&&total(w)<=0)p.var='Type how many you have below.';
    if(r.some(x=>!Number.isInteger(x.qty)||x.qty<0))p.var='Stock must be whole numbers';}
   else{if(String(w.qty).trim()==='')p.qty='Type how many you have';else if(!Number.isInteger(n(w.qty))||n(w.qty)<0)p.qty='Stock must be a whole number';}
  }
  if(step===3){
   if(String(w.price).trim()===''||n(w.price)<0)p.price='Type the selling price';
   if(!sup(w)&&(String(w.cost).trim()===''||n(w.cost)<0))p.cost='Type what you paid for one';
  }
  return p;
 }
 const stepOk=(w,s)=>!Object.keys(problems(w,s)).length;
 let shown={};

 // ---- render -------------------------------------------------------------
 const req='<em class="bza-req">Required</em>';
 function field(id,label,input,{required=false,hint=''}={}){const err=shown[id];return `<label class="bza-field${err?' bad':''}" data-f="${id}"><span>${label}${required?req:''}</span>${input}${err?`<small class="bza-err">${ic('alert')}${esc(err)}</small>`:hint?`<small class="bza-hint">${hint}</small>`:''}</label>`;}
 function stepsBar(w){
  return `<div class="bza-steps">${STEPS.map((t,i)=>{const s=i+1,skip=s===2&&sup(w),on=w.step===s,done=!on&&s<w.step&&stepOk(w,s);return `<button type="button" data-go="${s}" class="${on?'on':''} ${done?'done':''} ${skip?'skip':''}"><i>${done?ic('check'):s}</i><span>${t}</span></button>`;}).join('<b></b>')}</div>`;
 }
 function photosHTML(w){
  return `<div class="bza-photos">${Array.from({length:4},(_,i)=>{const src=w.photos[i];
   if(src)return `<div class="bza-ph"><img src="${esc(src)}" alt="Photo ${i+1}"><span class="bza-ph-tag">${i===0?'Cover':i+1}</span><div class="bza-ph-acts"><button type="button" data-ph="edit" data-i="${i}" aria-label="Edit photo">${ic('edit')}</button>${i>0?`<button type="button" data-ph="left" data-i="${i}" aria-label="Move left">${ic('back')}</button>`:''}<button type="button" data-ph="del" data-i="${i}" aria-label="Remove photo">${ic('close')}</button></div></div>`;
   return `<button type="button" class="bza-ph empty" data-ph="add" ${i>w.photos.length?'disabled':''}>${ic('plus')}<small>${i===0?'Cover photo':'Photo '+(i+1)}</small></button>`;}).join('')}</div>
   ${w.photoCount>w.photos.length&&!w.photos.length?'<small class="bza-hint">Photos are not kept after the app closes. Please add them again.</small>':''}`;
 }
 function step1(w){
  const d=DB(),subs=(d.categories||[]).filter(c=>(d.subcategoryParents||{})[c]===w.main);
  const last=!w.editId&&lastProduct();
  const sups=(d.suppliers||[]).map(s=>`<option value="${esc(s.name)}"></option>`).join('');
  return `${last&&!w.name&&!w.dirty?`<button type="button" class="bza-copy" data-act="copy">${ic('restock')}<span><b>Copy last product</b><small>${esc(last.name)}: same category, sizes, colours and prices</small></span></button>`:''}
  <section class="bzx-card"><h3>Photos <small>Up to 4. The first one is the cover.</small></h3>${photosHTML(w)}</section>
  <section class="bzx-card">
   ${field('name','Product title <small>optional</small>',`<div class="bza-title"><input data-k="name" value="${esc(w.name)}" maxlength="90" placeholder="e.g. Classic black loafer" autocomplete="off"><button type="button" class="bza-paste" data-act="pasteName">${ic('copy')}Paste</button></div>`)}
   <div class="bza-label">Category${req}</div>
   <div class="bza-chips" role="group" aria-label="Category">${MAINS().map(m=>`<button type="button" data-main="${esc(m)}" class="${w.main===m?'on':''}">${esc(m)}</button>`).join('')}</div>
   <div class="bza-label">Sub category <small>optional</small></div>
   <div class="bza-chips">${['',...subs].map(s=>`<button type="button" data-sub="${esc(s)}" class="${w.sub===s?'on':''}">${s?esc(s):'None'}</button>`).join('')}<button type="button" class="ghost" data-act="cats">${ic('plus')}Manage</button></div>
   ${field('desc','Description <small>optional · the first 2–3 lines show under the photos</small>',`<div class="bza-desc"><textarea data-k="desc" maxlength="1000" rows="3" placeholder="Material, style, what makes it special">${esc(w.desc)}</textarea><button type="button" class="bza-paste" data-act="paste">${ic('copy')}Paste</button></div>`)}
  </section>
  <section class="bzx-card">
   <label class="bza-switch"><span><b>Supplier product</b><small>Not in my shop. I order it from a supplier when a customer buys.</small></span><input type="checkbox" data-k="type" ${sup(w)?'checked':''}><i></i></label>
   ${field('supplier','Supplier name'+(sup(w)?'':' <small>optional</small>'),`<input data-k="supplier" list="bzaSup" value="${esc(w.supplier)}" maxlength="100" placeholder="Choose or type a supplier" autocomplete="off"><datalist id="bzaSup">${sups}</datalist>`,{required:sup(w)})}
   ${sup(w)?`<div class="bza-label">Supplier has it?</div><div class="bza-chips">${[['available','Available'],['unavailable','Not now'],['discontinued','Stopped']].map(([v,t])=>`<button type="button" data-avail="${v}" class="${w.avail===v?'on':''}">${t}</button>`).join('')}</div>`:''}
  </section>`;
 }
 function chipSet(kind,list,presets,w){
  const sel=new Set(list.map(x=>x.toLowerCase()));
  const extra=list.filter(x=>!presets.some(p=>p.toLowerCase()===x.toLowerCase()));
  const sw=c=>kind==='color'?swatch(c):'';
  let all=[...presets,...extra];
  if(kind==='size'){const num=x=>/^\d+(\.\d+)?$/.test(String(x).trim());if(all.every(num))all=all.slice().sort((a,b)=>Number(a)-Number(b));}
  return `<div class="bza-chips wrap">${all.map(x=>`<button type="button" data-${kind}="${esc(x)}" class="${sel.has(x.toLowerCase())?'on':''}">${sw(x)}${esc(x)}</button>`).join('')}<span class="bza-addchip"><input data-new="${kind}" placeholder="${kind==='size'?'Other size':'Other colour'}" maxlength="24"><button type="button" data-addchip="${kind}" aria-label="Add">${ic('plus')}</button></span></div>`;
 }
 function step2(w){
  if(sup(w))return `<section class="bzx-card"><p class="bza-empty">Supplier products are not in your shop, so there is no stock to count. Tap Next.</p></section>`;
  const r=rows(w),t=total(w);
  const grid=r.length?`<div class="bza-grid-head"><span>${w.colors.length&&w.sizes.length?'Colour / Size':w.sizes.length?'Size':'Colour'}</span><span>How many?</span></div><div class="bza-grid">${r.map(x=>`<div class="bza-row${x.qty>0?' has':''}"><span class="bza-rl">${swatch(x.c)}${esc([x.c,x.s].filter(Boolean).join(' / '))}${x.kept?'<small>saved</small>':''}</span><span class="bzx-step sm"><button type="button" data-q="-1" data-rk="${esc(x.k)}" aria-label="Less" ${x.qty<=0?'disabled':''}>${ic('minus')}</button><input type="number" inputmode="numeric" min="0" step="1" data-rq="${esc(x.k)}" value="${x.qty||''}" placeholder="0"><button type="button" data-q="1" data-rk="${esc(x.k)}" aria-label="More">${ic('plus')}</button></span></div>`).join('')}</div>
   <div class="bza-fill"><span>Same number for all</span><input type="number" inputmode="numeric" min="0" step="1" id="bzaFillN" placeholder="e.g. 2"><button type="button" data-act="fill">Fill</button></div>`:'';
  return `<section class="bzx-card">
   <label class="bza-switch"><span><b>This product has sizes or colours</b><small>Turn off for items that come in one type only.</small></span><input type="checkbox" data-k="hasVar" ${w.hasVar?'checked':''}><i></i></label>
  </section>
  ${w.hasVar?`<section class="bzx-card${shown.var&&!rows(w).length?' bad':''}"><h3>Sizes <small>optional</small></h3><p class="bza-hint">Pick a size, a colour, or both. Bags can have a colour only.</p>${chipSet('size',w.sizes,sizesFor(w.main),w)}
   <h3 class="bza-h3b">Colours <small>optional</small></h3>${chipSet('color',w.colors,COLOURS_LIST(),w)}</section>
   <section class="bzx-card${shown.var?' bad':''}"><h3>Stock for each <small>Leave 0 for ones you don't have</small></h3>${grid||'<p class="bza-empty">Tap the sizes and colours you have above. The list will appear here.</p>'}${shown.var?`<small class="bza-err">${ic('alert')}${esc(shown.var)}</small>`:''}</section>`
  :`<section class="bzx-card">${field('qty','How many do you have?',`<input data-k="qty" type="number" inputmode="numeric" min="0" step="1" value="${esc(w.qty)}" placeholder="0">`,{required:true})}</section>`}
  <div class="bza-total"><span>Total stock</span><b>${t.toLocaleString('en-NG')}</b></div>`;
 }
 function profitHTML(w){
  const c=n(w.cost),p=n(w.price),t=total(w),each=p-c,has=String(w.price).trim()!==''&&(sup(w)||String(w.cost).trim()!=='');
  if(!has||!seeProfit())return '';
  const tone=v=>v>0?'gain':v<0?'neg':'';const pct=p>0?Math.round(each/p*100):0;
  return `<div class="bza-profit"><div class="bzx-line"><span>Profit on one</span><b class="${tone(each)}">${sup(w)?'—':cash(each)}${!sup(w)&&p>0?` <small>(${pct}%)</small>`:''}</b></div>${sup(w)?'':`<div class="bzx-line"><span>Stock value (what you paid)</span><b>${cash(c*t)}</b></div><div class="bzx-line"><span>Profit if all ${t.toLocaleString('en-NG')} sell</span><b class="${tone(each*t)}">${cash(each*t)}</b></div>`}${!sup(w)&&each<0?`<span class="bzx-warn">${ic('alert')}Selling price is below what you paid</span>`:''}</div>`;
 }
 function step3(w){
  return `<section class="bzx-card">
   ${sup(w)?'':field('cost','What you paid for one (₦)',`<input data-k="cost" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(w.cost)}" placeholder="0">`,{required:true})}
   ${field('price','Selling price (₦)',`<input data-k="price" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(w.price)}" placeholder="0">`,{required:true,hint:w.hasVar&&!sup(w)?'One price for all sizes and colours.':''})}
   <div id="bzaProfit">${profitHTML(w)}</div>
  </section>
  ${sup(w)?'':`<section class="bzx-card">${field('threshold','Warn me when stock is down to',`<input data-k="threshold" type="number" inputmode="numeric" min="0" step="1" value="${esc(w.threshold)}" placeholder="e.g. 2">`,{hint:'You will see it in Needs attention on Home. Leave empty for no warning.'})}</section>`}
  ${owner()?`<section class="bzx-card"><h3>Online Hub</h3>
   <label class="bza-switch"><span><b>Publish to Hub</b><small>Customers can see it in your online shop.</small></span><input type="checkbox" data-k="online" ${w.online?'checked':''}><i></i></label>
   <label class="bza-switch"><span><b>Featured</b><small>Show it in the featured section.</small></span><input type="checkbox" data-k="featured" ${w.featured?'checked':''}><i></i></label>
   ${field('onlinePrice','Online price (₦) <small>optional</small>',`<input data-k="onlinePrice" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(w.onlinePrice??'')}" placeholder="Same as selling price">`)}
   ${w.editId?(window.BURHAN_STORE2?.promoRows?.(w.editId,true)||''):'<small class="bza-hint">Banner ad and discount price: open the product after you save it.</small>'}
  </section>`:''}`;
 }
 function step4(w){
  const r=rows(w).filter(x=>x.qty>0),t=total(w),each=n(w.price)-n(w.cost);
  const line=(a,b,cls='')=>`<div class="bzx-line"><span>${a}</span><b class="${cls}">${b}</b></div>`;
  const edit=s=>`<button type="button" class="bza-edit" data-go="${s}">${ic('edit')}Change</button>`;
  return `<section class="bza-review">
   <div class="bza-rv-top">${w.photos[0]?`<img src="${esc(w.photos[0])}" alt="">`:`<span class="bza-rv-nop">${ic('products')}</span>`}<div><b>${w.name.trim()?esc(w.name):'<i>No title</i>'}</b><small>${esc(w.main)}${w.sub?' · '+esc(w.sub):''}${sup(w)?' · Supplier: '+esc(w.supplier):''}</small><small>${w.photos.length} photo${w.photos.length===1?'':'s'}</small></div>${edit(1)}</div>
  </section>
  ${sup(w)?'':`<section class="bzx-card"><h3>Stock ${edit(2)}</h3>${line('Total',t.toLocaleString('en-NG'))}${r.length?`<div class="bza-rv-chips">${r.map(x=>`<span>${esc([x.c,x.s].filter(Boolean).join(' / '))} <b>${x.qty}</b></span>`).join('')}</div>`:''}${line('Warn at',w.threshold===''?'No warning':esc(w.threshold))}</section>`}
  <section class="bzx-card"><h3>Price ${edit(3)}</h3>${sup(w)?'':line('You paid',cash(w.cost))}${line('Selling price',cash(w.price))}${!sup(w)&&seeProfit()?line('Profit on one',cash(each),each>0?'gain':each<0?'neg':''):''}${owner()?line('On the Hub',w.online?(w.featured?'Published · Featured':'Published'):'Hidden'):''}</section>
  ${payHTML(w)}`;
 }
 // New product only: its stock cost can come out of product money (like a restock does).
 const stockCost=w=>Math.round(total(w)*n(w.cost)*100)/100;
 const canPay=w=>owner()&&!w.editId&&!w.trip&&!sup(w)&&stockCost(w)>0&&!!window.BURHAN_BANK;
 function payHTML(w){
  if(!canPay(w))return '';
  const amt=stockCost(w),on=w.payPf!==false,bal=typeof window.BURHAN_productAvailableBalance==='function'?n(window.BURHAN_productAvailableBalance()):0;
  return `<section class="bzx-card"><h3>Product money</h3>
   <label class="bza-switch"><span><b>Pay ${cash(amt)} from product money</b><small>${total(w)} × ${cash(w.cost)}. Turn off if this stock was already paid for.</small></span><input type="checkbox" data-k="payPf" ${on?'checked':''}><i></i></label>
   ${on?`<div class="bzx-line"><span>Product money after</span><b class="${bal-amt<0?'neg':''}">${cash(bal-amt)}</b></div>`:''}</section>`;
 }
 function render(){
  const sec=$('add');if(!sec)return;
  let root=$('bzAdd');
  if(!root){root=document.createElement('div');root.id='bzAdd';sec.insertBefore(root,sec.firstChild);
   root.addEventListener('click',onClick);root.addEventListener('input',onInput);root.addEventListener('change',onChange);
   root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.new){e.preventDefault();addChip(e.target.dataset.new);}});}
  sec.classList.add('bza-on');
  const y=window.scrollY;
  const w=W(),other=cur==='new'?slot.edit:null;
  const body=w.step===1?step1(w):w.step===2?step2(w):w.step===3?step3(w):step4(w);
  root.innerHTML=`<div class="bza-head"><button type="button" class="bza-back" data-act="close" aria-label="Back to stock">${ic('back')}</button><div><h2>${w.editId?'Edit product':'Add product'}</h2><small>Step ${w.step} of 4 · ${STEPS[w.step-1]}</small></div>${w.dirty?`<button type="button" class="bza-ghost" data-act="discard">${w.editId?'Cancel':'Start fresh'}</button>`:''}</div>
   ${other&&other.dirty?`<button type="button" class="bza-banner" data-act="resume">${ic('edit')}<span>You have unsaved changes to <b>${esc(other.name||'a product')}</b>. Tap to continue.</span></button>`:''}
   ${w.trip&&!w.editId?`<div class="bza-note bza-trip">${ic('bag')}<span>From market trip · <b>${esc(w.trip.shopName||'')}</b>. The money is taken when you save.</span></div>`:''}
   ${note?`<div class="bza-note">${ic('check')}<span>${esc(note)}</span></div>`:''}
   ${stepsBar(w)}<div class="bza-body">${body}</div>
   <div class="bza-bar">${w.step>1?`<button type="button" class="bza-prev" data-act="prev">${ic('back')}Back</button>`:''}<button type="button" class="bzx-main" data-act="${w.step<4?'next':'save'}" ${saving?'disabled':''}>${w.step<4?`Next${ic('chev')}`:saving?'Saving…':`${ic('check')}${w.editId?'Save changes':'Add product'}`}</button></div>`;
  note='';
  if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y);
 }
 // ---- events -------------------------------------------------------------
 function goStep(s){
  const w=W();s=Math.max(1,Math.min(4,s));
  if(s>w.step){for(let i=1;i<s;i++){const p=problems(w,i);if(Object.keys(p).length){shown=p;w.step=i;render();scrollFirst();return;}}}
  shown={};w.step=s;changed();render();window.scrollTo({top:0,behavior:'smooth'});
 }
 function scrollFirst(){const el=$('bzAdd')?.querySelector('.bad');if(el){el.scrollIntoView({block:'center',behavior:'smooth'});const i=el.querySelector('input,textarea');if(i&&!/chips/.test(el.className))setTimeout(()=>i.focus({preventScroll:true}),250);}toast('Please fill the part marked in red');}
 function addChip(kind){
  const inp=$('bzAdd')?.querySelector(`[data-new="${kind}"]`);const v=String(inp?.value||'').trim();if(!v)return;
  const w=W(),list=kind==='size'?w.sizes:w.colors;if(!list.some(x=>x.toLowerCase()===v.toLowerCase()))list.push(v);
  try{const c=custom();if(kind==='size'){const l=c.sizes[w.main]=c.sizes[w.main]||[];if(!sizesFor(w.main).some(x=>x.toLowerCase()===v.toLowerCase())){l.push(v);toast(`Size ${v} saved. It will be in your size list next time.`);}}else if(!COLOURS_LIST().some(x=>x.toLowerCase()===v.toLowerCase()))c.colors.push(v);if(typeof window.save==='function')window.save();}catch(e){}
  delete shown.var;changed();render();
 }
 function toggleChip(kind,v){
  const w=W(),list=kind==='size'?w.sizes:w.colors,i=list.findIndex(x=>x.toLowerCase()===v.toLowerCase());
  if(i>=0){
   // never drop a saved variation that still has stock or sales from the list
   const still=w.keep.filter(k=>{const [c,s]=JSON.parse(k);return kind==='size'?s===v.toLowerCase():c===v.toLowerCase();});
   list.splice(i,1);
   if(still.length)toast('Saved ones stay in the list. Set their stock to 0 if you have none.');
  }else list.push(v);
  delete shown.var;changed();render();
 }
 function onClick(e){
  const w=W(),t=e.target;
  const go=t.closest('[data-go]');if(go){const s=+go.dataset.go;if(s<w.step){shown={};w.step=s;render();window.scrollTo({top:0});}else goStep(s);return;}
  const m=t.closest('[data-main]');if(m){if(w.main!==m.dataset.main){w.main=m.dataset.main;w.sub='';changed();render();}return;}
  const sb=t.closest('[data-sub]');if(sb){w.sub=sb.dataset.sub;changed();render();return;}
  const av=t.closest('[data-avail]');if(av){w.avail=av.dataset.avail;changed();render();return;}
  const sz=t.closest('[data-size]');if(sz){toggleChip('size',sz.dataset.size);return;}
  const co=t.closest('[data-color]');if(co){toggleChip('color',co.dataset.color);return;}
  const ac=t.closest('[data-addchip]');if(ac){addChip(ac.dataset.addchip);return;}
  const q=t.closest('[data-q]');if(q){const k=q.dataset.rk;w.q[k]=Math.max(0,n(w.q[k])+ +q.dataset.q);delete shown.var;changed();render();return;}
  const ph=t.closest('[data-ph]');if(ph){photo(ph.dataset.ph,+ph.dataset.i);return;}
  const a=t.closest('[data-act]');if(!a)return;const act=a.dataset.act;
  if(act==='next'){['size','color'].forEach(k=>{if(String($('bzAdd')?.querySelector(`[data-new="${k}"]`)?.value||'').trim())addChip(k);});}
  if(act==='next')return goStep(w.step+(w.step===1&&sup(w)?2:1));
  if(act==='prev'){shown={};w.step=Math.max(1,w.step-(w.step===3&&sup(w)?2:1));render();window.scrollTo({top:0});return;}
  if(act==='save')return save();
  if(act==='copy')return copyLast();
  if(act==='paste')return pasteDesc();
  if(act==='pasteName')return pasteName();
  if(act==='cats')return typeof window.showTab==='function'&&window.showTab('categories');
  if(act==='fill'){const v=$('bzaFillN')?.value;if(String(v).trim()===''||!Number.isInteger(n(v))||n(v)<0)return toast('Type a whole number first');rows(w).forEach(r=>{w.q[r.k]=n(v);});delete shown.var;changed();render();return;}
  if(act==='discard')return discard();
  if(act==='resume'){cur='edit';push(W());render();window.scrollTo({top:0});return;}
  if(act==='close'){if(backToTrip())return;if(window.BURHAN_STOCK?.open)window.BURHAN_STOCK.open();else if(typeof window.showTab==='function')window.showTab('stock');}
 }
 function onInput(e){
  const w=W(),el=e.target;
  if(el.dataset.rq){w.q[el.dataset.rq]=Math.max(0,Math.floor(n(el.value)));delete shown.var;changed();updateTotal();const row=el.closest('.bza-row');if(row)row.classList.toggle('has',n(el.value)>0);return;}
  const k=el.dataset.k;if(!k||el.type==='checkbox')return;
  w[k]=el.value;if(shown[k]){delete shown[k];const f=el.closest('.bza-field');f?.classList.remove('bad');f?.querySelector('.bza-err')?.remove();}
  changed();
  if(k==='qty')updateTotal();
  if((k==='cost'||k==='price')&&w.step===3){const pb=$('bzaProfit');if(pb)pb.innerHTML=profitHTML(w);}
 }
 function onChange(e){
  const w=W(),el=e.target,k=el.dataset.k;if(!k||el.type!=='checkbox')return;
  if(k==='type'){w.type=el.checked?'supplier':'regular';}
  else if(k==='hasVar'){
   if(!el.checked&&w.editId&&w.keep.length){el.checked=true;return toast('This product already has sizes or colours. They must stay to keep its stock history.');}
   w.hasVar=el.checked;
  }
  else w[k]=el.checked;
  if(k==='online'&&!el.checked)w.featured=false;
  delete shown.var;changed();render();
 }
 function updateTotal(){const b=$('bzAdd')?.querySelector('.bza-total b');if(b)b.textContent=total(W()).toLocaleString('en-NG');}

 // ---- photos (the app's own photo tools) ---------------------------------
 function photo(kind,i){
  const w=W();push(w);
  if(kind==='add'){const inp=$('photo');if(!inp)return;if(w.photos.length>=4)return toast('You can add up to 4 photos');inp.disabled=false;return photoChoice(inp);}
  if(kind==='edit'&&typeof window.openProductPhotoEditor==='function')return window.openProductPhotoEditor(i);
  if(kind==='left'&&typeof window.moveProductPhoto==='function')return window.moveProductPhoto(i,-1);
  if(kind==='del'&&typeof window.removeProductPhoto==='function')return window.removeProductPhoto(i);
 }
 // Take a photo or pick from the gallery (newer Android phones open only the gallery for a multi-photo box).
 function photoChoice(inp){
  $('bzPhotoPick')?.remove();
  const el=document.createElement('div');el.id='bzPhotoPick';el.className='bzk-back';
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true" aria-label="Add a photo"><div class="bzd-grab"></div><div class="bzd-head"><div><small>Product photo</small><b>Add a photo</b></div><button type="button" class="bzd-x" data-pp="close" aria-label="Close">✕</button></div>
   <div class="bzk-body"><div class="bzpd-choices"><button type="button" data-pp="cam"><b>${ic('camera')} Take a photo</b><small>Open the camera</small></button><button type="button" data-pp="gal"><b>${ic('image')} From gallery</b><small>Pick up to 4 photos you already have</small></button></div></div></div>`;
  const shut=()=>{el.classList.add('closing');setTimeout(()=>el.remove(),180);};
  el.addEventListener('click',e=>{const b=e.target.closest('[data-pp]');if(e.target===el||b?.dataset.pp==='close')return shut();if(!b)return;shut();
   if(b.dataset.pp==='gal')return inp.click();
   const cam=document.createElement('input');cam.type='file';cam.accept='image/*';cam.setAttribute('capture','environment');cam.style.cssText='position:fixed;left:-9999px;opacity:0';document.body.appendChild(cam);
   cam.addEventListener('change',()=>{const f=cam.files&&cam.files[0];cam.remove();if(!f)return;try{const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));}catch(err){toast('The photo could not be added. Try From gallery.');}});
   cam.click();});
  document.body.appendChild(el);
 }
 function photosChanged(){
  if(busy||saving||resetting||inEdit||!slot[cur])return;
  const w=W();let p=[],o=[];try{p=[...productPhotos];o=[...productPhotoOriginals];}catch(e){return;}
  if(p.join('|')===w.photos.join('|')&&o.length===w.orig.length)return;
  w.photos=p;w.orig=o;w.photoCount=p.length;changed();if($('bzAdd')&&w.step===1&&isOpen())render();
 }
 const isOpen=()=>{const s=$('add');return !!s&&s.isConnected&&!s.classList.contains('hidden')&&s.offsetParent!==null;};

 // ---- copy / discard / save ---------------------------------------------
 function lastProduct(){const ps=(DB().products||[]).slice();if(!ps.length)return null;ps.sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));return ps[0];}
// Paste button under the description: reads the phone's clipboard (Android app: native clipboard;
// browser: the web clipboard). Adds the text after what is already typed.
async function clip(){
 try{
  if(typeof window.BURHAN_CLIPBOARD_READ==='function')return String(await window.BURHAN_CLIPBOARD_READ()||'');
  if(navigator.clipboard?.readText)return String(await navigator.clipboard.readText()||'');
 }catch(e){}
 return '';
}
// Paste button in the title: puts the copied text in the title (one line, up to 90 letters).
async function pasteName(){
 const box=document.querySelector('.bza-title input[data-k="name"]');if(!box)return;
 const text=(await clip()).replace(/\s+/g,' ').trim();
 if(!text){box.focus();toast('Nothing to paste. Copy the title first.');return;}
 const cur=box.value.trim(),next=(cur?cur+' ':'')+text;
 box.value=next.slice(0,90);box.dispatchEvent(new Event('input',{bubbles:true}));
 toast(next.length>90?'Pasted. The end was cut to fit 90 letters.':'Title pasted');
}
async function pasteDesc(){
 const box=document.querySelector('.bza-desc textarea[data-k="desc"]');if(!box)return;
 let text='';
 try{
  if(typeof window.BURHAN_CLIPBOARD_READ==='function')text=await window.BURHAN_CLIPBOARD_READ();
  else if(navigator.clipboard?.readText)text=await navigator.clipboard.readText();
 }catch(e){text='';}
 text=String(text||'').replace(/\r\n?/g,'\n').trim();
 if(!text){box.focus();toast('Nothing to paste. Copy the description first, or press and hold in the box and tap Paste.');return;}
 const cur=box.value.trim(),next=(cur?cur+'\n':'')+text,max=Number(box.maxLength)>0?Number(box.maxLength):1000;
 box.value=next.slice(0,max);
 box.dispatchEvent(new Event('input',{bubbles:true}));
 toast(next.length>max?'Pasted. The end was cut to fit 1000 characters.':'Description pasted');
}
 function copyLast(){
  const p=lastProduct();if(!p)return;const w=W();
  w.main=p.mainCategory||(typeof window.burhanGuessMainCategory==='function'?window.burhanGuessMainCategory(p.category):'Shoes')||'Shoes';
  w.sub=p.category||'';w.type=p.productType==='supplier'?'supplier':'regular';w.supplier=p.supplierName||'';
  w.cost=p.cost!=null?String(p.cost):'';w.price=p.price!=null?String(p.price):'';w.threshold=String(p.threshold??2);
  const v=Array.isArray(p.variants)?p.variants:[];w.hasVar=v.length>0;w.sizes=[];w.colors=[];w.q={};
  v.forEach(x=>{const c=String(x.color||'').trim(),s=String(x.size||'').trim();if(c&&!w.colors.some(y=>y.toLowerCase()===c.toLowerCase()))w.colors.push(c);if(s&&!w.sizes.some(y=>y.toLowerCase()===s.toLowerCase()))w.sizes.push(s);});
  note=`Copied from ${p.name}. Now type the new name and add photos.`;changed();push(w);render();
  setTimeout(()=>$('bzAdd')?.querySelector('[data-k="name"]')?.focus(),60);
 }
 async function discard(){
  const w=W();
  const ok=typeof window.burhanConfirm==='function'?await window.burhanConfirm({title:w.editId?'Cancel changes?':'Start fresh?',message:w.editId?'Your changes to this product will not be saved.':'What you typed will be cleared.',confirmText:w.editId?'Yes, cancel':'Yes, clear'}):window.confirm(w.editId?'Cancel your changes?':'Clear what you typed?');
  if(!ok)return;
  const wasEdit=!!w.editId;slot[cur]=null;store();shown={};
  if(wasEdit){cur='new';if(window.BURHAN_STOCK?.open)window.BURHAN_STOCK.open();else window.showTab?.('stock');return;}
  push(W());render();window.scrollTo({top:0});
 }
 async function save(){
  const w=W();
  for(let s=1;s<=3;s++){const p=problems(w,s);if(Object.keys(p).length){shown=p;w.step=s;render();scrollFirst();return;}}
  if(saving)return;
  saving=true;render();
  const slotName=cur;
  try{
   push(w);
   const idsBefore=new Set((DB().products||[]).map(p=>String(p.id)));
   const form=$('productForm');if(!form)throw new Error('form missing');
   form.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
   await new Promise(r=>setTimeout(r,30));
   for(let i=0;i<600;i++){let b=false;try{b=productSaveBusy;}catch(e){}if(!b)break;await new Promise(r=>setTimeout(r,100));}
   // saved: a new product appeared, or the edit form was reset (the title may be empty now, so not the name field)
   const ok=w.editId?!String($('editId')?.value||''):(DB().products||[]).some(p=>!idsBefore.has(String(p.id)));
   if(ok&&canPay(w)&&w.payPf!==false){try{window.BURHAN_BANK.payNewStock(w.name.trim(),stockCost(w),w.supplier.trim());}catch(e){console.warn('Product money payment skipped',e);}}
   if(ok&&w.trip&&!w.editId){const np=(DB().products||[]).find(p=>!idsBefore.has(String(p.id)));try{window.BURHAN_TRIP?.newSaved?.(w.trip,np||null);}catch(e){console.warn('Market trip sort failed',e);}}
   if(ok&&!w.editId){const np=(DB().products||[]).find(p=>!idsBefore.has(String(p.id)));try{window.BURHAN_CODES?.ensure?.();}catch(e){}const lb=np&&window.BURHAN_CODES?.label?.(np);if(lb)setTimeout(()=>toast(`Product saved · number ${lb}. Write ${lb} on the box.`),400);}
   if(ok){slot[slotName]=null;if(slotName==='edit')cur='new';store();shown={};if(slotName==='edit')setTimeout(()=>window.BURHAN_STOCK?.open?.(),60);}
  }catch(err){console.warn('BURHAN product wizard save failed',err);toast('Product could not be saved. What you typed is still here; please try again.');}
  finally{saving=false;if($('bzAdd')&&isOpen())render();}
 }

 // ---- market trip: open Add product already filled in --------------------------
 function openPrefill(data){
  if(saving)return false;
  const w={...blank(),...data,dirty:true,step:1};
  w.photoCount=w.photos.length;slot.new=w;cur='new';
  const go=()=>{push(W());render();window.scrollTo({top:0});};
  if(typeof window.showTab==='function'){window.showTab('productOverview');setTimeout(()=>{window.BURHAN_PRODUCT_WORKSPACE_V4?.activate?.('add');setTimeout(go,120);},60);}else go();
  return true;
 }
 // ---- hooks into the app ---------------------------------------------------
 // Back from a market-trip product (not saved yet): return to the sort window, nothing is kept
 function backToTrip(){const w=slot.new;if(cur!=='new'||!w||!w.trip||w.editId||saving)return false;const ref=w.trip;slot.new=null;store();shown={};if(window.BURHAN_STOCK?.open)window.BURHAN_STOCK.open();setTimeout(()=>window.BURHAN_TRIP?.resumeSort?.(ref),250);return true;}
 function openNew(){
  if(inEdit||saving)return;
  cur='new';load();push(W());render();
 }
 function wrap(){
  const r=window.resetProductForm;
  if(typeof r==='function'&&!r.__bza){const f=function(){let out;resetting=true;try{out=r.apply(this,arguments);}finally{resetting=false;}if(!inEdit&&!saving){try{openNew();}catch(e){console.warn('BURHAN add screen failed',e);}}return out;};f.__bza=true;window.resetProductForm=f;}
  const ed=window.editProduct;
  if(typeof ed==='function'&&!ed.__bza){const f=function(id){inEdit=true;let out;try{out=ed.apply(this,arguments);}finally{inEdit=false;}
    try{load();const same=slot.edit&&slot.edit.dirty&&String(slot.edit.editId)===String(id);
     if(same){note='Your unsaved changes are kept.';}else if(String($('editId')?.value||'')===String(id)){slot.edit=pull();slot.edit.step=1;}
     else return out;
     cur='edit';push(slot.edit);render();}catch(e){console.warn('BURHAN edit screen failed',e);}
    return out;};f.__bza=true;window.editProduct=f;}
  const rp=window.renderPhotoEditor;
  if(typeof rp==='function'&&!rp.__bza){const f=function(){const out=rp.apply(this,arguments);try{photosChanged();}catch(e){}return out;};f.__bza=true;window.renderPhotoEditor=f;}
 }
 function start(){
  load();wrap();setTimeout(wrap,900);setTimeout(wrap,2500);
  window.addEventListener('beforeunload',store);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)store();});
 }
 window.BURHAN_PRODUCT_WIZARD={render,open:openNew,openPrefill,backToTrip,state:()=>({cur,slot}),_test:{rows,total,problems,push,pull}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
