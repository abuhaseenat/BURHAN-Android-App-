/* BURHAN: full-screen product photos, like the Hub.
 * Tap a product photo in the cart, in Stock, or in a product's window: the photos open full screen.
 * Swipe left/right between photos, double-tap (or tap the + button) to zoom in and drag to look closer.
 * Uses the sharpest copy on the phone (the original, else the saved photo). Back or ✕ closes it.
 */
(function(){
 'use strict';
 if(window.BURHAN_PHOTOVIEW)return;
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const toast=m=>window.toast?window.toast(m):alert(m);

 function sources(p){
  const small=(Array.isArray(p.photos)&&p.photos.length?p.photos:(p.photo?[p.photo]:[])).filter(Boolean).slice(0,4);
  const big=window.BURHAN_PRODUCT_PHOTO_ORIGINALS?.get?.(String(p.id))||p.photosOriginal||[];
  return small.map((u,i)=>big[i]||u);
 }
 let idx=0,list=[];
 function open(id,start){
  const p=(DB().products||[]).find(x=>String(x.id)===String(id));
  return show(p?sources(p):[],start,p?.name);
 }
 function openUrls(urls,start,title){return show((urls||[]).filter(Boolean),start,title);}
 function show(urls,start,title){
  const p={name:title||''};
  list=urls;
  if(!list.length)return toast('No photo for this product yet.');
  idx=Math.max(0,Math.min(list.length-1,Number(start)||0));
  document.getElementById('bzPhotoFull')?.remove();
  const el=document.createElement('div');el.id='bzPhotoFull';el.className='bzpv';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Product photo');
  const name=String(p.name||'').trim();
  el.innerHTML=`<div class="bzpv-top"><span>${name?esc(name)+' · ':''}<b class="bzpv-n">${idx+1}</b> / ${list.length}</span><button type="button" class="bzpv-x" aria-label="Close photo">✕</button></div>
   <div class="bzpv-strip">${list.map(u=>`<div class="bzpv-page"><img src="${esc(u)}" alt="" draggable="false"></div>`).join('')}</div>
   ${list.length>1?`<div class="bzpv-dots">${list.map((u,i)=>`<i class="${i===idx?'on':''}"></i>`).join('')}</div>`:''}
   <button type="button" class="bzpv-zoom" aria-label="Zoom">＋</button>`;
  document.body.appendChild(el);
  const strip=el.querySelector('.bzpv-strip');
  requestAnimationFrame(()=>{strip.scrollLeft=idx*strip.clientWidth;});
  strip.addEventListener('scroll',()=>{const i=Math.round(strip.scrollLeft/Math.max(1,strip.clientWidth));if(i!==idx){unzoom();idx=i;mark();}},{passive:true});
  el.querySelector('.bzpv-x').addEventListener('click',close);
  el.querySelector('.bzpv-zoom').addEventListener('click',()=>toggle(null));
  let last=0;
  strip.addEventListener('click',e=>{const now=Date.now();if(now-last<320){toggle(e);last=0;}else last=now;});
 }
 function page(){return document.querySelectorAll('#bzPhotoFull .bzpv-page')[idx];}
 function mark(){
  const el=document.getElementById('bzPhotoFull');if(!el)return;
  const n=el.querySelector('.bzpv-n');if(n)n.textContent=idx+1;
  el.querySelectorAll('.bzpv-dots i').forEach((d,k)=>d.classList.toggle('on',k===idx));
 }
 function unzoom(){document.querySelectorAll('#bzPhotoFull .bzpv-page.zoom').forEach(pg=>{pg.classList.remove('zoom');pg.scrollTo(0,0);});const s=document.querySelector('#bzPhotoFull .bzpv-strip');if(s)s.style.overflowX='';const z=document.querySelector('#bzPhotoFull .bzpv-zoom');if(z)z.textContent='＋';}
 function toggle(e){
  const pg=page();if(!pg)return;
  if(pg.classList.contains('zoom'))return unzoom();
  pg.classList.add('zoom');
  const s=document.querySelector('#bzPhotoFull .bzpv-strip');if(s)s.style.overflowX='hidden';   // drag looks around, it does not change photo
  const z=document.querySelector('#bzPhotoFull .bzpv-zoom');if(z)z.textContent='－';
  requestAnimationFrame(()=>{const r=pg.getBoundingClientRect();const fx=e?(e.clientX-r.left)/r.width:0.5,fy=e?(e.clientY-r.top)/r.height:0.5;pg.scrollLeft=(pg.scrollWidth-pg.clientWidth)*fx;pg.scrollTop=(pg.scrollHeight-pg.clientHeight)*fy;});
 }
 function close(){document.getElementById('bzPhotoFull')?.remove();}

 // where photos can be tapped
 document.addEventListener('click',e=>{
  // checkout cart thumbnail
  const ct=e.target.closest('.bzx-item .bzx-ithumb');
  if(ct){const i=Number(ct.closest('.bzx-item').dataset.i);const item=(window.cart||(typeof cart!=='undefined'?cart:[]))[i];if(item?.productId){e.preventDefault();e.stopPropagation();return open(item.productId,0);}}
  // big photo in the sell product window
  const sg=e.target.closest('#bzSheet .bzx-strip img');
  if(sg){const id=sg.closest('.bzx-gal')?.dataset.pid;const imgs=[...sg.parentElement.querySelectorAll('img')];if(id){e.preventDefault();e.stopPropagation();return open(id,imgs.indexOf(sg));}}
  // stock card photo
  const sp=e.target.closest('.bzs-card .bzs-photo');
  if(sp&&sp.querySelector('img')){const id=sp.closest('.bzs-card').dataset.id;e.preventDefault();e.stopPropagation();return open(id,0);}
 },true);
 // the old small photo box (product information window) opens this viewer instead
 function hook(){const old=window.viewProductImage;if(typeof old!=='function'||old.__bzpv)return;const w=function(id){try{return open(id,0);}catch(e){return old.apply(this,arguments);}};w.__bzpv=true;window.viewProductImage=w;}
 hook();setTimeout(hook,1500);
 window.BURHAN_PHOTOVIEW={open,openUrls,close};
})();
