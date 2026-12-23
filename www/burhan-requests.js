/* BURHAN: Customer requests and Shop needs (owner only, kept on the phone and in the daily cloud backups).
 *  - Customer requests: what a customer asked for that you don't have yet. A customer may pay a deposit:
 *    it goes into products money (movement 'customer_deposit'). When the item comes, "Sell to customer"
 *    opens Sell with the deposit taken off what the customer still pays. After the sale, the deposit is
 *    taken back out of products money ('deposit_used'), because the sale counts the full price.
 *    Cancelling: give all back, give part back or keep it ('deposit_refund').
 *  - Shop needs: a simple list of what the shop must buy, with a tick when bought.
 * Photos are small JPEGs kept on this phone only (IndexedDB 'burhan_req_photos_v1').
 * Records: db.shopRequests = [{id,kind:'request'|'need',title,customer,phone,size,qty,price,deposit,
 *   depositMethod,note,photoKey,status:'open'|'here'|'done'|'cancelled'|'bought',createdAt,...}]
 */
(function(){
 'use strict';
 if(window.BURHAN_REQUESTS)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>typeof window.money==='function'?window.money(n(v)):'₦'+n(v).toLocaleString('en-NG');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const toast=m=>window.toast?window.toast(m):alert(m);
 const uid=()=>typeof window.uid==='function'?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const isOwner=()=>(window.BURHAN_ACCESS||{}).role!=='staff';
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const DAY=864e5;
 const days=d=>Math.max(0,Math.floor((Date.now()-new Date(d||Date.now()).getTime())/DAY));
 const ago=d=>{const k=days(d);return k===0?'today':k===1?'yesterday':k+' days ago';};
 const F=v=>v?Number(v).toLocaleString('en-NG'):'';
 function list(){const d=DB();if(!Array.isArray(d.shopRequests))d.shopRequests=[];return d.shopRequests;}
 function find(id){return list().find(x=>x.id===id);}
 function save(){try{if(typeof window.save==='function')window.save();}catch(e){console.warn(e);}}
 const ask=async(title,message,ok)=>window.burhanConfirm?window.burhanConfirm({title,message,confirmText:ok||'Yes',danger:/delete|cancel|remove/i.test(ok||'')}):confirm(message);

 // ---- photos (phone only) -------------------------------------------------------
 let pdb=null;const mem=new Map();
 function picDb(){if(pdb)return pdb;pdb=new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('no photo store'));const r=indexedDB.open('burhan_req_photos_v1',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('p'))r.result.createObjectStore('p');};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}).catch(e=>{pdb=null;throw e;});return pdb;}
 async function picPut(k,v){mem.set(k,v);try{const d=await picDb();await new Promise((res,rej)=>{const t=d.transaction('p','readwrite');t.objectStore('p').put(v,k);t.oncomplete=res;t.onerror=()=>rej(t.error);});}catch(e){}}
 async function picGet(k){if(!k)return '';if(mem.has(k))return mem.get(k);try{const d=await picDb();const v=await new Promise((res,rej)=>{const r=d.transaction('p','readonly').objectStore('p').get(k);r.onsuccess=()=>res(r.result||'');r.onerror=()=>rej(r.error);});if(v)mem.set(k,v);return v;}catch(e){return '';}}
 async function picDel(k){if(!k)return;mem.delete(k);try{const d=await picDb();d.transaction('p','readwrite').objectStore('p').delete(k);}catch(e){}}
 function shrink(file,max=640,q=.6){return new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{try{const s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);const out=c.toDataURL('image/jpeg',q);URL.revokeObjectURL(url);res(out);}catch(e){URL.revokeObjectURL(url);rej(e);}};img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('This photo could not be read.'));};img.src=url;});}
 function pick(camera){document.querySelectorAll('input.bzrq-pick').forEach(x=>x.remove());return new Promise(res=>{const i=document.createElement('input');i.className='bzrq-pick';i.type='file';i.accept='image/*';if(camera)i.setAttribute('capture','environment');i.style.cssText='position:fixed;left:-9999px;opacity:0';document.body.appendChild(i);i.addEventListener('change',async()=>{const f=i.files&&i.files[0];i.remove();if(!f)return res('');try{res(await shrink(f));}catch(e){toast(e.message);res('');}});i.click();});}
 function fillPics(root){root.querySelectorAll('img[data-pk]').forEach(async im=>{const v=await picGet(im.dataset.pk);if(v){im.src=v;im.hidden=false;im.nextElementSibling?.remove?.();}});}

 // ---- money -----------------------------------------------------------------------
 const move=(amt,type,note,ref)=>window.BURHAN_addProductMoneyMovement?.(amt,type,note,ref);
 const held=()=>list().filter(r=>r.kind==='request'&&(r.status==='open'||r.status==='here')).reduce((a,r)=>a+n(r.deposit),0);

 // ---- state and drawing -----------------------------------------------------------
 // st.tab: 'request'|'need'; st.stack: views on top of the list ({v:'form'|'detail'|'cancel', id, f})
 let st=null;
 function open(tab){
  if(!isOwner())return toast('Only the owner can open requests and needs.');
  st={tab:tab==='need'?'need':'request',stack:[],showDone:false};draw();
 }
 function close(){$('bzReq')?.remove();st=null;}
 function back(){if(!st)return false;if(st.stack.length){st.stack.pop();draw();return true;}close();return true;}
 const top=()=>st.stack[st.stack.length-1];

 function card(r){
  const waitLong=r.status==='open'&&days(r.createdAt)>=3;
  const badge=r.status==='here'?'<em class="bzrq-tag here">Item is here</em>':r.status==='done'?'<em class="bzrq-tag ok">Sold</em>':r.status==='cancelled'?'<em class="bzrq-tag off">Cancelled</em>':r.status==='bought'?'<em class="bzrq-tag ok">Bought</em>':waitLong?`<em class="bzrq-tag late">Waiting ${days(r.createdAt)} days</em>`:'';
  const pic=r.photoKey?`<span class="bzrq-pic"><img data-pk="${esc(r.photoKey)}" alt="" hidden><i>${ic('camera')}</i></span>`:`<span class="bzrq-pic none">${ic(r.kind==='need'?'bag':'user')}</span>`;
  if(r.kind==='need')return `<div class="bzrq-row need ${r.status==='bought'?'is-done':''}"><button type="button" class="bzrq-tick" data-q="tick" data-id="${esc(r.id)}" aria-label="${r.status==='bought'?'Mark not bought':'Mark bought'}">${r.status==='bought'?ic('check'):''}</button>${pic}<button type="button" class="bzrq-main" data-q="detail" data-id="${esc(r.id)}"><b>${esc(r.title)}</b><small>${r.qty>1?'Need '+r.qty+' · ':''}${r.note?esc(r.note)+' · ':''}added ${ago(r.createdAt)}</small></button></div>`;
  return `<button type="button" class="bzrq-row" data-q="detail" data-id="${esc(r.id)}">${pic}<span class="bzrq-main"><b>${esc(r.title)}${r.size?` · size ${esc(r.size)}`:''}</b><small>${esc(r.customer||'Customer')}${r.phone?' · '+esc(r.phone):''} · ${ago(r.createdAt)}</small>${badge}</span><span class="bzrq-side">${n(r.deposit)>0?`<b>${cash(r.deposit)}</b><small>deposit</small>`:r.price?`<b>${cash(r.price)}</b><small>price</small>`:''}</span></button>`;
 }
 function listView(){
  const all=list().filter(r=>r.kind===st.tab);
  const live=all.filter(r=>st.tab==='need'?r.status!=='bought':(r.status==='open'||r.status==='here'));
  const old=all.filter(r=>!live.includes(r));
  const sort=a=>a.slice().sort((x,y)=>(y.status==='here')-(x.status==='here')||String(x.createdAt).localeCompare(String(y.createdAt)));
  const h=held();
  return `<div class="bzrq-tabs"><button type="button" class="${st.tab==='request'?'on':''}" data-q="tab" data-t="request">Customer requests${list().filter(r=>r.kind==='request'&&(r.status==='open'||r.status==='here')).length?`<em>${list().filter(r=>r.kind==='request'&&(r.status==='open'||r.status==='here')).length}</em>`:''}</button><button type="button" class="${st.tab==='need'?'on':''}" data-q="tab" data-t="need">Shop needs${list().filter(r=>r.kind==='need'&&r.status!=='bought').length?`<em>${list().filter(r=>r.kind==='need'&&r.status!=='bought').length}</em>`:''}</button></div>
   ${st.tab==='request'&&h>0?`<div class="bzrq-held">${ic('tag')}<span><b>${cash(h)}</b> customer deposits are in products money. This money belongs to customers until they collect.</span></div>`:''}
   <button type="button" class="bzrq-add" data-q="new">${ic('plus')}${st.tab==='need'?'Add something the shop needs':'Add a customer request'}</button>
   ${live.length?`<div class="bzrq-list">${sort(live).map(card).join('')}</div>`:`<p class="bzrq-empty">${st.tab==='need'?'Nothing on the list. Add what the shop needs to buy.':'No customer is waiting. When a customer asks for something you don\'t have, add it here.'}</p>`}
   ${old.length?`<button type="button" class="bzrq-more" data-q="old">${st.showDone?'Hide':'Show'} ${st.tab==='need'?'bought':'finished'} (${old.length})</button>${st.showDone?`<div class="bzrq-list dim">${old.slice().sort((x,y)=>String(y.doneAt||y.createdAt).localeCompare(String(x.doneAt||x.createdAt))).map(card).join('')}</div>${st.tab==='need'?'<button type="button" class="bzrq-more danger" data-q="clearBought">Remove all bought</button>':''}`:''}`:''}`;
 }
 function formView(v){
  const f=v.f,need=f.kind==='need';
  const inp=(k,label,ph,mode,extra='')=>`<label class="bzrq-f">${label}<input data-f="${k}" value="${esc(mode==='numeric'?F(f[k]):f[k]||'')}" placeholder="${esc(ph)}" ${mode?`inputmode="${mode}"`:''} autocomplete="off" ${extra}></label>`;
  const editing=!!v.id;const r=editing?find(v.id):null;const depLocked=editing&&n(r?.deposit)>0;
  return `<div class="bzrq-form">
   ${inp('title',need?'What does the shop need?':'What does the customer want?',need?'e.g. Shoe polish, nylon bags':'e.g. Black loafer, Gucci bag')}
   ${need?`<div class="bzrq-two">${inp('qty','How many (optional)','1','numeric')}${inp('note','Note (optional)','e.g. from Kano market')}</div>`:`
   <div class="bzrq-two">${inp('customer','Customer name','e.g. Hauwa')}${inp('phone','Phone (optional)','080…','tel')}</div>
   <div class="bzrq-two">${inp('size','Size (optional)','e.g. 42')}${inp('price','Agreed price (optional)','₦','numeric')}</div>
   ${depLocked?`<p class="bzrq-hint">Deposit paid: <b>${cash(r.deposit)}</b>. To change it, cancel the request and add it again.</p>`:`<div class="bzrq-two">${inp('deposit','Deposit paid now (optional)','₦0','numeric')}<label class="bzrq-f">Paid by<select data-f="depositMethod">${['Cash','Transfer','POS'].map(m=>`<option ${f.depositMethod===m?'selected':''}>${m}</option>`).join('')}</select></label></div>
   <p class="bzrq-hint">A deposit goes into products money, marked as a customer deposit.</p>`}
   ${inp('note','Note (optional)','e.g. wants it before Friday')}`}
   <div class="bzrq-photo">${f.photo?`<img src="${esc(f.photo)}" alt=""><button type="button" data-q="photoDel">Remove photo</button>`:`<button type="button" data-q="photo" data-cam="1">${ic('camera')}Take photo</button><button type="button" data-q="photo">Choose photo</button>`}</div>
   <button type="button" class="bzrq-save" data-q="save">${editing?'Save changes':need?'Add to the list':'Save request'}</button></div>`;
 }
 function detailView(v){
  const r=find(v.id);if(!r){st.stack.pop();return listView();}
  const need=r.kind==='need',live=r.status==='open'||r.status==='here';
  const rows=[];const row=(k,val)=>val?rows.push(`<div class="bzk-row"><div><small>${k}</small></div><strong>${val}</strong></div>`):0;
  if(!need){row('Customer',esc(r.customer||''));row('Phone',esc(r.phone||''));row('Size',esc(r.size||''));row('Agreed price',r.price?cash(r.price):'');row('Deposit paid',n(r.deposit)>0?`${cash(r.deposit)}${r.depositMethod?' · '+esc(r.depositMethod):''}`:'');
   if(r.status==='done')row('Sold',`${ago(r.doneAt)}${n(r.depositUsed)>0?' · deposit used':''}`);
   if(r.status==='cancelled')row('Cancelled',`${ago(r.doneAt)}${n(r.refund)>0?' · gave back '+cash(r.refund):''}${n(r.kept)>0?' · kept '+cash(r.kept):''}`);}
  else{row('How many',r.qty>1?String(r.qty):'');row('Status',r.status==='bought'?'Bought '+ago(r.doneAt):'Not bought yet');}
  row('Note',esc(r.note||''));row('Added',ago(r.createdAt));
  if((r.askedSuppliers||[]).length){const l=r.askedSuppliers[r.askedSuppliers.length-1];row('Asked',`${esc(l.name)} · ${ago(l.at)}${r.askedSuppliers.length>1?` (+${r.askedSuppliers.length-1})`:''}`);}
  const btn=(q,label,cls='')=>`<button type="button" class="bzrq-act ${cls}" data-q="${q}" data-id="${esc(r.id)}">${label}</button>`;
  return `<div class="bzrq-detail">
   ${r.photoKey?`<button type="button" class="bzrq-big" data-q="view" data-id="${esc(r.id)}"><img data-pk="${esc(r.photoKey)}" alt="" hidden><i>${ic('camera')}</i></button>`:''}
   <h3>${esc(r.title)}</h3><div class="bzrq-sum">${rows.join('')}</div>
   <div class="bzrq-acts">
    ${!need&&live?btn('sell',`${ic('cart')}Sell to customer${n(r.deposit)>0?' · deposit '+cash(r.deposit)+' off':''}`,'main'):''}
    ${!need&&r.status==='open'?btn('here','Item is here (bought)'):''}
    ${!need&&r.phone?btn('wa',`${ic('whatsapp')}WhatsApp ${esc(r.customer||'customer')}`):''}
    ${(need||live)?btn('askSup',`${ic('user')}Ask a supplier`):''}
    ${btn('shareWa',`${ic('whatsapp')}Share on WhatsApp`)}
    ${need?btn('tick',r.status==='bought'?'Mark not bought':`${ic('check')}Mark bought`,r.status==='bought'?'':'main'):''}
    ${(need||live)?btn('edit',`${ic('edit')}Change`):''}
    ${!need&&live?btn('cancel','Cancel request','danger'):''}
    ${need||!live||!n(r.deposit)?btn('del',`${ic('trash')}Delete`,'danger'):''}
   </div></div>`;
 }
 function cancelView(v){
  const r=find(v.id);if(!r){st.stack.pop();return listView();}
  const d=n(r.deposit);
  return `<div class="bzrq-form"><h3>Cancel ${esc(r.customer||'customer')}'s request</h3>
   ${d>0?`<p class="bzrq-hint">The customer paid a deposit of <b>${cash(d)}</b>. What happens to it?</p>
   <div class="bzrq-pots">${[['all','Give it all back'],['part','Give part back'],['keep','Keep it']].map(([k,t])=>`<button type="button" class="${v.how===k?'on':''}" data-q="how" data-k="${k}">${t}</button>`).join('')}</div>
   ${v.how==='part'?`<label class="bzrq-f">Amount to give back<input data-c="amt" inputmode="numeric" value="${esc(F(v.amt))}" placeholder="₦"></label>`:''}
   ${v.how&&v.how!=='keep'?`<p class="bzrq-hint">The money given back comes out of products money.</p>`:''}
   ${v.how==='keep'?`<p class="bzrq-hint">The deposit stays in products money as shop money.</p>`:''}`:'<p class="bzrq-hint">No deposit was paid.</p>'}
   <label class="bzrq-f">Reason (optional)<input data-c="why" value="${esc(v.why||'')}" placeholder="e.g. customer changed mind"></label>
   <button type="button" class="bzrq-save danger" data-q="doCancel">Cancel the request</button></div>`;
 }
 // ---- sharing: to a supplier, or anywhere on WhatsApp (with the photo when there is one) ----
 function suppliers(){
  const d=DB(),m=new Map();
  (d.suppliers||[]).forEach(x=>{const nm=String(x&&x.name||'').trim();if(nm)m.set(nm.toLowerCase(),{name:nm,phone:String(x.phone||'').trim()});});
  return [...m.values()].sort((a,b)=>(!!b.phone-!!a.phone)||a.name.localeCompare(b.name));
 }
 function supView(v){
  const list=suppliers();
  return `<div class="bzrq-form"><p class="bzrq-hint">Choose who to ask. The message${find(v.id)?.photoKey?' and the photo':''} go${find(v.id)?.photoKey?'':'es'} to their WhatsApp.</p>
   ${list.length?`<div class="bzrq-list">${list.map((x,i)=>`<button type="button" class="bzrq-row" data-q="supSend" data-i="${i}" ${x.phone?'':'disabled'}><span class="bzrq-pic none">${ic('user')}</span><span class="bzrq-main"><b>${esc(x.name)}</b><small>${x.phone?esc(x.phone):'No phone saved · add it in Suppliers'}</small></span></button>`).join('')}</div>`:'<p class="bzrq-hint">No suppliers with a phone yet. Type a number below.</p>'}
   <label class="bzrq-f">Or type a number<input data-c="supNum" inputmode="tel" placeholder="080…" value="${esc(v.num||'')}"></label>
   <button type="button" class="bzrq-save" data-q="supSend" data-i="-1">Send on WhatsApp</button></div>`;
 }
 function supText(r,name){
  const what=`${r.title}${r.size?` (size ${r.size})`:''}${r.qty>1?` · ${r.qty} pieces`:''}`;
  return `Hello${name?' '+name:''}, this is BURHAN Business Store. ${r.kind==='need'?'I need':'Do you have'}: ${what}${r.kind==='need'?'. Do you have it?':'?'} Please send me the price.${r.note&&r.kind==='need'?' Note: '+r.note:''}`;
 }
 function anyText(r){
  return r.kind==='need'?`BURHAN Business Store needs: ${r.title}${r.qty>1?` · ${r.qty} pieces`:''}.${r.note?' '+r.note+'.':''}`
   :`Looking for: ${r.title}${r.size?` · size ${r.size}`:''}. Who has it? Send me the price. BURHAN Business Store.`;
 }
 function toPng(u){return new Promise(res=>{if(!u)return res('');if(/^data:image\/png/.test(u))return res(u);const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);res(c.toDataURL('image/png'));}catch(e){res('');}};im.onerror=()=>res('');im.src=u;});}
 async function send(r,phone,text){
  const num=phone?window.burhanWhatsAppNumber?.(phone):'';
  if(phone&&!num)return toast('This phone number does not look right, like 0803 123 4567.');
  const photo=r.photoKey?await toPng(await picGet(r.photoKey)):'';
  if(photo&&typeof window.BURHAN_ANDROID_SHARE_RECEIPT==='function'){
   try{await window.BURHAN_ANDROID_SHARE_RECEIPT({dataUrl:photo,direct:!!num,phone:num||'',text,filename:`BURHAN-request-${r.id}.png`});return true;}
   catch(e){if(e&&e.name==='AbortError')return false;console.warn('photo share',e);}
  }
  if(num)return window.burhanOpenWhatsApp?.(num,text);
  try{if(navigator.share){await navigator.share({text});return true;}}catch(e){if(e&&e.name==='AbortError')return false;}
  try{window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank');}catch(e){}
  return true;
 }
 function draw(){
  if(!st)return;
  let el=$('bzReq');
  if(!el){el=document.createElement('div');el.id='bzReq';el.className='bzk-back';document.body.appendChild(el);el.addEventListener('click',onClick);el.addEventListener('input',onInput);el.addEventListener('change',onInput);}
  const v=top();
  const title=!v?'Requests & needs':v.v==='form'?(v.id?'Change':v.f.kind==='need'?'Add a shop need':'New customer request'):v.v==='cancel'?'Cancel request':v.v==='sup'?'Ask a supplier':(find(v.id)?.kind==='need'?'Shop need':'Customer request');
  const body=!v?listView():v.v==='form'?formView(v):v.v==='cancel'?cancelView(v):v.v==='sup'?supView(v):detailView(v);
  el.innerHTML=`<div class="bzd-sheet bzk-sheet bzrq" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="bzd-grab"></div>
   <div class="bzd-head"><div>${v?'<small>Requests & needs</small>':'<small>Owner only</small>'}<b>${esc(title)}</b></div><button type="button" class="bzd-x" data-q="x" aria-label="${v?'Close this step':'Close'}">${v?'‹':'×'}</button></div>
   <div class="bzd-body">${body}</div></div>`;
  fillPics(el);
 }

 // ---- actions ---------------------------------------------------------------------
 function onInput(e){const t=e.target,v=st&&top();if(!v)return;
  if(t.dataset.f&&v.f){v.f[t.dataset.f]=['qty','price','deposit'].includes(t.dataset.f)?n(t.value):t.value;
   if(['price','deposit','qty'].includes(t.dataset.f)&&e.type==='input'){const p=t.selectionStart,len=t.value.length;t.value=F(n(t.value))||'';try{t.setSelectionRange(p+t.value.length-len,p+t.value.length-len);}catch(_){}}}
  if(t.dataset.c==='amt'){v.amt=n(t.value);const p=t.selectionStart,len=t.value.length;t.value=F(v.amt)||'';try{t.setSelectionRange(p+t.value.length-len,p+t.value.length-len);}catch(_){}}
  if(t.dataset.c==='why')v.why=t.value;
  if(t.dataset.c==='supNum')v.num=t.value;
 }
 async function onClick(e){
  const el=$('bzReq');if(!st)return;
  if(e.target===el)return close();
  const b=e.target.closest('[data-q]');if(!b)return;
  const q=b.dataset.q,id=b.dataset.id,v=top();
  if(q==='x')return back();
  if(q==='tab'){st.tab=b.dataset.t;st.showDone=false;return draw();}
  if(q==='old'){st.showDone=!st.showDone;return draw();}
  if(q==='new'){st.stack.push({v:'form',f:{kind:st.tab,title:'',customer:'',phone:'',size:'',price:0,deposit:0,depositMethod:'Cash',qty:0,note:'',photo:''}});return draw();}
  if(q==='detail'){st.stack.push({v:'detail',id});return draw();}
  if(q==='view'){const r=find(id);const u=await picGet(r?.photoKey);if(u)window.BURHAN_PHOTOVIEW?.openUrls?.([u],0,r.title);return;}
  if(q==='photo'){const u=await pick(!!b.dataset.cam);if(u&&v?.f){v.f.photo=u;v.f.photoChanged=true;draw();}return;}
  if(q==='photoDel'){if(v?.f){v.f.photo='';v.f.photoChanged=true;draw();}return;}
  if(q==='save')return saveForm(v);
  if(q==='tick'){const r=find(id);if(!r)return;r.status=r.status==='bought'?'open':'bought';r.doneAt=r.status==='bought'?new Date().toISOString():'';save();toast(r.status==='bought'?'Marked bought.':'Back on the list.');return draw();}
  if(q==='clearBought'){const gone=list().filter(r=>r.kind==='need'&&r.status==='bought');if(!gone.length)return;if(!await ask('Remove bought items?',`Remove ${gone.length} bought item${gone.length>1?'s':''} from the list?`,'Remove'))return;gone.forEach(r=>picDel(r.photoKey));DB().shopRequests=list().filter(r=>!gone.includes(r));save();return draw();}
  if(q==='edit'){const r=find(id);if(!r)return;const photo=await picGet(r.photoKey);st.stack.push({v:'form',id,f:{...r,photo}});return draw();}
  if(q==='here'){const r=find(id);if(!r)return;r.status='here';r.hereAt=new Date().toISOString();save();toast('Marked: the item is here.'+(r.phone?' Tell the customer on WhatsApp.':''));return draw();}
  if(q==='wa'){const r=find(id);if(!r)return;const num=window.burhanWhatsAppNumber?.(r.phone||'');if(!num)return toast('This phone number does not look right.');
   const msg=r.status==='here'?`Hello ${r.customer||''}, good news from BURHAN Business Store. The ${r.title}${r.size?' (size '+r.size+')':''} you asked for is here.${n(r.deposit)>0?` You paid ${cash(r.deposit)} deposit${r.price?`, the balance is ${cash(Math.max(0,n(r.price)-n(r.deposit)))}`:''}.`:''} You can come and collect it.`:`Hello ${r.customer||''}, this is BURHAN Business Store about the ${r.title}${r.size?' (size '+r.size+')':''} you asked for.`;
   return window.burhanOpenWhatsApp?.(num,window.burhanWithHub(msg));}
  if(q==='sell')return sell(id);
  if(q==='askSup'){st.stack.push({v:'sup',id,num:''});return draw();}
  if(q==='supSend'){const r=find(v?.id);if(!r)return;const i=Number(b.dataset.i);const x=i>=0?suppliers()[i]:null;const ph=x?x.phone:String(v.num||'').trim();if(!ph)return toast('Choose a supplier or type a number.');
   if(await send(r,ph,supText(r,x?x.name:''))!==false){r.askedSuppliers=[...(r.askedSuppliers||[]),{name:x?x.name:ph,at:new Date().toISOString()}].slice(-10);save();}return;}
  if(q==='shareWa'){const r=find(id);if(r)send(r,'',anyText(r));return;}
  if(q==='cancel'){st.stack.push({v:'cancel',id,how:n(find(id)?.deposit)>0?'all':'',amt:0,why:''});return draw();}
  if(q==='how'){v.how=b.dataset.k;return draw();}
  if(q==='doCancel')return doCancel(v);
  if(q==='del'){const r=find(id);if(!r)return;if(!await ask('Delete this?',`Delete "${r.title}"? This cannot be undone.`,'Delete'))return;picDel(r.photoKey);DB().shopRequests=list().filter(x=>x!==r);save();st.stack=[];toast('Deleted.');return draw();}
 }
 async function saveForm(v){
  const f=v.f,need=f.kind==='need';
  const title=String(f.title||'').trim();if(!title)return toast(need?'Type what the shop needs.':'Type what the customer wants.');
  if(!need&&!String(f.customer||'').trim())return toast('Type the customer\'s name.');
  const dep=v.id?0:n(f.deposit);
  if(dep<0||n(f.price)<0)return toast('Amounts cannot be below zero.');
  if(dep>0&&!await ask('Save the deposit?',`${cash(dep)} from ${String(f.customer).trim()} goes into products money as a customer deposit.`,'Save'))return;
  let r=v.id?find(v.id):null;const isNew=!r;
  if(isNew){r={id:uid(),kind:f.kind,status:'open',createdAt:new Date().toISOString()};list().unshift(r);}
  r.title=title;r.note=String(f.note||'').trim();r.qty=n(f.qty);
  if(!need){r.customer=String(f.customer).trim();r.phone=String(f.phone||'').trim();r.size=String(f.size||'').trim();r.price=n(f.price);if(isNew){r.deposit=dep;r.depositMethod=dep>0?f.depositMethod||'Cash':'';}}
  if(f.photoChanged){if(r.photoKey)picDel(r.photoKey);r.photoKey='';if(f.photo){r.photoKey='rq_'+r.id+'_'+Date.now().toString(36);await picPut(r.photoKey,f.photo);}}
  if(isNew&&dep>0)move(dep,'customer_deposit',`Customer deposit · ${r.customer} · ${r.title}${r.depositMethod?' · '+r.depositMethod:''}`,r.id);
  save();window.renderAll?.();
  st.stack.pop();toast(isNew?(need?'Added to the list.':'Request saved.'):'Saved.');draw();
 }
 async function doCancel(v){
  const r=find(v.id);if(!r)return;const d=n(r.deposit);
  let refund=0;
  if(d>0){if(!v.how)return toast('Choose what happens to the deposit.');refund=v.how==='all'?d:v.how==='part'?n(v.amt):0;
   if(v.how==='part'&&(refund<=0||refund>d))return toast(`Type an amount between ₦1 and ${cash(d)}.`);}
  if(!await ask('Cancel the request?',refund>0?`Give ${r.customer||'the customer'} ${cash(refund)} back from products money?`:d>0?`Keep the ${cash(d)} deposit as shop money?`:'Cancel this request?','Yes, cancel'))return;
  if(refund>0)move(-refund,'deposit_refund',`Deposit given back · ${r.customer} · ${r.title}`,r.id);
  r.status='cancelled';r.doneAt=new Date().toISOString();r.refund=refund;r.kept=d-refund;r.reason=String(v.why||'').trim();
  save();window.renderAll?.();st.stack=[];toast('Request cancelled.');draw();
 }

 // ---- selling a request: the deposit is taken off at checkout ------------------------
 let pending=null;   // {id,deposit,at}
 function sell(id){
  const r=find(id);if(!r)return;
  pending={id:r.id,deposit:n(r.deposit),at:Date.now()};
  const set=(fid,val)=>{const e=$(fid);if(e){e.value=val;e.dispatchEvent(new Event('input',{bubbles:true}));}};
  close();
  window.BURHAN_SALE?.open?.();
  setTimeout(()=>{set('saleCustomer',r.customer||'');set('salePhone',r.phone||'');},300);
  toast(n(r.deposit)>0?`Pick the item. ${cash(r.deposit)} deposit will be taken off at checkout.`:'Pick the item for '+(r.customer||'the customer')+'.');
 }
 function pendingInfo(){
  if(!pending)return null;
  if(Date.now()-pending.at>3*3600e3){pending=null;return null;}
  const r=find(pending.id);if(!r||!(r.status==='open'||r.status==='here')){pending=null;return null;}
  return {id:r.id,deposit:n(r.deposit),customer:r.customer||'',title:r.title};
 }
 function pendingDeposit(){return pendingInfo()?.deposit||0;}
 function clearPending(){pending=null;}
 // after a sale goes through: the deposit already sits in products money, the sale counted it again
 function hookSale(){
  const orig=window.completeSale;if(typeof orig!=='function'||orig.__bzrq)return;
  const w=async function(...a){
   const p=pendingInfo();const before=(DB().sales||[])[0]?.id;
   const out=await orig.apply(this,a);
   afterSale(p,before);
   return out;};
  w.__bzrq=true;window.completeSale=w;
 }
 function afterSale(p,before){
  try{const s=(DB().sales||[])[0];
   if(p&&s&&s.id!==before&&!s.cancelled){const r=find(p.id);
    if(r){if(p.deposit>0)move(-p.deposit,'deposit_used',`Deposit used in sale · ${r.customer} · ${r.title}`,s.id);
     r.status='done';r.doneAt=new Date().toISOString();r.saleId=s.id;r.depositUsed=p.deposit;save();window.renderAll?.();}
    pending=null;}}catch(e){console.warn('request after sale',e);}
 }
 hookSale();setTimeout(hookSale,1500);

 // ---- reminders: requests waiting 3+ days, or items here not collected 2+ days ----------
 function waiting(){
  const w=list().filter(r=>r.kind==='request'&&((r.status==='open'&&days(r.createdAt)>=3)||(r.status==='here'&&days(r.hereAt||r.createdAt)>=2)));
  return {count:w.length,here:w.filter(r=>r.status==='here').length};
 }

 window.BURHAN_REQUESTS={open,close,back,waiting,held,pendingInfo,pendingDeposit,clearPending,_test:{list,find,state:()=>st,afterSale}};
})();
