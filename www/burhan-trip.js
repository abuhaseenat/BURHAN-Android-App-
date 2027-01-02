/* BURHAN Market trip (owner only, owner's plan 2026-12-19).
 * Trip -> shops -> items (photo, price, quantity, optional name/note, pack price).
 * Trip costs (transport, loading, food, other).
 * Nothing touches stock or money until an item is sorted:
 *   New product  -> Add product opens filled in; money is taken when it is saved.
 *   Add to a product I have -> restock with chosen sizes, cost and price.
 *   Delete -> removed from the trip, no money recorded.
 * Money for stock comes from Product, POS, Charging or Personal (POS/Charging/Personal
 * are first moved into product money, so stock is never counted as an expense).
 * A shop paid only in part: the unpaid part is "owed" and paid later with Pay balance
 * (Pay supplier from product money). Trip costs are saved as expenses from the chosen source.
 * Records live in db.marketTrips (phone + daily cloud backups). Photos are small JPEGs kept
 * in their own phone store (never inside the records), copied once to private cloud storage.
 */
(function(){
 'use strict';
 if(window.BURHAN_TRIP)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??'').replace(/,/g,''));return Number.isFinite(x)?Math.round(x*100)/100:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const toast=m=>typeof window.toast==='function'?window.toast(m):console.info(m);
 const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const owner=()=>{const a=window.BURHAN_ACCESS||{};return !!a.userId&&a.role==='owner';};
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const nice=s=>{const d=new Date(String(s).slice(0,10)+'T12:00:00');return isNaN(d)?'':`${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():''}`;};
 const low=s=>String(s||'').trim().toLowerCase();
 const confirmBox=o=>typeof window.burhanConfirm==='function'?window.burhanConfirm(o):Promise.resolve(window.confirm(o.message||o.title));
 const saveDb=()=>{try{return typeof window.save==='function'?window.save()!==false:false;}catch(e){console.warn(e);return false;}};
 const BANK=()=>window.BURHAN_BANK;
 const PAY_WITH=['Opay 1','Opay 2','Moniepoint 1','Moniepoint 2','Cash'];
 const lastWith=()=>{const v=localStorage.getItem('burhan_trip_paywith');return PAY_WITH.includes(v)?v:'Cash';};
 const withChips=(cur,id)=>`<div class="bzmk-h"><span>Paid with</span></div><div class="bzmk-chips bzmk-with" id="${id}">${PAY_WITH.map(w=>`<button type="button" class="${w===cur?'on':''}" data-m="pw" data-mo="${w}">${w}</button>`).join('')}</div>`;
 const readWith=id=>document.querySelector(`#${id} button.on`)?.dataset.mo||lastWith();

 // ---- records ----------------------------------------------------------------
 function trips(){const d=DB();if(!Array.isArray(d.marketTrips))d.marketTrips=[];return d.marketTrips;}
 const T=id=>trips().find(t=>t.id===id)||null;
 const S=(t,id)=>(t?.shops||[]).find(s=>s.id===id)||null;
 const I=(s,id)=>(s?.items||[]).find(i=>i.id===id)||null;
 const itemTotal=i=>Math.round(n(i.qty)*n(i.cost)*100)/100;
 const shopTotal=s=>Math.round(((s.items||[]).reduce((a,i)=>a+itemTotal(i),0)-n(s.adj))*100)/100;
 const paidAtShop=s=>s.paid===null||s.paid===undefined?shopTotal(s):Math.min(n(s.paid),shopTotal(s));
 const paidLater=s=>(s.payLater||[]).reduce((a,p)=>a+n(p.amount),0);
 const owed=s=>Math.max(0,Math.round((shopTotal(s)-paidAtShop(s)-paidLater(s))*100)/100);
 const taken=s=>(s.items||[]).reduce((a,i)=>a+n(i.sorted?.amount),0);
 // money still to take when this item is sorted: only what was paid at the shop
 const toTake=(s,i)=>Math.max(0,Math.min(itemTotal(i),Math.round((paidAtShop(s)-taken(s))*100)/100));
 const unsorted=s=>(s.items||[]).filter(i=>!i.sorted);
 const costsTotal=t=>(t.costs||[]).reduce((a,c)=>a+n(c.amount),0);
 function sums(t){
  const shops=t.shops||[],bought=shops.reduce((a,s)=>a+shopTotal(s),0),costs=costsTotal(t);
  const paidNow=shops.reduce((a,s)=>a+paidAtShop(s),0)+costs,ow=shops.reduce((a,s)=>a+owed(s),0);
  const itemsLeft=shops.reduce((a,s)=>a+(s.done?unsorted(s).length:0),0),costsLeft=(t.costs||[]).filter(c=>!c.sorted).length,toSort=itemsLeft+costsLeft;
  const items=shops.reduce((a,s)=>a+(s.items||[]).length,0);
  return {bought,costs,total:bought+costs,paidNow,owed:ow,toSort,itemsLeft,costsLeft,items,left:n(t.budget)>0?n(t.budget)-paidNow:null};
 }
 function toSortAll(){return trips().reduce((a,t)=>a+sums(t).toSort,0);}
 const openTrip=()=>trips().find(t=>!t.done)||null;
 const openShop=t=>(t?.shops||[]).find(s=>!s.done)||null;

 // ---- photos: own phone store + private cloud copy -----------------------------------
 let picDbP=null;const picMem=new Map(),urlMem=new Map();
 function picDb(){
  if(picDbP)return picDbP;
  picDbP=new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('no photo store'));const r=indexedDB.open('burhan_trip_photos_v1',1);
   r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('p'))r.result.createObjectStore('p');};
   r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}).catch(e=>{picDbP=null;throw e;});
  return picDbP;
 }
 async function picPut(key,data){picMem.set(key,data);const d=await picDb();await new Promise((res,rej)=>{const tx=d.transaction('p','readwrite');tx.objectStore('p').put(data,key);tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}
 async function picGet(key){if(!key)return '';if(picMem.has(key))return picMem.get(key);try{const d=await picDb();const v=await new Promise((res,rej)=>{const r=d.transaction('p','readonly').objectStore('p').get(key);r.onsuccess=()=>res(r.result||'');r.onerror=()=>rej(r.error);});if(v)picMem.set(key,v);return v;}catch(e){return '';}}
 async function picDel(keys){keys=keys.filter(Boolean);if(!keys.length)return;keys.forEach(k=>picMem.delete(k));try{const d=await picDb();await new Promise(res=>{const tx=d.transaction('p','readwrite');keys.forEach(k=>tx.objectStore('p').delete(k));tx.oncomplete=res;tx.onerror=res;});}catch(e){}}
 const BUCKET='burhan-business-testing';
 const client=()=>window.BURHAN_SUPABASE;
 async function cloudUrl(path){
  if(!path)return '';if(urlMem.has(path))return urlMem.get(path);
  try{const {data,error}=await client().storage.from(BUCKET).createSignedUrl(path,3600);if(error||!data?.signedUrl)return '';urlMem.set(path,data.signedUrl);return data.signedUrl;}catch(e){return '';}
 }
 async function cloudDel(paths){paths=paths.filter(Boolean);if(!paths.length||!client())return;try{await client().storage.from(BUCKET).remove(paths);}catch(e){console.warn('Trip photos stay in the cloud for now',e);}}
 // small, clear JPEG: longest side 720 px, quality .62 (about 40-70 KB)
 function shrink(file,max=720,q=.62){
  return new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();
   img.onload=()=>{try{const s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));
     const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);const out=c.toDataURL('image/jpeg',q);c.width=c.height=1;URL.revokeObjectURL(url);res(out);}catch(e){URL.revokeObjectURL(url);rej(e);}};
   img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('This photo could not be read.'));};img.src=url;});
 }
 function pickPhoto(camera){
  document.querySelectorAll('input.bzmk-pick').forEach(x=>x.remove());
  return new Promise(res=>{const inp=document.createElement('input');inp.className='bzmk-pick';inp.type='file';inp.accept='image/*';if(camera)inp.setAttribute('capture','environment');
   inp.style.cssText='position:fixed;left:-9999px;opacity:0';document.body.appendChild(inp);
   let done=false;const fin=v=>{if(done)return;done=true;inp.remove();res(v);};
   inp.addEventListener('change',async()=>{const f=inp.files&&inp.files[0];if(!f)return fin('');try{fin(await shrink(f));}catch(e){toast(e.message||'This photo could not be read.');fin('');}});
   inp.click();});
 }
 // copy photos that are only on this phone to the cloud (quietly, when online)
 let upBusy=false,upT=0;
 const upSoon=()=>{clearTimeout(upT);upT=setTimeout(upload,1500);};
 async function upload(){
  if(upBusy||!owner()||!client()||navigator.onLine===false)return;const biz=window.BURHAN_ACCESS?.businessId;if(!biz)return;
  upBusy=true;let changed=false;
  try{
   for(const t of trips())for(const s of (t.shops||[])){
    const jobs=[...(s.items||[]).map(i=>[i,i.id]),...(s.receipt?[[s.receipt,'receipt-'+s.id]]:[])];
    for(const [o,name] of jobs){
     if(!o.pic||o.picPath||t.cloudCleared)continue;const data=await picGet(o.pic);if(!data)continue;
     const blob=await (await fetch(data)).blob(),path=`${biz}/trips/${t.id}/${name}.jpg`;
     const {error}=await client().storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg',upsert:true,cacheControl:'3600'});
     if(error)throw error;o.picPath=path;changed=true;
    }
   }
  }catch(e){console.warn('Trip photos will upload later',e);}
  finally{upBusy=false;if(changed){saveDb();}}
 }
 async function fillPics(root){
  if(!root)return;
  for(const img of root.querySelectorAll('img[data-pic]')){
   if(img.dataset.done)continue;img.dataset.done='1';
   let src=await picGet(img.dataset.pic);if(!src&&img.dataset.path)src=await cloudUrl(img.dataset.path);
   if(src){img.src=src;img.closest('.bzmk-ph')?.classList.add('has');}
  }
 }
 const picTag=(o,cls='')=>o&&(o.pic||o.picPath)?`<span class="bzmk-ph ${cls}"><img alt="" data-pic="${esc(o.pic||'')}" data-path="${esc(o.picPath||'')}">${ic('image')}</span>`:`<span class="bzmk-ph none ${cls}">${ic('image')}</span>`;

 // ---- sheets -------------------------------------------------------------------
 function sheet(id,head,body,foot){
  let el=$(id);if(el&&el.classList.contains('closing')){el.remove();el=null;}const fresh=!el;
  if(fresh){el=document.createElement('div');el.id=id;el.className='bzk-back bzmk';el.addEventListener('click',onClick);el.addEventListener('input',onInput);el.addEventListener('change',onInput);document.body.appendChild(el);}
  const scroll=el.querySelector('.bzk-body')?.scrollTop||0;
  el.innerHTML=`<div class="bzd-sheet bzk-sheet" role="dialog" aria-modal="true"><div class="bzd-grab"></div><div class="bzd-head">${head}<button type="button" class="bzd-x" data-m="close" aria-label="Close">✕</button></div><div class="bzk-body">${body}</div>${foot?`<div class="bzmk-foot">${foot}</div>`:''}</div>`;
  if(!fresh)el.querySelector('.bzk-body').scrollTop=scroll;
  fillPics(el);return el;
 }
 function close(el){if(typeof el==='string')el=$(el);if(!el||el.classList.contains('closing'))return;el.classList.add('closing');setTimeout(()=>{if(el.classList.contains('closing'))el.remove();},180);}
 const closeAll=()=>document.querySelectorAll('.bzk-back.bzmk').forEach(el=>el.remove());
 const headT=(small,big)=>`<div><small>${esc(small)}</small><b>${esc(big)}</b></div>`;
 function redraw(){if($('bzmHome'))drawHome();if($('bzmTrip'))drawTrip();if($('bzmShop'))drawShop();window.BURHAN_STOCK?.render?.();}

 // ---- 1. trips list -------------------------------------------------------------------
 let cur={trip:'',shop:''};
 function open(){
  if(!owner())return toast('Market trip is for the owner only.');
  const t=openTrip();if(t){cur.trip=t.id;drawHome(true);return openTripSheet(t.id);}
  drawHome(true);
 }
 function drawHome(force){
  if(!force&&!$('bzmHome'))return;
  const list=[...trips()].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));const ot=openTrip();
  const card=t=>{const m=sums(t);const pics=(t.shops||[]).flatMap(s=>s.items||[]).slice(0,3);
   return `<button type="button" class="bzmk-card" data-m="trip" data-id="${t.id}"><span class="bzmk-stack">${pics.length?pics.map(i=>picTag(i)).join(''):`<span class="bzmk-ph none">${ic('bag')}</span>`}</span><span class="bzmk-ct"><b>${esc(t.name||'Trip '+nice(t.date))}</b><small>${nice(t.date)} · ${(t.shops||[]).length} shop${(t.shops||[]).length===1?'':'s'} · ${m.items} item${m.items===1?'':'s'}</small>${!t.done?'<em class="bzmk-chip live">Shopping now</em>':m.toSort?`<em class="bzmk-chip sort">${m.toSort} to sort</em>`:'<em class="bzmk-chip done">Sorted</em>'}${m.owed?`<em class="bzmk-chip owe">Owe ${cash(m.owed)}</em>`:''}</span><strong>${cash(m.total)}</strong></button>`;};
  const body=`${ot?'':`<div class="bzmk-hero bzmk-intro"><span class="bzmk-hico">${ic('bag')}</span><div><b>Going to the market?</b><small>Snap each product with its price and quantity, shop by shop. Sort them into stock when you are back. Nothing touches stock or money until you sort.</small></div></div>`}
   ${list.length?`<div class="bzmk-h"><span>Your trips</span></div>${list.map(card).join('')}`:''}`;
  sheet('bzmHome',headT('Stock','Market trips'),body,ot?`<button type="button" class="bzmk-main" data-m="trip" data-id="${ot.id}">${ic('bag')}Continue trip</button>`:`<button type="button" class="bzmk-main" data-m="newTrip">${ic('plus')}Start a new trip</button>`);
 }
 function newTripSheet(){
  const d=new Date();
  sheet('bzmNew',headT('Market trip','Start a trip'),`
   <label class="bzsu-f">Trip name <small>optional</small><input id="bzmTName" maxlength="60" autocomplete="off" placeholder="Trip ${nice(ymd(d))}"></label>
   <label class="bzsu-f">Money you are taking (₦) <small>optional</small><input id="bzmTBudget" inputmode="decimal" autocomplete="off" placeholder="e.g. 500,000"></label>
   <p class="bzmk-note">${ic('check')}<span>With an amount, you see how much is left while you shop.</span></p>`,
   `<button type="button" class="bzmk-main" data-m="startTrip">${ic('check')}Start trip</button>`);
  setTimeout(()=>$('bzmTName')?.focus(),250);
 }
 function startTrip(){
  if(openTrip())return toast('Finish your open trip first.');
  const t={id:uid(),name:String($('bzmTName')?.value||'').trim(),date:ymd(new Date()),createdAt:new Date().toISOString(),budget:n($('bzmTBudget')?.value)||0,done:false,shops:[],costs:[]};
  trips().push(t);if(!saveDb()){trips().pop();return toast('The trip could not be saved.');}
  close('bzmNew');cur.trip=t.id;drawHome(true);openTripSheet(t.id);setTimeout(()=>newShopSheet(),250);
 }

 // ---- 2. trip page ------------------------------------------------------------------------
 function openTripSheet(id){cur.trip=id;drawTrip(true);}
 function drawTrip(force){
  if(!force&&!$('bzmTrip'))return;
  const t=T(cur.trip);if(!t){close('bzmTrip');return;}
  const m=sums(t),os=openShop(t);
  const bud=m.left!==null?(()=>{const pct=Math.max(0,Math.min(100,Math.round(m.paidNow/n(t.budget)*100)));return `<div class="bzmk-bud${m.left<0?' over':''}"><div><span>Spent ${cash(m.paidNow)} of ${cash(t.budget)}</span><b>${m.left<0?'Over by '+cash(-m.left):cash(m.left)+' left'}</b></div><i><u style="width:${pct}%"></u></i></div>`;})():'';
  const shop=s=>{const st=shopTotal(s),ow=owed(s),us=unsorted(s).length,pics=(s.items||[]).slice(0,3);
   return `<button type="button" class="bzmk-card" data-m="shop" data-id="${s.id}"><span class="bzmk-stack">${pics.length?pics.map(i=>picTag(i)).join(''):`<span class="bzmk-ph none">${ic('shop')}</span>`}</span><span class="bzmk-ct"><b>${esc(s.name)}</b><small>${(s.items||[]).length} item${(s.items||[]).length===1?'':'s'}${s.phone?' · '+esc(s.phone):''}</small>${!s.done?'<em class="bzmk-chip live">Shopping now</em>':us?`<em class="bzmk-chip sort">${us} to sort</em>`:'<em class="bzmk-chip done">Sorted</em>'}${ow?`<em class="bzmk-chip owe">Owe ${cash(ow)}</em>`:''}</span><strong>${cash(st)}</strong></button>`;};
  const cost=c=>`<div class="bzmk-row"><span class="bzmk-rico">${ic(c.kind==='Transport'?'charging':c.kind==='Food'?'bag':'expenses')}</span><div><b>${esc(c.kind)}</b><small>${c.note?esc(c.note)+' · ':''}${c.paidWith?esc(c.paidWith)+' · ':''}${c.sorted?'Recorded from '+esc(srcName(c.sorted.source)):'Not recorded yet'}</small></div><strong>${cash(c.amount)}</strong>${c.sorted?`<span class="bzmk-ok">${ic('check')}</span>`:`<button type="button" class="bzmk-mini" data-m="costSort" data-id="${c.id}">Record</button>`}<button type="button" class="bzmk-icon" data-m="costDel" data-id="${c.id}" aria-label="Delete cost">${ic('trash')}</button></div>`;
  const body=`<div class="bzmk-hero"><small>${t.done?'Trip total':'Spent so far'}</small><b class="bzmk-big">${cash(m.total)}</b>
    <div class="bzmk-stats"><div><small>Products</small><b>${cash(m.bought)}</b></div><div><small>Trip costs</small><b>${cash(m.costs)}</b></div><div><small>You owe</small><b class="${m.owed?'loss':''}">${cash(m.owed)}</b></div></div>${bud}</div>
   ${m.toSort&&t.done?`<p class="bzmk-note gold">${ic('alert')}<span>${[m.itemsLeft?`<b>${m.itemsLeft} product${m.itemsLeft===1?'':'s'} to sort.</b>`:'',m.costsLeft?`<b>${m.costsLeft} trip cost${m.costsLeft===1?'':'s'} to record.</b>`:''].filter(Boolean).join(' ')} Tap the button below to do them one by one.</span></p>`:''}
   <div class="bzmk-h"><span>Shops</span>${!t.done&&!os?`<button type="button" data-m="newShop">${ic('plus')}Add shop</button>`:''}</div>
   ${(t.shops||[]).length?(t.shops||[]).map(shop).join(''):`<p class="bzmk-empty">${ic('shop')}<span>No shops yet. Tap <b>Start shop</b> when you get to the first one.</span></p>`}
   <div class="bzmk-h"><span>Trip costs</span><button type="button" data-m="newCost">${ic('plus')}Add cost</button></div>
   ${(t.costs||[]).length?`<div class="bzmk-list">${t.costs.map(cost).join('')}</div>`:`<p class="bzmk-empty small">Transport, loading, food or anything else for this trip.</p>`}
   <div class="bzmk-acts">
    <button type="button" data-m="share">${ic('whatsapp')}Share on WhatsApp</button>
    ${t.done?`<button type="button" data-m="reopenTrip">${ic('edit')}Reopen trip</button>`:''}
    <button type="button" class="danger" data-m="delTrip">${ic('trash')}Delete trip</button>
   </div>`;
  const foot=t.done?(m.itemsLeft?`<button type="button" class="bzmk-main" data-m="sortTrip">${ic('restock')}Sort products · ${m.itemsLeft} left</button>`:m.costsLeft?`<button type="button" class="bzmk-main" data-m="sortTrip">${ic('expenses')}Record trip costs · ${m.costsLeft} left</button>`:''):os?`<div class="bzmk-two"><button type="button" class="bzmk-ghost" data-m="finishTrip">${ic('check')}Finish trip</button><button type="button" class="bzmk-main" data-m="shop" data-id="${os.id}">${ic('camera')}Continue shopping</button></div>`:`<div class="bzmk-two"><button type="button" class="bzmk-ghost" data-m="finishTrip">${ic('check')}Finish trip</button><button type="button" class="bzmk-main" data-m="newShop">${ic('shop')}Start shop</button></div>`;
  sheet('bzmTrip',headT(nice(t.date),t.name||'Market trip'),body,foot);
 }

 // ---- 3. shops ---------------------------------------------------------------------------
 function suppliers(){const d=DB(),map=new Map();(d.suppliers||[]).forEach(s=>{if(s&&s.name)map.set(low(s.name),{name:s.name,phone:s.phone||''});});trips().forEach(t=>(t.shops||[]).forEach(s=>{if(s.name&&!/^shop \d+$/i.test(s.name)&&!map.has(low(s.name)))map.set(low(s.name),{name:s.name,phone:s.phone||''});}));return [...map.values()];}
 function recentShops(){const seen=new Set(),out=[];[...trips()].reverse().forEach(t=>[...(t.shops||[])].reverse().forEach(s=>{const k=low(s.name);if(s.name&&!/^shop \d+$/i.test(s.name)&&!seen.has(k)){seen.add(k);out.push(s.name);}}));return out.slice(0,8);}
 function newShopSheet(){
  const t=T(cur.trip);if(!t)return;const num=(t.shops||[]).length+1,list=suppliers(),rec=recentShops();
  sheet('bzmShopNew',headT('Market trip','Start shop '+num),`
   <label class="bzsu-f">Shop name <small>optional</small><input id="bzmSName" list="bzmSList" maxlength="80" autocomplete="off" placeholder="Shop ${num}"><datalist id="bzmSList">${list.map(s=>`<option value="${esc(s.name)}"></option>`).join('')}</datalist></label>
   ${rec.length?`<div class="bzmk-chips">${rec.map(s=>`<button type="button" data-m="pickShop" data-name="${esc(s)}">${esc(s)}</button>`).join('')}</div>`:''}
   <label class="bzsu-f">Phone <small>optional</small><input id="bzmSPhone" inputmode="tel" maxlength="20" autocomplete="off" placeholder="080…"></label>`,
   `<button type="button" class="bzmk-main" data-m="startShop">${ic('camera')}Start shop</button>`);
 }
 function startShop(){
  const t=T(cur.trip);if(!t)return;if(openShop(t))return toast('Finish the shop you are in first.');
  const name=String($('bzmSName')?.value||'').trim()||'Shop '+((t.shops||[]).length+1);
  const s={id:uid(),name,phone:String($('bzmSPhone')?.value||'').trim(),createdAt:new Date().toISOString(),done:false,paid:null,payLater:[],receipt:null,items:[]};
  t.shops.push(s);if(!saveDb()){t.shops.pop();return toast('The shop could not be saved.');}
  close('bzmShopNew');cur.shop=s.id;drawTrip();drawShop(true);
 }
 function openShopSheet(id){cur.shop=id;drawShop(true);}
 function drawShop(force){
  if(!force&&!$('bzmShop'))return;
  const t=T(cur.trip),s=S(t,cur.shop);if(!s){close('bzmShop');return;}
  const st=shopTotal(s),ow=owed(s);
  const tile=i=>`<button type="button" class="bzmk-tile${i.sorted?' sorted':''}" data-m="item" data-id="${i.id}">${picTag(i,'sq')}<span class="bzmk-tt"><b>${cash(itemTotal(i))}</b><small>${n(i.qty)} × ${cash(i.cost)}</small>${i.name?`<small class="nm">${esc(i.name)}</small>`:''}</span>${i.sorted?`<em class="bzmk-tick">${ic('check')}</em>`:''}</button>`;
  const items=s.items||[];
  const paidLine=s.done?`<div class="bzmk-stats"><div><small>Paid at shop${s.paidWith?' · '+esc(s.paidWith):''}</small><b>${cash(paidAtShop(s))}</b></div><div><small>Paid later</small><b>${cash(paidLater(s))}</b></div><div><small>You owe</small><b class="${ow?'loss':''}">${cash(ow)}</b></div></div>`:'';
  const body=`<div class="bzmk-hero"><small>${s.done?'Shop total':'Total in this shop'}</small><b class="bzmk-big">${cash(st)}</b>${n(s.discount)?`<p class="bzmk-sub">Discount ${cash(s.discount)} taken off</p>`:''}${paidLine}
    ${!s.done&&T(cur.trip)?.budget?(()=>{const m=sums(t);return `<p class="bzmk-sub ${m.left<0?'loss':''}">${m.left<0?'Over budget by '+cash(-m.left):cash(m.left)+' left of your trip money'}</p>`;})():''}</div>
   ${s.done&&unsorted(s).length?`<p class="bzmk-note gold">${ic('alert')}<span>Tap a product to sort it into stock, or to fix its price.</span></p>`:''}
   <div class="bzmk-h"><span>${items.length} item${items.length===1?'':'s'}</span>${s.done?'':`<button type="button" data-m="gallery">${ic('image')}From gallery</button>`}</div>
   ${items.length?`<div class="bzmk-grid">${items.map(tile).join('')}</div>`:`<p class="bzmk-empty">${ic('camera')}<span>Snap the first product. Then type its price and how many.</span></p>`}
   ${s.done?`<div class="bzmk-h"><span>Receipt</span></div>${s.receipt?`<button type="button" class="bzmk-receipt" data-m="viewReceipt">${picTag(s.receipt,'wide')}</button><div class="bzmk-acts"><button type="button" data-m="receipt">${ic('camera')}Change receipt</button></div>`:`<div class="bzmk-acts"><button type="button" data-m="receipt">${ic('receipt')}Snap the shop's receipt</button></div>`}`:''}
   <div class="bzmk-acts">
    ${s.done&&ow?`<button type="button" class="gold" data-m="payBal">${ic('products')}Pay balance · ${cash(ow)}</button>`:''}
    ${shopPhone(s)?`<button type="button" data-m="waShop">${ic('whatsapp')}WhatsApp ${esc(s.name)}</button>`:''}
    ${s.done?`<button type="button" data-m="editShop">${ic('edit')}Change paid amount or name</button>`:''}
    ${s.done?`<button type="button" data-m="addMore">${ic('camera')}Add a product I forgot</button>`:''}
    ${s.done&&unsorted(s).length>1?`<button type="button" data-m="sortAll">${ic('restock')}Sort one by one</button>`:''}
    <button type="button" class="danger" data-m="delShop">${ic('trash')}Delete shop</button>
   </div>`;
  const foot=s.done?'':`<div class="bzmk-two"><button type="button" class="bzmk-ghost" data-m="finishShop" ${items.length?'':'disabled'}>${ic('check')}Finish shop</button><button type="button" class="bzmk-main" data-m="snap">${ic('camera')}Snap product</button></div>`;
  sheet('bzmShop',headT(t.name||'Market trip · '+nice(t.date),s.name),body,foot);
 }

 // ---- 4. item entry ----------------------------------------------------------------------
 let draft=null; // {shop, id?, pic, picPath, qty, cost, name, pack:{on,packs,per,price}}
 async function snap(camera){
  const t=T(cur.trip),s=S(t,cur.shop);if(!s)return;
  const pic=await pickPhoto(camera);if(!pic)return;
  draft={id:'',pic,picPath:'',qty:1,cost:'',name:'',note:'',pack:{on:false,packs:1,per:'6',price:''},data:pic};
  drawItem();
 }
 function editItem(id,force){
  const s=S(T(cur.trip),cur.shop),i=I(s,id);if(!i)return;
  if(s.done&&!force){return sortSheet(id);}
  if(i.sorted)return toast('This product is already sorted into stock. It cannot change now.');
  draft={id:i.id,pic:i.pic||'',picPath:i.picPath||'',qty:n(i.qty)||1,cost:String(n(i.cost)||''),name:i.name||'',note:i.note||'',pack:i.pack?{on:true,packs:i.pack.packs,per:i.pack.per,price:i.pack.price}:{on:false,packs:1,per:'6',price:''},data:''};
  drawItem();
 }
 function calc(){const d=draft;if(d.pack.on){const per=Math.max(0,Math.round(n(d.pack.per))),packs=Math.max(0,Math.round(n(d.pack.packs)));return {qty:per*packs,cost:per?Math.round(n(d.pack.price)/per*100)/100:0};}return {qty:Math.max(0,Math.round(n(d.qty))),cost:n(d.cost)};}
 function lastPrice(name,skip){
  const k=low(name);if(k.length<3)return '';let best=null;
  trips().forEach(t=>(t.shops||[]).forEach(s=>(s.items||[]).forEach(i=>{if(i.id!==skip&&low(i.name)===k&&(!best||String(i.at)>String(best.i.at)))best={i,s,t};})));
  if(best)return `Last time ${cash(best.i.cost)} each at ${esc(best.s.name)}, ${nice(best.t.date)}`;
  const p=(DB().products||[]).find(p=>low(p.name)===k);
  return p&&n(p.cost)?`In stock at ${cash(p.cost)} each (your last cost)`:'';
 }
 function drawItem(){
  const d=draft;if(!d)return;const c=calc(),hint=lastPrice(d.name,d.id);
  const names=[...new Set([...(DB().products||[]).map(p=>p.name),...trips().flatMap(t=>(t.shops||[]).flatMap(s=>(s.items||[]).map(i=>i.name)))].filter(Boolean))].slice(0,300);
  const body=`<button type="button" class="bzmk-big-pic" data-m="retake">${d.data?`<img alt="" src="${d.data}">`:`<span class="bzmk-ph wide has"><img alt="" data-pic="${esc(d.pic)}" data-path="${esc(d.picPath)}"></span>`}<em>${ic('camera')}Retake</em></button>
   <label class="bza-switch bzb-once bzmk-sw"><span><b>Bought by pack</b><small>Shoes usually come 6 in a pack. The cost of one piece is worked out.</small></span><input type="checkbox" data-f="packOn" ${d.pack.on?'checked':''}><i></i></label>
   ${d.pack.on?`<div class="bzmk-3">
     <label class="bzsu-f">Packs<input data-f="packs" inputmode="numeric" value="${esc(d.pack.packs)}"></label>
     <label class="bzsu-f">Pieces in 1 pack<input data-f="per" inputmode="numeric" value="${esc(d.pack.per)}" placeholder="6"></label>
     <label class="bzsu-f">Price of 1 pack<input data-f="packPrice" inputmode="decimal" value="${esc(d.pack.price)}" placeholder="₦"></label></div>`:`
    <label class="bzsu-f">Price of one (₦)<input class="bzmk-price" data-f="cost" inputmode="decimal" autocomplete="off" value="${esc(d.cost)}" placeholder="0"></label>
    <div class="bzmk-qty"><span>How many</span><div><button type="button" data-m="qty" data-d="-1" aria-label="One less">${ic('minus')}</button><input data-f="qty" inputmode="numeric" value="${esc(d.qty)}"><button type="button" data-m="qty" data-d="1" aria-label="One more">${ic('plus')}</button></div></div>`}
   <label class="bzsu-f">Name or note <small>optional</small><input data-f="name" list="bzmNames" maxlength="80" autocomplete="off" value="${esc(d.name)}" placeholder="e.g. Black loafers"><datalist id="bzmNames">${names.map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist></label>
   <p class="bzmk-note gold" id="bzmLast" ${hint?'':'hidden'}>${ic('clock')}<span>${hint}</span></p>
   <div class="bzmk-total" id="bzmItemTot"><span>${c.qty} × ${cash(c.cost)}</span><b>${cash(c.qty*c.cost)}</b></div>
   ${d.id?`<div class="bzmk-acts"><button type="button" class="danger" data-m="delItem">${ic('trash')}Delete this product</button></div>`:''}`;
  const foot=d.id?`<button type="button" class="bzmk-main" data-m="saveItem">${ic('check')}Save changes</button>`:`<div class="bzmk-two"><button type="button" class="bzmk-ghost" data-m="saveItem">${ic('check')}Save</button><button type="button" class="bzmk-main" data-m="saveNext">${ic('camera')}Save & snap next</button></div>`;
  sheet('bzmItem',headT(S(T(cur.trip),cur.shop)?.name||'Shop',d.id?'Change product':'New product'),body,foot);
  if(!d.id&&!d.pack.on)setTimeout(()=>{const f=document.querySelector('#bzmItem [data-f="cost"]');if(f&&!f.value)f.focus();},260);
 }
 function itemTot(){const c=calc(),el=$('bzmItemTot');if(el)el.innerHTML=`<span>${c.qty} × ${cash(c.cost)}</span><b>${cash(c.qty*c.cost)}</b>`;const h=$('bzmLast');if(h){const v=lastPrice(draft.name,draft.id);h.hidden=!v;h.querySelector('span').innerHTML=v;}}
 async function saveItem(next){
  const t=T(cur.trip),s=S(t,cur.shop),d=draft;if(!s||!d)return;const c=calc();
  if(!(c.cost>0)){document.querySelector('#bzmItem [data-f="cost"],#bzmItem [data-f="packPrice"]')?.closest('.bzsu-f')?.classList.add('miss');return toast(d.pack.on?'Type the price of one pack.':'Type the price of one.');}
  if(!(c.qty>0))return toast(d.pack.on?'Type the packs and pieces in one pack.':'Type how many.');
  let i=d.id?I(s,d.id):null;const isNew=!i;
  if(isNew)i={id:uid(),at:new Date().toISOString(),sorted:null};
  if(d.data){const key='trip:'+i.id;try{await picPut(key,d.data);}catch(e){return toast('The photo could not be saved on this phone.');}if(i.picPath){cloudDel([i.picPath]);i.picPath='';}i.pic=key;}
  i.qty=c.qty;i.cost=c.cost;i.name=String(d.name||'').trim();i.pack=d.pack.on?{packs:Math.round(n(d.pack.packs)),per:Math.round(n(d.pack.per)),price:n(d.pack.price)}:null;
  if(isNew)s.items.push(i);
  if(!saveDb()){if(isNew)s.items.pop();return toast('Not saved. Please try again.');}
  upSoon();draft=null;
  if(next){close('bzmItem');drawShop();drawTrip();toast(`Saved · ${cash(itemTotal(i))}`);snap(true);}else{close('bzmItem');drawShop();drawTrip();}
 }
 async function delItem(id){
  const t=T(cur.trip),s=S(t,cur.shop),i=I(s,id);if(!i)return false;
  if(!await confirmBox({title:'Delete this product?',message:'It is removed from this shop. No stock or money changes.',confirmText:'Delete',danger:true}))return false;
  s.items=s.items.filter(x=>x.id!==id);saveDb();picDel([i.pic]);cloudDel([i.picPath]);close('bzmItem');close('bzmSort');drawShop();drawTrip();return true;
 }

 // ---- 5. finish shop: what was paid, receipt, keep as supplier ----------------------------------
 function finishShopSheet(edit){
  const s=S(T(cur.trip),cur.shop);if(!s)return;const st=shopTotal(s),part=s.paid!==null&&s.paid!==undefined;
  const known=(DB().suppliers||[]).some(x=>x&&low(x.name)===low(s.name));
  sheet('bzmFin',headT(s.name,edit?'Change shop':'Finish shop'),`
   <div class="bzmk-hero"><small>Shop total</small><b class="bzmk-big">${cash(st)}</b><p class="bzmk-sub">${(s.items||[]).length} item${(s.items||[]).length===1?'':'s'}</p></div>
   ${edit?`<label class="bzsu-f">Shop name<input id="bzmFName" maxlength="80" value="${esc(s.name)}"></label><label class="bzsu-f">Phone <small>optional</small><input id="bzmFPhone" inputmode="tel" maxlength="20" value="${esc(s.phone||'')}"></label>`:''}
   ${(s.items||[]).some(i=>i.sorted)?(n(s.discount)?`<p class="bzmk-note">${ic('check')}<span>Discount ${cash(s.discount)} already taken off.</span></p>`:''):`<label class="bzsu-f">Got a discount? Final price (₦) <small>optional</small><input id="bzmFFinal" inputmode="decimal" autocomplete="off" placeholder="${esc(st)}"></label><p class="bzmk-note" id="bzmFinSay" hidden></p>${n(s.discount)?`<p class="bzmk-note">${ic('check')}<span>Discount so far: ${cash(s.discount)}</span></p>`:''}`}
   <div class="bzmk-h"><span>How much did you pay?</span></div>
   <div class="bzmk-seg"><button type="button" class="${part?'':'on'}" data-m="paidAll">Paid all</button><button type="button" class="${part?'on':''}" data-m="paidPart">Paid part</button></div>
   <div id="bzmPartBox" ${part?'':'hidden'}><label class="bzsu-f">Amount paid (₦)<input id="bzmFPaid" inputmode="decimal" autocomplete="off" value="${part?esc(n(s.paid)):''}" placeholder="0"></label><p class="bzmk-note" id="bzmOweSay">${ic('alert')}<span>The rest is saved as money you owe ${esc(s.name)}.</span></p></div>
   ${withChips(s.paidWith||lastWith(),'bzmFWith')}
   ${!/^shop \d+$/i.test(s.name)&&!known&&!edit?`<label class="bza-switch bzb-once bzmk-sw"><span><b>Save ${esc(s.name)} to my suppliers</b><small>Next time, pick it from the list.</small></span><input type="checkbox" id="bzmFSup" checked><i></i></label>`:''}
   ${!edit&&!s.receipt?`<div class="bzmk-acts"><button type="button" data-m="receipt">${ic('receipt')}Snap the receipt <small>optional</small></button></div>`:''}`,
   `<button type="button" class="bzmk-main" data-m="${edit?'saveShopEdit':'doFinishShop'}">${ic('check')}${edit?'Save':'Finish shop'}</button>`);
 }
 // final price after bargaining: every product's price goes down by the same share (only before any is sorted)
 function readFinal(s){
  const raw=String($('bzmFFinal')?.value||'').replace(/,/g,'').trim();if(!raw)return {ok:true,fin:null};
  const v=n(raw),st=shopTotal(s);
  if(!(v>0))return {ok:false,msg:'Type the final price, or leave it empty.'};
  if(v>=st)return v===st?{ok:true,fin:null}:{ok:false,msg:`The final price must be less than ${cash(st)}.`};
  if((s.items||[]).some(i=>i.sorted))return {ok:false,msg:'Some products are already sorted. The price cannot change now.'};
  if(paidLater(s)>v)return {ok:false,msg:`You already paid ${cash(paidLater(s))} later. That is more than ${cash(v)}.`};
  return {ok:true,fin:v};
 }
 function applyFinal(s,fin){
  const st=shopTotal(s);if(fin===null||!(st>0))return;const f=fin/st;
  (s.items||[]).forEach(i=>{if(i.listCost===undefined)i.listCost=n(i.cost);i.cost=Math.round(n(i.cost)*f*100)/100;if(i.pack)i.pack.price=Math.round(n(i.pack.price)*f*100)/100;});
  s.adj=0;s.adj=Math.round((shopTotal(s)-fin)*100)/100;
  s.discount=Math.round((n(s.discount)+st-fin)*100)/100;
 }
 function readPaid(s,total){
  const part=!$('bzmPartBox')?.hidden;if(!part)return {ok:true,paid:null};
  const v=n($('bzmFPaid')?.value),st=total??shopTotal(s);
  if(String($('bzmFPaid')?.value||'').trim()===''||v<0)return {ok:false,msg:'Type how much you paid.'};
  if(v>st)return {ok:false,msg:`That is more than the shop total (${cash(st)}).`};
  return {ok:true,paid:v>=st?null:v};
 }
 function saveSupplier(s){
  const d=DB();if(!Array.isArray(d.suppliers))d.suppliers=[];
  let r=d.suppliers.find(x=>low(x.name)===low(s.name));
  if(!r){r={id:typeof window.uid==='function'?window.uid():uid(),name:s.name,createdAt:new Date().toISOString()};d.suppliers.push(r);}
  if(s.phone&&!r.phone)r.phone=s.phone;
 }
 function doFinishShop(){
  const s=S(T(cur.trip),cur.shop);if(!s)return;const f=readFinal(s);if(!f.ok)return toast(f.msg);const p=readPaid(s,f.fin);if(!p.ok)return toast(p.msg);
  applyFinal(s,f.fin);s.paid=p.paid;s.done=true;s.doneAt=new Date().toISOString();s.paidWith=readWith('bzmFWith');localStorage.setItem('burhan_trip_paywith',s.paidWith);
  if($('bzmFSup')?.checked)saveSupplier(s);
  if(!saveDb()){s.done=false;return toast('Not saved. Please try again.');}
  close('bzmFin');drawShop();drawTrip();toast(`${s.name} saved · ${cash(shopTotal(s))}${owed(s)?' · you owe '+cash(owed(s)):''}`);
  if(cur.thenFinish){cur.thenFinish=false;close('bzmShop');setTimeout(finishTrip,250);}
 }
 function saveShopEdit(){
  const s=S(T(cur.trip),cur.shop);if(!s)return;const f=readFinal(s);if(!f.ok)return toast(f.msg);const p=readPaid(s,f.fin);if(!p.ok)return toast(p.msg);
  const name=String($('bzmFName')?.value||'').trim();if(!name)return toast('Type the shop name.');
  if(p.paid!==null&&p.paid<taken(s))return toast(`${cash(taken(s))} was already taken when sorting. Paid cannot be less.`);
  applyFinal(s,f.fin);s.name=name;s.phone=String($('bzmFPhone')?.value||'').trim();s.paid=p.paid;s.paidWith=readWith('bzmFWith');
  saveDb();close('bzmFin');drawShop();drawTrip();
 }
 async function snapReceipt(){
  const s=S(T(cur.trip),cur.shop);if(!s)return;const pic=await pickPhoto(true);if(!pic)return;
  const key='trip:receipt:'+s.id+':'+Date.now().toString(36);try{await picPut(key,pic);}catch(e){return toast('The photo could not be saved on this phone.');}
  const old=s.receipt;s.receipt={pic:key,picPath:'',at:new Date().toISOString()};saveDb();
  if(old){picDel([old.pic]);cloudDel([old.picPath]);}
  upSoon();toast('Receipt saved.');const rb=document.querySelector('#bzmFin [data-m="receipt"]');if(rb)rb.outerHTML=`<p class="bzmk-note green">${ic('check')}<span>Receipt saved.</span></p>`;drawShop();
 }
 async function viewPic(o){
  let src=await picGet(o.pic);if(!src&&o.picPath)src=await cloudUrl(o.picPath);if(!src)return toast('Photo not on this phone yet.');
  $('bzPhotoView')?.remove();const v=document.createElement('div');v.id='bzPhotoView';v.className='bzmk-view';v.innerHTML=`<img alt="" src="${src}"><button type="button" aria-label="Close">✕</button>`;
  v.addEventListener('click',()=>v.remove());document.body.appendChild(v);
 }

 // ---- 6. pay what is owed -------------------------------------------------------------------------
 function shopPhone(s){if(s.phone)return s.phone;const r=(DB().suppliers||[]).find(x=>x&&low(x.name)===low(s.name));return r&&r.phone||'';}
 function waShop(){const s=S(T(cur.trip),cur.shop);if(!s)return;const ph=shopPhone(s);if(!ph)return toast('No phone number for this shop.');const intl=typeof window.burhanWhatsAppNumber==='function'?window.burhanWhatsAppNumber(ph):ph;window.burhanOpenWhatsApp?.(intl||ph,'');}
 function payBalSheet(){
  const s=S(T(cur.trip),cur.shop);if(!s)return;const ow=owed(s);
  sheet('bzmPay',headT(s.name,'Pay balance'),`<div class="bzmk-hero"><small>You owe</small><b class="bzmk-big loss">${cash(ow)}</b></div>
   <label class="bzsu-f">Amount (₦)<input id="bzmPAmt" inputmode="decimal" autocomplete="off" value="${esc(ow)}"></label>
   ${withChips(lastWith(),'bzmPWith')}
   <p class="bzmk-note">${ic('products')}<span>Paid from product money. It also shows in Pay supplier.</span></p>`,
   `<button type="button" class="bzmk-main" data-m="doPay">${ic('check')}Pay</button>`);
 }
 async function doPay(btn){
  const t=T(cur.trip),s=S(t,cur.shop);if(!s)return;const amt=n($('bzmPAmt')?.value),ow=owed(s);
  if(!(amt>0))return toast('Type an amount above ₦0.');if(amt>ow+0.001)return toast(`You owe only ${cash(ow)}.`);
  if(!BANK()?.paySupplier)return toast('Payments are still loading. Try again.');
  const pw=readWith('bzmPWith');btn.disabled=true;const ok=await BANK().paySupplier(s.name,amt,`Market trip ${nice(t.date)} · ${pw}`,false);btn.disabled=false;
  if(!ok)return;
  (s.payLater=s.payLater||[]).push({id:uid(),amount:amt,with:pw,at:new Date().toISOString()});localStorage.setItem('burhan_trip_paywith',pw);saveDb();close('bzmPay');drawShop();drawTrip();
 }

 // ---- 7. sorting --------------------------------------------------------------------------------------
 const SRC={products:'Product money',pos:'POS',charging:'Charging',personal:'Personal'};
 const SRC_IC={products:'products',pos:'pos',charging:'charging',personal:'user'};
 const srcName=k=>({products:'Product money',pos:'POS',charging:'Charging',personal:'Personal',Product:'Product money',POS:'POS',Charging:'Charging',Other:'Other money'})[k]||k;
 const bal=k=>{if(k!=='personal'&&window.BURHAN_spendable)return n(window.BURHAN_spendable(k));try{const b=BANK()?.balance?BANK().balance(k):null;if(b!==null&&b!==undefined)return b;}catch(e){}if(k==='products'&&typeof window.BURHAN_productAvailableBalance==='function')return n(window.BURHAN_productAvailableBalance());if(typeof window.BURHAN_financeBalance==='function'&&k!=='personal')return n(window.BURHAN_financeBalance(k));return null;};
 const markup=()=>{const v=n(localStorage.getItem('burhan_trip_markup'));return v>0?v:50;};
 const suggest=(cost,m)=>cost>0?Math.ceil(cost*(1+m/100)/100)*100:0;
 let sortSt=null; // {item, mode:'', src:'products', price:'', m, pid:'', q:{}, newCost:true, newPrice:false, find:''}
 function sortSheet(id,queue){
  const s=S(T(cur.trip),cur.shop),i=I(s,id);if(!i)return;
  sortSt={item:id,mode:i.sorted?'view':'',src:localStorage.getItem('burhan_trip_src')||'products',m:markup(),price:'',pid:'',q:{},newCost:true,newPrice:false,find:'',queue:queue||null};
  sortSt.price=String(suggest(n(i.cost),sortSt.m));drawSort();
 }
 function srcChips(amount){
  return `<div class="bzmk-h"><span>Take the money from</span></div><div class="bzmk-src">${Object.keys(SRC).map(k=>{const b=bal(k);return `<button type="button" class="${sortSt.src===k?'on':''}" data-m="src" data-mo="${k}">${ic(SRC_IC[k])}<b>${SRC[k]}</b><small>${b===null?'Your money':cash(b)}</small></button>`;}).join('')}</div>
   <p class="bzmk-note">${ic('alert')}<span>${amount>0?`${cash(amount)} will be taken${sortSt.src!=='products'?` (moved from ${SRC[sortSt.src]} into product money, then paid)`:''}.`:'Nothing to take: this was not paid at the shop yet. Pay it later with Pay balance.'}</span></p>`;
 }
 function drawSort(){
  const t=T(cur.trip),s=S(t,cur.shop),i=I(s,sortSt?.item);if(!i){close('bzmSort');return;}
  const amt=toTake(s,i),st=sortSt;let body=`<div class="bzmk-sorthead"><button type="button" class="bzmk-zoom" data-m="viewItemPic" aria-label="See the photo big">${picTag(i,'sq')}</button><div><b>${esc(i.name||'Product from '+s.name)}</b><small>${n(i.qty)} × ${cash(i.cost)}${i.pack?` · ${i.pack.packs} pack${i.pack.packs===1?'':'s'} of ${i.pack.per}`:''}</small><strong>${cash(itemTotal(i))}</strong></div></div>`;
  if(!i.sorted)body+=`<div class="bzmk-acts"><button type="button" data-m="fixItem">${ic('edit')}Fix price, number or photo</button></div>`;
  let foot='';
  if(st.mode==='view'){
   const p=(DB().products||[]).find(x=>String(x.id)===String(i.sorted.productId));
   body+=`<p class="bzmk-note green">${ic('check')}<span>Sorted ${i.sorted.how==='new'?'as a new product':'into stock'}${p?`: <b>${esc(p.name)}</b>`:''}. ${n(i.sorted.amount)?cash(i.sorted.amount)+' from '+esc(srcName(i.sorted.source))+'.':'No money taken.'}</span></p>
    <div class="bzmk-acts"><button type="button" data-m="unsort">${ic('restock')}Undo this sort and sort again</button></div>`;
  }else if(!st.mode){
   if(n(i.qty)>=2||st.queue)body+=`<div class="bzmk-acts">${st.queue?`<button type="button" data-m="skipSort">${ic('chev')}Skip for now</button>`:''}${n(i.qty)>=2?`<button type="button" data-m="split">${ic('plus')}Split into different styles</button>`:''}</div>`;
   body+=`<div class="bzmk-h"><span>What is this?</span></div>
    <button type="button" class="bzmk-opt" data-m="mode" data-mo="new"><span class="bzmk-oico">${ic('plus')}</span><span><b>New product</b><small>Add product opens with the photo, cost and quantity filled in.</small></span>${ic('chev')}</button>
    <button type="button" class="bzmk-opt" data-m="mode" data-mo="restock"><span class="bzmk-oico">${ic('restock')}</span><span><b>Add to a product I have</b><small>The quantity and cost go into its stock.</small></span>${ic('chev')}</button>
    <button type="button" class="bzmk-opt danger" data-m="delItemSort"><span class="bzmk-oico">${ic('trash')}</span><span><b>Delete</b><small>Remove it from the trip. No stock or money is recorded.</small></span>${ic('chev')}</button>`;
  }else if(st.mode==='new'){
   const pr=n(st.price),profit=pr-n(i.cost);
   body+=`<label class="bzsu-f">Selling price (₦)<input class="bzmk-price" id="bzmSPrice" inputmode="decimal" value="${esc(st.price)}"></label>
    <div class="bzmk-chips">${[30,50,80,100].map(m=>`<button type="button" class="${st.m===m?'on':''}" data-m="mk" data-mo="${m}">+${m}%</button>`).join('')}</div>
    <p class="bzmk-sub" id="bzmProfit">${pr>0?`Profit on one: <b class="${profit<0?'loss':'gain'}">${cash(profit)}</b>`:''}</p>
    ${srcChips(amt)}`;
   foot=`<button type="button" class="bzmk-main" data-m="goNew">${ic('chev')}Continue to Add product</button>`;
  }else if(st.mode==='restock'){
   const p=(DB().products||[]).find(x=>String(x.id)===String(st.pid));
   if(!p){
    const q=low(st.find),list=(DB().products||[]).filter(x=>x.productType!=='supplier'&&(!q||low(x.name).includes(q)||low(x.category).includes(q))).slice(0,40);
    body+=`<label class="bzsu-f">Find the product<input id="bzmFind" autocomplete="off" value="${esc(st.find)}" placeholder="Type a name"></label>
     <div class="bzmk-list" id="bzmFindList">${list.map(x=>`<button type="button" class="bzmk-prow" data-m="pickP" data-id="${esc(x.id)}">${prodPic(x)}<span><b>${esc(x.name)}</b><small>${esc(x.category||'')} · ${n(x.qty)} in stock · cost ${cash(x.cost)}</small></span>${ic('chev')}</button>`).join('')||'<p class="bzmk-empty small">No product found.</p>'}</div>`;
   }else{
    const vars=Array.isArray(p.variants)&&p.variants.length?p.variants:null,sum=vars?vars.reduce((a,v)=>a+Math.round(n(st.q[v.id])),0)+newSum(st):n(i.qty);
    body+=`<button type="button" class="bzmk-prow on" data-m="pickP" data-id="">${prodPic(p)}<span><b>${esc(p.name)}</b><small>${n(p.qty)} in stock · cost ${cash(p.cost)} · price ${cash(p.price)}</small></span><em>Change</em></button>
     ${vars?`<div class="bzmk-h"><span>Which sizes / colours? (${sum} of ${n(i.qty)})</span></div><div class="bzmk-vars">${vars.map(v=>`<label><span>${esc([v.color,v.size].filter(Boolean).join(' / ')||'One')}</span><input inputmode="numeric" data-v="${esc(v.id)}" value="${st.q[v.id]?esc(st.q[v.id]):''}" placeholder="0"></label>`).join('')}</div>
     ${(st.nv||[]).map((r,k)=>`<div class="bzmk-vars">${[['color','New colour','Red'],['size','New size','42'],['qty','How many','0']].map(([f,t,ph])=>`<label><span>${t}</span><input ${f==='color'?'':'inputmode="numeric" '}autocomplete="off" data-nv="${k}" data-k="${f}" value="${esc(r[f]||'')}" placeholder="${ph}"></label>`).join('')}</div>`).join('')}
     <div class="bzmk-acts"><button type="button" data-m="addVar">+ New colour or size</button></div>`:`<p class="bzmk-sub">Adds ${n(i.qty)} to stock (now ${n(p.qty)}).</p>`}
     <label class="bza-switch bzb-once bzmk-sw"><span><b>Change cost to ${cash(i.cost)}</b><small>Now ${cash(p.cost)} each.</small></span><input type="checkbox" data-f="newCost" ${st.newCost?'checked':''}><i></i></label>
     <label class="bza-switch bzb-once bzmk-sw"><span><b>Change selling price</b><small>Now ${cash(p.price)}.</small></span><input type="checkbox" data-f="newPrice" ${st.newPrice?'checked':''}><i></i></label>
     ${st.newPrice?`<label class="bzsu-f">New selling price (₦)<input class="bzmk-price" id="bzmSPrice" inputmode="decimal" value="${esc(st.price)}"></label><div class="bzmk-chips">${[30,50,80,100].map(m=>`<button type="button" class="${st.m===m?'on':''}" data-m="mk" data-mo="${m}">+${m}%</button>`).join('')}</div>`:''}
     ${srcChips(amt)}`;
    foot=`<button type="button" class="bzmk-main" data-m="doRestock">${ic('check')}Add to stock</button>`;
   }
  }
  const back=st.mode&&st.mode!=='view'?`<button type="button" class="bzmk-back" data-m="mode" data-mo="" aria-label="Back">${ic('back')}</button>`:'';
  sheet('bzmSort',`${back}${headT(s.name,st.mode==='view'?'Sorted':st.mode==='new'?'New product':st.mode==='restock'?'Add to a product I have':'Sort product')}`,body,foot);
  if(st.mode==='restock'&&!st.pid)setTimeout(()=>$('bzmFind')?.focus(),200);
 }
 const prodPic=p=>{const src=(typeof window.getPhotos==='function'?window.getPhotos(p):Array.isArray(p.photos)?p.photos:[p.photo]).filter(Boolean)[0];return `<span class="bzmk-ph sm${src?' has':' none'}">${src?`<img alt="" src="${esc(src)}">`:ic('products')}</span>`;};
 // money for stock: POS/Charging/Personal are moved into product money first
 async function takeMoney(src,amount,what){
  amount=n(amount);if(!(amount>0))return true;const B=BANK();if(!B)return false;
  if(src!=='products'){const r=await B.move(src,'products',amount,`Market trip · ${what}`);if(!r)return false;}
  return true;
 }
 async function goNew(){
  const t=T(cur.trip),s=S(t,cur.shop),i=I(s,sortSt.item);if(!i)return;
  const price=n($('bzmSPrice')?.value);if(!(price>0))return toast('Type the selling price.');
  if(!window.BURHAN_PRODUCT_WIZARD?.openPrefill)return toast('Add product is still loading. Try again.');
  const data=await picGet(i.pic)||(i.picPath?await dataFromCloud(i.picPath):'');
  localStorage.setItem('burhan_trip_src',sortSt.src);localStorage.setItem('burhan_trip_markup',String(sortSt.m));
  const ok=window.BURHAN_PRODUCT_WIZARD.openPrefill({name:i.name||'',cost:String(n(i.cost)),qty:String(n(i.qty)),price:String(price),supplier:/^shop \d+$/i.test(s.name)?'':s.name,photos:data?[data]:[],orig:data?['']:[],trip:{trip:t.id,shop:s.id,item:i.id,src:sortSt.src,shopName:s.name,queue:sortSt.queue||null}});
  if(ok===false)return toast('Finish the product you are saving first.');
  closeAll();
 }
 async function dataFromCloud(path){try{const u=await cloudUrl(path);if(!u)return '';const b=await (await fetch(u)).blob();return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=()=>r('');f.readAsDataURL(b);});}catch(e){return '';}}
 // called by Add product after a trip product was saved
 // Back from Add product: the sort window again, at the same product
 function resumeSort(ref){const t=T(ref?.trip),s=S(t,ref?.shop),i=I(s,ref?.item);if(!i||i.sorted)return;cur.trip=t.id;cur.shop=s.id;drawHome(true);openTripSheet(t.id);if(!Array.isArray(ref.queue))openShopSheet(s.id);setTimeout(()=>{sortSheet(i.id,Array.isArray(ref.queue)?ref.queue:null);if(sortSt){sortSt.src=ref.src||sortSt.src;drawSort();}},200);}
 async function newSaved(ref,product){
  const t=T(ref.trip),s=S(t,ref.shop),i=I(s,ref.item);if(!i||i.sorted||!product)return;
  const amt=toTake(s,i);
  const ok=await takeMoney(ref.src,amt,product.name);
  if(ok&&amt>0)BANK()?.payNewStock?.(product.name,amt,/^shop \d+$/i.test(s.name)?'':s.name);
  if(!i.name)i.name=product.name;
  i.sorted={how:'new',productId:product.id,source:ok?ref.src:'',amount:ok?amt:0,at:new Date().toISOString(),qty:n(product.qty)};
  saveDb();
  toast(ok?`${product.name} added${amt?' · '+cash(amt)+' from '+srcName(ref.src):''}`:`${product.name} added. The money was not taken; record it in Product money.`);
  cur.trip=t.id;cur.shop=s.id;setTimeout(()=>{drawHome(true);openTripSheet(t.id);openShopSheet(s.id);if(Array.isArray(ref.queue)){sortSt={queue:ref.queue};setTimeout(nextInQueue,350);}},700);
 }
 // ---- undo a sort: stock and money go back, the product can be sorted again ----
 async function unsort(){
  const t=T(cur.trip),s=S(t,cur.shop),i=I(s,sortSt?.item);if(!i||!i.sorted)return;
  const so=i.sorted,d=DB(),p=(d.products||[]).find(x=>String(x.id)===String(so.productId));const amt=n(so.amount);
  const qty=Math.round(n(so.qty||i.qty));
  let msg='';
  if(so.how==='restock'){
   if(p){
    if(n(p.qty)<qty)return toast(`Only ${n(p.qty)} of ${p.name} are left. Some were sold, so this sort cannot be undone.`);
    const hasVars=Array.isArray(p.variants)&&p.variants.length;
    if(hasVars&&!so.vars)return toast('This was sorted before undo was possible. Fix it with Adjust on the product.');
    if(hasVars&&Object.entries(so.vars||{}).some(([vid,q])=>{const v=p.variants.find(x=>x.id===vid);return !v||n(v.qty)<q;}))return toast('Some of these sizes were already sold. This sort cannot be undone.');
   }
   msg=`${qty} come off ${p?esc(p.name):'the product'}${amt?` and ${cash(amt)} goes back to ${srcName(so.source||'products')}`:''}. Then you can sort it again.`;
  }else{
   if(p&&n(p.qty)!==n(so.qty||i.qty))return toast(`${p.name} was sold or changed since. Fix it on the product instead.`);
   if(p&&(d.sales||[]).some(x=>(x.items||[]).some(it=>String(it.productId)===String(p.id))))return toast(`${p.name} was already sold. This sort cannot be undone.`);
   msg=`${p?'The product “'+esc(p.name||'without a title')+'” is deleted':'The product is already gone'}${amt?` and ${cash(amt)} goes back to ${srcName(so.source||'products')}`:''}. Then you can sort it again.`;
  }
  if(!await confirmBox({title:'Undo this sort?',message:msg,confirmText:'Undo sort'}))return;
  // stock back
  if(so.how==='restock'&&p){
   p.qty=n(p.qty)-qty;
   if(so.vars)Object.entries(so.vars).forEach(([vid,q])=>{const v=p.variants.find(x=>x.id===vid);if(v)v.qty=n(v.qty)-q;});
   if(so.costChanged&&so.prevCost!==undefined)p.cost=n(so.prevCost);if(so.priceChanged&&so.prevPrice!==undefined)p.price=n(so.prevPrice);
   if(typeof window.log==='function')window.log(p,'Adjustment',-qty,`Market trip sort undone (${s.name}): ${qty} units taken off`);
  }
  let removed=null;
  if(so.how==='new'&&p){const ix=d.products.indexOf(p);if(ix>=0){removed=p;d.products.splice(ix,1);}}
  // money back: into product money, then back to where it came from
  if(amt>0)window.BURHAN_addProductMoneyMovement?.(amt,'trip_undo',`Market trip sort undone: ${p?.name||'product'} · ${s.name}`);
  const keep=i.sorted;i.sorted=null;
  if(!saveDb()){i.sorted=keep;if(removed)d.products.push(removed);return toast('Not saved. Please try again.');}
  if(removed&&typeof window.burhanRemoveLocalProductPhotos==='function'){try{await window.burhanRemoveLocalProductPhotos(removed);}catch(e){}}
  if(amt>0&&so.source&&so.source!=='products'&&BANK()?.move){await BANK().move('products',so.source,amt,`Market trip sort undone · ${p?.name||'product'}`);}
  window.BURHAN_renderProductFinance?.();
  toast('Sort undone. You can sort it again now.');
  sortSheet(i.id,sortSt?.queue||null);drawShop();drawTrip();
 }

 // ---- split one product into different styles (same price), each sorted on its own ----
 function splitSheet(){
  const s=S(T(cur.trip),cur.shop),i=I(s,sortSt?.item);if(!i||i.sorted)return;const q=Math.round(n(i.qty));
  const rows=sortSt.split||(sortSt.split=[Math.ceil(q/2),Math.floor(q/2)]);const sum=rows.reduce((a,x)=>a+Math.round(n(x)),0);
  sheet('bzmSplit',headT(s.name,'Split into styles'),`
   <div class="bzmk-sorthead"><button type="button" class="bzmk-zoom" data-m="viewItemPic" aria-label="See the photo big">${picTag(i,'sq')}</button><div><b>${q} × ${cash(i.cost)}</b><small>Share the ${q} pieces between the styles. Each style becomes its own product to sort, with the same price.</small></div></div>
   ${rows.map((x,k)=>`<label class="bzsu-f">Style ${k+1} · how many?<input inputmode="numeric" data-split="${k}" value="${esc(x)}"></label>`).join('')}
   <div class="bzmk-acts"><button type="button" data-m="splitAdd">${ic('plus')}Add another style</button>${rows.length>2?`<button type="button" data-m="splitLess">${ic('minus')}One style less</button>`:''}</div>
   <p class="bzmk-note ${sum===q?'green':''}" id="bzmSplitSay">${ic(sum===q?'check':'alert')}<span>${sum===q?`All ${q} shared.`:`Shared ${sum} of ${q}.`}</span></p>
   <p class="bzmk-note">${ic('camera')}<span>Each style keeps this photo for now. Change it to the right style's photo when you add it.</span></p>`,
   `<button type="button" class="bzmk-main" data-m="doSplit">${ic('check')}Split</button>`);
 }
 async function doSplit(){
  const t=T(cur.trip),s=S(t,cur.shop),i=I(s,sortSt?.item);if(!i||i.sorted)return;const q=Math.round(n(i.qty));
  const rows=(sortSt.split||[]).map(x=>Math.round(n(x))).filter(x=>x>0);
  if(rows.length<2)return toast('Type at least 2 styles.');
  const sum=rows.reduce((a,x)=>a+x,0);if(sum!==q)return toast(`Share all ${q} pieces (now ${sum}).`);
  const data=await picGet(i.pic)||(i.picPath?await dataFromCloud(i.picPath):'');
  const add=[];for(let k=1;k<rows.length;k++){const ni={id:uid(),at:new Date().toISOString(),sorted:null,qty:rows[k],cost:n(i.cost),name:i.name?`${i.name} (style ${k+1})`:'',note:i.note||'',pack:null,pic:'',picPath:''};
   if(data){const key='trip:'+ni.id;try{await picPut(key,data);ni.pic=key;}catch(e){}}add.push(ni);}
  const before={qty:i.qty,pack:i.pack,name:i.name};
  i.qty=rows[0];i.pack=null;if(i.name)i.name=`${i.name} (style 1)`;
  const at=s.items.indexOf(i);s.items.splice(at+1,0,...add);
  if(!saveDb()){Object.assign(i,before);s.items=s.items.filter(x=>!add.includes(x));return toast('Not saved. Please try again.');}
  if(Array.isArray(sortSt.queue)){const k=sortSt.queue.indexOf(i.id);sortSt.queue.splice(k>=0?k+1:sortSt.queue.length,0,...add.map(x=>x.id));}
  upSoon();sortSt.split=null;close('bzmSplit');toast(`Split into ${rows.length} styles. Sort each one now.`);sortSheet(i.id,sortSt.queue);drawShop();drawTrip();
 }
 const newSum=st=>(st?.nv||[]).reduce((a,r)=>a+Math.round(n(r.qty)),0);
 async function doRestock(btn){
  const t=T(cur.trip),s=S(t,cur.shop),i=I(s,sortSt.item),p=(DB().products||[]).find(x=>String(x.id)===String(sortSt.pid));if(!i||!p)return;
  const vars=Array.isArray(p.variants)&&p.variants.length?p.variants:null;let qty=Math.round(n(i.qty)),label='';
  const fresh=[];
  if(vars){const parts=vars.map(v=>[v,Math.round(n(sortSt.q[v.id]))]).filter(([,q])=>q>0);
   for(const r of sortSt.nv||[]){const color=String(r.color||'').trim(),size=String(r.size||'').trim(),q=Math.round(n(r.qty));if(!(q>0))continue;
    if(!color&&!size)return toast('Type the new colour or size.');
    const same=v=>low(v.color||'')===low(color)&&low(v.size||'')===low(size);
    const old=vars.find(same)||fresh.find(same);
    const v=old||{id:window.uid?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,7),color,size,qty:0};
    if(!old)fresh.push(v);
    const at=parts.find(x=>x[0]===v);if(at)at[1]+=q;else parts.push([v,q]);}
   const sum=parts.reduce((a,[,q])=>a+q,0);
   if(sum!==qty)return toast(`Share all ${qty} across the sizes (now ${sum}).`);label=parts.map(([v,q])=>`${[v.color,v.size].filter(Boolean).join('/')} ×${q}`).join(', ');}
  let price=null;if(sortSt.newPrice){price=n($('bzmSPrice')?.value);if(!(price>0))return toast('Type the new selling price.');}
  const amt=toTake(s,i);btn.disabled=true;
  localStorage.setItem('burhan_trip_src',sortSt.src);
  const ok=await takeMoney(sortSt.src,amt,p.name);if(!ok){btn.disabled=false;return;}
  const old=n(p.qty),prevCost=n(p.cost),prevPrice=n(p.price),varAdds={};
  if(vars){p.variants.push(...fresh);vars.forEach(v=>{let q=Math.round(n(sortSt.q[v.id]));(sortSt.nv||[]).forEach(r=>{if(low(v.color||'')===low(String(r.color||'').trim())&&low(v.size||'')===low(String(r.size||'').trim()))q+=Math.max(0,Math.round(n(r.qty)));});if(q>0){v.qty=n(v.qty)+q;varAdds[v.id]=q;}});}
  p.qty=old+qty;if(sortSt.newCost)p.cost=n(i.cost);if(price!==null)p.price=price;
  if(amt>0)window.BURHAN_addProductMoneyMovement?.(-amt,'restock',`Restock: ${p.name} · ${qty} units · ${cash(i.cost)} each · market trip, ${s.name}`);
  if(typeof window.log==='function')window.log(p,'Restock',qty,`Added ${qty} units from market trip (${s.name}). Previous qty ${old}, new qty ${p.qty}; unit cost ${cash(i.cost)}; restock total ${cash(itemTotal(i))}; Product Balance contribution ${cash(amt)}${label?'; '+label:''}${sortSt.newCost&&prevCost!==n(i.cost)?`; cost changed ${cash(prevCost)} → ${cash(i.cost)}`:''}${price!==null?`; selling price changed ${cash(prevPrice)} → ${cash(price)}`:''}`);
  if(!i.name)i.name=p.name;
  i.sorted={how:'restock',productId:p.id,source:sortSt.src,amount:amt,at:new Date().toISOString(),qty,vars:vars?varAdds:null,prevCost,prevPrice,costChanged:!!sortSt.newCost,priceChanged:price!==null};
  if(!saveDb()){btn.disabled=false;return toast('Not saved. Please try again.');}
  window.BURHAN_renderProductFinance?.();
  toast(`${qty} added to ${p.name}${amt?' · '+cash(amt)+' from '+srcName(sortSt.src):''}`);
  nextInQueue();
 }
 function nextInQueue(){
  const t=T(cur.trip),q=sortSt?.queue;close('bzmSort');drawShop();drawTrip();
  if(!q||!t)return;
  // next unsorted product in this shop, then in the next finished shops of the trip
  const shops=[S(t,cur.shop),...(t.shops||[]).filter(x=>x.id!==cur.shop)].filter(x=>x&&x.done);
  for(const sh of shops){const nx=unsorted(sh).find(x=>q.includes(x.id));if(nx){cur.shop=sh.id;setTimeout(()=>sortSheet(nx.id,q),220);return;}}
  if(nextCost(t))return toast('All products are sorted. Now the trip costs.');
  toast(sums(t).toSort?'Done for now.':'All products are sorted.');
 }
 // trip costs not recorded yet: open them one after another
 let costQueue=false;
 function nextCost(t){const c=(t?.costs||[]).find(x=>!x.sorted);if(!c){costQueue=false;return false;}costQueue=true;setTimeout(()=>costSortSheet(c.id),260);return true;}
 function sortTrip(){
  const t=T(cur.trip);if(!t)return;
  const q=(t.shops||[]).filter(x=>x.done).flatMap(x=>unsorted(x).map(i=>i.id));
  const first=(t.shops||[]).find(x=>x.done&&unsorted(x).length);
  if(!first){if(nextCost(t))return;return toast('Nothing to sort.');}
  cur.shop=first.id;sortSheet(unsorted(first)[0].id,q);
 }

 // ---- 8. trip costs -----------------------------------------------------------------------------------
 const KINDS=['Transport','Loading','Food','Other'];
 let costKind='Transport';
 function costSheet(){
  costKind='Transport';
  sheet('bzmCost',headT('Market trip','Add trip cost'),`<div class="bzmk-chips" id="bzmKinds">${KINDS.map(k=>`<button type="button" class="${k===costKind?'on':''}" data-m="kind" data-mo="${k}">${k}</button>`).join('')}</div>
   <label class="bzsu-f">Amount (₦)<input class="bzmk-price" id="bzmCAmt" inputmode="decimal" autocomplete="off" placeholder="0"></label>
   <label class="bzsu-f">Note <small>optional</small><input id="bzmCNote" maxlength="80" autocomplete="off" placeholder="e.g. Keke to the market"></label>
   ${withChips(lastWith(),'bzmCWith')}
   <p class="bzmk-note">${ic('expenses')}<span>You choose where the money came from when you record it.</span></p>`,
   `<button type="button" class="bzmk-main" data-m="saveCost">${ic('check')}Save cost</button>`);
  setTimeout(()=>$('bzmCAmt')?.focus(),250);
 }
 function saveCost(){
  const t=T(cur.trip);if(!t)return;const amt=n($('bzmCAmt')?.value);if(!(amt>0))return toast('Type the amount.');
  (t.costs=t.costs||[]).push({id:uid(),kind:costKind,amount:amt,note:String($('bzmCNote')?.value||'').trim(),paidWith:readWith('bzmCWith'),at:new Date().toISOString(),sorted:null});
  if(!saveDb())return toast('Not saved. Please try again.');close('bzmCost');drawTrip();drawShop();
 }
 let costSrc='Product';
 function costSortSheet(id){
  const t=T(cur.trip),c=(t?.costs||[]).find(x=>x.id===id);if(!c)return;costSrc=localStorage.getItem('burhan_trip_cost_src')||'Product';
  const keys={Product:'products',POS:'pos',Charging:'charging'};
  sheet('bzmCostSort',headT(c.kind,'Record trip cost'),`<div class="bzmk-hero"><small>${esc(c.kind)}${c.note?' · '+esc(c.note):''}</small><b class="bzmk-big">${cash(c.amount)}</b></div>
   <div class="bzmk-h"><span>Paid from</span></div><div class="bzmk-src">${['Product','POS','Charging','Other'].map(k=>{const b=keys[k]?bal(keys[k]):null;return `<button type="button" class="${costSrc===k?'on':''}" data-m="csrc" data-mo="${k}">${ic(k==='Other'?'user':keys[k])}<b>${k==='Product'?'Product money':k==='Other'?'Other money':k}</b><small>${b===null?'Outside the records':cash(b)}</small></button>`;}).join('')}</div>
   <p class="bzmk-note">${ic('expenses')}<span>Saved as an expense on ${nice(t.date)}, so profit stays right.</span></p>`,
   `<button type="button" class="bzmk-main" data-m="doCostSort" data-id="${c.id}">${ic('check')}Record expense</button>`);
 }
 function doCostSort(id){
  const t=T(cur.trip),c=(t?.costs||[]).find(x=>x.id===id);if(!c||c.sorted)return;
  const form=$('expenseForm');if(!form)return toast('Expenses are still loading. Try again.');
  const set=(k,v)=>{const el=$(k);if(el)el.value=v;};const before=(DB().expenses||[]).length;
  set('expenseEditId','');set('expenseDate',t.date);set('expenseName',`Market trip · ${c.kind}`);
  const sel=$('expenseCategory'),cat=c.kind==='Transport'?'Transport':'Other';if(sel){if(![...sel.options].some(o=>o.value===cat))sel.add(new Option(cat,cat));sel.value=cat;}
  const r=document.querySelector(`#expenseForm input[name="expenseSource"][value="${costSrc}"]`);if(r)r.checked=true;
  set('expenseAmount',String(n(c.amount)));set('expenseDescription',[t.name||'Market trip '+nice(t.date),c.note,c.paidWith?'paid with '+c.paidWith:''].filter(Boolean).join(' · '));
  try{form.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));}catch(e){console.warn(e);}
  const list=DB().expenses||[];if(list.length<=before)return; // saveExpense shows why (e.g. not enough money)
  const e=list.find(x=>x.name===`Market trip · ${c.kind}`&&n(x.amount)===n(c.amount)&&x.date===t.date)||list[list.length-1];
  c.sorted={source:costSrc,expenseId:e?.id||'',at:new Date().toISOString()};localStorage.setItem('burhan_trip_cost_src',costSrc);
  saveDb();close('bzmCostSort');drawTrip();toast(`${c.kind} saved as an expense · ${cash(c.amount)}`);if(costQueue)nextCost(t);
 }
 async function costDel(id){
  const t=T(cur.trip),c=(t?.costs||[]).find(x=>x.id===id);if(!c)return;
  if(!await confirmBox({title:'Delete this cost?',message:c.sorted?'It is removed from the trip. The expense already recorded stays in Expenses; delete it there if needed.':'It is removed from the trip.',confirmText:'Delete',danger:true}))return;
  t.costs=t.costs.filter(x=>x.id!==id);saveDb();drawTrip();
 }

 // ---- 9. trip actions -------------------------------------------------------------------------------------
 async function finishTrip(){
  const t=T(cur.trip);if(!t)return;
  const os=openShop(t);
  if(os){
   if(!(os.items||[]).length){if(!await confirmBox({title:`${os.name} has no products`,message:'Remove this empty shop and finish the trip?',confirmText:'Finish trip'}))return;t.shops.splice(t.shops.indexOf(os),1);}
   else{if(!await confirmBox({title:`Finish ${os.name} first`,message:'Say how much you paid at this shop. Then the trip is finished.',confirmText:'Continue'}))return;cur.shop=os.id;cur.thenFinish=true;return finishShopSheet(false);}
  }
  if(!(t.shops||[]).length&&!(t.costs||[]).length){if(!await confirmBox({title:'Finish an empty trip?',message:'Nothing was entered. The trip will be deleted.',confirmText:'Delete trip',danger:true}))return;trips().splice(trips().indexOf(t),1);saveDb();close('bzmTrip');drawHome(true);return;}
  t.done=true;t.doneAt=new Date().toISOString();saveDb();drawTrip();drawHome();
  const m=sums(t);toast(`Trip saved · ${cash(m.total)}${m.toSort?' · '+m.toSort+' to sort':''}`);
 }
 function reopenTrip(){const t=T(cur.trip);if(!t)return;if(openTrip()&&openTrip()!==t)return toast('Finish your other open trip first.');t.done=false;saveDb();drawTrip();drawHome();}
 function photoRefs(list){const keys=[],paths=[];list.forEach(o=>{if(o&&o.pic)keys.push(o.pic);if(o&&o.picPath)paths.push(o.picPath);});return {keys,paths};}
 async function delShop(){
  const t=T(cur.trip),s=S(t,cur.shop);if(!s)return;const sorted=(s.items||[]).some(i=>i.sorted);
  if(!await confirmBox({title:`Delete ${s.name}?`,message:`Its ${(s.items||[]).length} product${(s.items||[]).length===1?'':'s'} and photos are removed.${sorted?' Products already sorted stay in stock, and money already taken stays.':''}`,confirmText:'Delete shop',danger:true}))return;
  const r=photoRefs([...(s.items||[]),s.receipt]);t.shops=t.shops.filter(x=>x.id!==s.id);saveDb();picDel(r.keys);cloudDel(r.paths);close('bzmShop');drawTrip();
 }
 async function delTrip(){
  const t=T(cur.trip);if(!t)return;const sorted=(t.shops||[]).some(s=>(s.items||[]).some(i=>i.sorted))||(t.costs||[]).some(c=>c.sorted);
  if(!await confirmBox({title:'Delete this trip?',message:`All its shops, products and photos are removed.${sorted?' Products already sorted stay in stock, and money and expenses already recorded stay.':''}`,confirmText:'Delete trip',danger:true}))return;
  const r=photoRefs((t.shops||[]).flatMap(s=>[...(s.items||[]),s.receipt]));trips().splice(trips().indexOf(t),1);saveDb();picDel(r.keys);cloudDel(r.paths);close('bzmShop');close('bzmTrip');drawHome(true);
 }
 function share(){
  const t=T(cur.trip);if(!t)return;const m=sums(t);
  const lines=[`*${t.name||'Market trip'}* · ${nice(t.date)}`,''];
  (t.shops||[]).forEach(s=>{lines.push(`*${s.name}* · ${cash(shopTotal(s))}${s.paidWith?' · '+s.paidWith:''}${owed(s)?` (owe ${cash(owed(s))})`:''}`);(s.items||[]).forEach(i=>lines.push(`  • ${i.name||'Product'}: ${n(i.qty)} × ${cash(i.cost)} = ${cash(itemTotal(i))}`));});
  if((t.costs||[]).length){lines.push('','*Trip costs*');t.costs.forEach(c=>lines.push(`  • ${c.kind}${c.note?' ('+c.note+')':''}: ${cash(c.amount)}${c.paidWith?' · '+c.paidWith:''}`));}
  lines.push('',`Products: ${cash(m.bought)}`,`Trip costs: ${cash(m.costs)}`,`*Trip total: ${cash(m.total)}*`);if(m.owed)lines.push(`Still owed: ${cash(m.owed)}`);
  window.burhanOpenWhatsApp?.('',lines.join('\n'));
 }

 // ---- events --------------------------------------------------------------------------------------------------
 async function onClick(e){
  const b=e.target.closest('[data-m]');if(!b||b.disabled)return;const a=b.dataset.m,host=b.closest('.bzk-back');
  if(a==='close'){if(host?.id==='bzmItem')draft=null;return close(host);}
  if(a==='newTrip')return newTripSheet();
  if(a==='startTrip')return startTrip();
  if(a==='trip')return openTripSheet(b.dataset.id);
  if(a==='newShop')return newShopSheet();
  if(a==='pickShop'){const nm=b.dataset.name,sp=suppliers().find(x=>low(x.name)===low(nm));$('bzmSName').value=nm;if(sp?.phone&&!$('bzmSPhone').value)$('bzmSPhone').value=sp.phone;return;}
  if(a==='startShop')return startShop();
  if(a==='shop')return openShopSheet(b.dataset.id);
  if(a==='snap')return snap(true);
  if(a==='gallery')return snap(false);
  if(a==='retake'){const pic=await pickPhoto(true);if(pic&&draft){draft.data=pic;drawItem();}return;}
  if(a==='qty'){const f=document.querySelector('#bzmItem [data-f="qty"]');draft.qty=Math.max(1,Math.round(n(draft.qty))+Number(b.dataset.d));if(f)f.value=draft.qty;return itemTot();}
  if(a==='saveItem'||a==='saveNext'){b.disabled=true;await saveItem(a==='saveNext');b.disabled=false;return;}
  if(a==='delItem')return delItem(draft?.id);
  if(a==='item')return editItem(b.dataset.id);
  if(a==='finishShop')return finishShopSheet(false);
  if(a==='editShop')return finishShopSheet(true);
  if(a==='waShop')return waShop();
  if(a==='fixItem'){const id=sortSt?.item;close('bzmSort');return editItem(id,true);}
  if(a==='addMore')return snap(true);
  if(a==='paidAll'||a==='paidPart'){const box=$('bzmPartBox');if(box)box.hidden=a==='paidAll';b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));if(a==='paidPart')setTimeout(()=>$('bzmFPaid')?.focus(),50);return;}
  if(a==='doFinishShop')return doFinishShop();
  if(a==='saveShopEdit')return saveShopEdit();
  if(a==='receipt')return snapReceipt();
  if(a==='viewItemPic'){const i=I(S(T(cur.trip),cur.shop),sortSt?.item);if(i&&(i.pic||i.picPath))viewPic(i);return;}
  if(a==='viewReceipt'){const s=S(T(cur.trip),cur.shop);if(s?.receipt)viewPic(s.receipt);return;}
  if(a==='payBal')return payBalSheet();
  if(a==='doPay')return doPay(b);
  if(a==='sortAll'){const s=S(T(cur.trip),cur.shop);const q=unsorted(s).map(i=>i.id);if(q.length)sortSheet(q[0],q);return;}
  if(a==='mode'){sortSt.mode=b.dataset.mo;sortSt.pid='';if(b.dataset.mo==='new'){const i=I(S(T(cur.trip),cur.shop),sortSt.item);sortSt.price=String(suggest(n(i.cost),sortSt.m));}return drawSort();}
  if(a==='delItemSort'){const q=sortSt?.queue;const ok=await delItem(sortSt.item);if(ok&&q)nextInQueue();return;}
  if(a==='mk'){const i=I(S(T(cur.trip),cur.shop),sortSt.item);sortSt.m=Number(b.dataset.mo);sortSt.price=String(suggest(n(i.cost),sortSt.m));return drawSort();}
  if(a==='src'){sortSt.src=b.dataset.mo;return drawSort();}
  if(a==='goNew')return goNew();
  if(a==='addVar'){(sortSt.nv=sortSt.nv||[]).push({color:'',size:'',qty:''});return drawSort();}
  if(a==='pickP'){sortSt.pid=b.dataset.id||'';sortSt.q={};sortSt.nv=[];const p=(DB().products||[]).find(x=>String(x.id)===String(sortSt.pid));const i=I(S(T(cur.trip),cur.shop),sortSt.item);if(p){sortSt.price=String(Math.max(n(p.price),suggest(n(i.cost),sortSt.m)));if(Array.isArray(p.variants)&&p.variants.length===1)sortSt.q[p.variants[0].id]=n(i.qty);}return drawSort();}
  if(a==='doRestock')return doRestock(b);
  if(a==='unsort')return unsort();
  if(a==='skipSort'){const q=sortSt?.queue;if(q){const k=q.indexOf(sortSt.item);if(k>=0)q.splice(k,1);}toast('Skipped. It stays in the list to sort later.');return nextInQueue();}
  if(a==='split'){sortSt.split=null;return splitSheet();}
  if(a==='splitAdd'){sortSt.split.push(0);return splitSheet();}
  if(a==='splitLess'){sortSt.split.pop();return splitSheet();}
  if(a==='doSplit')return doSplit();
  if(a==='newCost')return costSheet();
  if(a==='pw'){b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));return;}
  if(a==='kind'){costKind=b.dataset.mo;$('bzmKinds')?.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));return;}
  if(a==='saveCost')return saveCost();
  if(a==='costSort'){costQueue=false;return costSortSheet(b.dataset.id);}
  if(a==='csrc'){costSrc=b.dataset.mo;b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));return;}
  if(a==='doCostSort')return doCostSort(b.dataset.id);
  if(a==='costDel')return costDel(b.dataset.id);
  if(a==='finishTrip')return finishTrip();
  if(a==='sortTrip')return sortTrip();
  if(a==='reopenTrip')return reopenTrip();
  if(a==='delShop')return delShop();
  if(a==='delTrip')return delTrip();
  if(a==='share')return share();
 }
 function onInput(e){
  const f=e.target;
  if(f.closest('#bzmItem')&&draft){const k=f.dataset.f;f.closest('.bzsu-f')?.classList.remove('miss');
   if(k==='packOn'){draft.pack.on=f.checked;if(f.checked&&!draft.pack.price&&n(draft.cost))draft.pack.price='';return drawItem();}
   if(k==='cost')draft.cost=f.value;if(k==='qty')draft.qty=f.value;if(k==='name')draft.name=f.value;
   if(k==='packs')draft.pack.packs=f.value;if(k==='per')draft.pack.per=f.value;if(k==='packPrice')draft.pack.price=f.value;
   return itemTot();}
   if(f.id==='bzmFFinal'){const sh=S(T(cur.trip),cur.shop),el=$('bzmFinSay');if(sh&&el){const v=n(String(f.value).replace(/,/g,'')),st=shopTotal(sh);el.hidden=!(v>0&&v<st);if(!el.hidden)el.innerHTML=`${ic('check')}<span>Discount ${cash(st-v)}. Each product's price goes down by the same share.</span>`;}return;}
  if(f.dataset.split!==undefined&&sortSt?.split){sortSt.split[+f.dataset.split]=f.value;const s=S(T(cur.trip),cur.shop),i=I(s,sortSt.item),q=Math.round(n(i?.qty)),sum=sortSt.split.reduce((a,x)=>a+Math.round(n(x)),0),el=$('bzmSplitSay');if(el){el.className='bzmk-note '+(sum===q?'green':'');el.innerHTML=`${ic(sum===q?'check':'alert')}<span>${sum===q?`All ${q} shared.`:`Shared ${sum} of ${q}.`}</span>`;}return;}
  if(f.closest('#bzmSort')&&sortSt){
   if(f.id==='bzmFind'){sortSt.find=f.value;const box=$('bzmFindList');if(box){const q=low(f.value),list=(DB().products||[]).filter(x=>x.productType!=='supplier'&&(!q||low(x.name).includes(q)||low(x.category).includes(q))).slice(0,40);box.innerHTML=list.map(x=>`<button type="button" class="bzmk-prow" data-m="pickP" data-id="${esc(x.id)}">${prodPic(x)}<span><b>${esc(x.name)}</b><small>${esc(x.category||'')} · ${n(x.qty)} in stock · cost ${cash(x.cost)}</small></span>${ic('chev')}</button>`).join('')||'<p class="bzmk-empty small">No product found.</p>';}return;}
   if(f.id==='bzmSPrice'){sortSt.price=f.value;const i=I(S(T(cur.trip),cur.shop),sortSt.item),pr=n(f.value),el=$('bzmProfit');if(el&&i)el.innerHTML=pr>0?`Profit on one: <b class="${pr-n(i.cost)<0?'loss':'gain'}">${cash(pr-n(i.cost))}</b>`:'';return;}
   if(f.dataset.nv!==undefined){sortSt.nv[+f.dataset.nv][f.dataset.k]=f.value;}
   if(f.dataset.v!==undefined||f.dataset.nv!==undefined){if(f.dataset.v!==undefined)sortSt.q[f.dataset.v]=f.value;const p=(DB().products||[]).find(x=>String(x.id)===String(sortSt.pid));const i=I(S(T(cur.trip),cur.shop),sortSt.item);const sum=(p?.variants||[]).reduce((a,v)=>a+Math.round(n(sortSt.q[v.id])),0)+newSum(sortSt);const h=f.closest('.bzk-body').querySelector('.bzmk-vars')?.previousElementSibling?.querySelector('span');if(h)h.textContent=`Which sizes / colours? (${sum} of ${n(i?.qty)})`;return;}
   if(f.dataset.f==='newCost'){sortSt.newCost=f.checked;return;}
   if(f.dataset.f==='newPrice'){sortSt.newPrice=f.checked;return drawSort();}
  }
  if(f.id==='bzmFPaid'){const s=S(T(cur.trip),cur.shop),say=$('bzmOweSay');if(s&&say){const rest=shopTotal(s)-n(f.value);say.querySelector('span').innerHTML=rest>0?`You will owe <b>${cash(rest)}</b> to ${esc(s.name)}.`:'Paid in full.';}}
 }

 // ---- Pay supplier: show what is owed from trips ------------------------------------------------------------------
 function owedBySupplier(name){const k=low(name);let a=0;trips().forEach(t=>(t.shops||[]).forEach(s=>{if(low(s.name)===k)a+=owed(s);}));return a;}
 function hookPay(){
  const B=BANK();if(!B||B.openPay.__bzm)return;const o=B.openPay;
  const w=function(name){const r=o.apply(this,arguments);try{const tot=trips().reduce((a,t)=>a+sums(t).owed,0);const body=document.querySelector('#bzBankPay .bzk-body');
    if(tot>0&&body&&!body.querySelector('.bzmk-paynote')){const p=document.createElement('p');p.className='bzmk-note gold bzmk-paynote';const who=name&&owedBySupplier(name)?`You owe ${esc(name)} ${cash(owedBySupplier(name))} from market trips.`:`You owe ${cash(tot)} from market trips.`;p.innerHTML=`${ic('bag')}<span>${who} Pay it from the trip's shop (Pay balance) so the trip stays right.</span>`;body.insertBefore(p,body.firstChild);}}catch(e){}return r;};
  w.__bzm=true;B.openPay=w;
 }

 // ---- Back button ---------------------------------------------------------------------------------------------------
 window.BURHAN_TRIP_BACK=()=>{const el=[...document.querySelectorAll('.bzk-back.bzmk:not(.closing)')].pop();if(!el)return false;if(el.id==='bzmSort'&&sortSt&&sortSt.mode&&sortSt.mode!=='view'){sortSt.mode='';drawSort();return true;}if(el.id==='bzmItem')draft=null;close(el);return true;};

 function start(){hookPay();setTimeout(hookPay,1200);setTimeout(upSoon,4000);window.addEventListener('online',upSoon);}
 // photo space on this phone (for the Storage page)
 async function phoneBytes(){try{const d=await picDb();return await new Promise(res=>{let n=0,c=0;const r=d.transaction('p','readonly').objectStore('p').openCursor();r.onsuccess=()=>{const cur=r.result;if(!cur)return res({count:c,bytes:n});const v=String(cur.value||'');c++;n+=Math.floor((v.length-v.indexOf(',')-1)*3/4);cur.continue();};r.onerror=()=>res({count:c,bytes:n});});}catch(e){return {count:0,bytes:0};}}
 // Storage page: trips fully sorted and older than 60 days whose photos are still in the cloud.
 function oldCloudTrips(){const lim=Date.now()-60*864e5;return trips().filter(t=>!t.cloudCleared&&Date.parse(t.date||t.createdAt||0)<lim&&!tripLeft(t)&&tripPaths(t).length).map(t=>({id:t.id,name:t.name||'',date:t.date,count:tripPaths(t).length}));}
 function tripPaths(t){const out=[];(t.shops||[]).forEach(s=>{(s.items||[]).forEach(i=>i.picPath&&out.push(i.picPath));if(s.receipt?.picPath)out.push(s.receipt.picPath);});return out;}
 function tripLeft(t){return (t.shops||[]).reduce((a,s)=>a+(s.items||[]).filter(i=>!i.sorted).length,0)+(t.costs||[]).filter(c=>!c.sorted).length;}
 // Removes the cloud copies only. Records stay; photos still on this phone stay on this phone.
 async function clearCloud(ids){let n=0;for(const t of trips()){if(!ids.includes(t.id))continue;const paths=tripPaths(t);if(!paths.length)continue;
   const {error}=await client().storage.from(BUCKET).remove(paths);if(error)throw error;
   (t.shops||[]).forEach(s=>{(s.items||[]).forEach(i=>{i.picPath='';});if(s.receipt)s.receipt.picPath='';});t.cloudCleared=true;n+=paths.length;}
  if(n)saveDb();return n;}
 // Phone space: photos of fully sorted trips that are safely in the cloud can leave this phone (they open from the cloud).
 function phoneFreeable(){const out=[];trips().filter(t=>!tripLeft(t)).forEach(t=>(t.shops||[]).forEach(s=>{(s.items||[]).forEach(i=>{if(i.pic&&i.picPath)out.push(i);});if(s.receipt?.pic&&s.receipt.picPath)out.push(s.receipt);}));return out;}
 async function freePhone(){const list=phoneFreeable();if(!list.length)return 0;await picDel(list.map(o=>o.pic));list.forEach(o=>{o.pic='';});saveDb();return list.length;}
 function closeEvery(){draft=null;if(sortSt&&sortSt.mode&&sortSt.mode!=='view')sortSt.mode='';document.querySelectorAll('.bzk-back.bzmk:not(.closing)').forEach(el=>close(el));return true;}
 window.BURHAN_TRIP={closeEvery,open,resumeSort,newSaved,phoneBytes,oldCloudTrips,clearCloud,phoneFreeable:()=>phoneFreeable().length,freePhone,toSort:toSortAll,_test:{trips,sums,shopTotal,owed,toTake,paidAtShop,suggest,calc:()=>draft&&calc(),state:()=>({cur,draft,sortSt}),openTrip:openTripSheet,openShop:openShopSheet,sortSheet}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
