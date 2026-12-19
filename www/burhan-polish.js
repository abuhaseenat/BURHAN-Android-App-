/* BURHAN polish & motion round (APK 385). Visual only: changes no data and no
 * business function.
 *  1. Pages slide in from the right going forward, from the left going Back.
 *  2. Sheets and windows slide/fade away when they close instead of vanishing.
 *  3. Big amounts on the new pages and sheets count up.
 *  4. A small celebration when a sale is done.
 *  5. Loading skeletons while the online store checks for orders.
 * Everything is skipped when the phone asks for reduced motion.
 */
(function(){
 'use strict';
 if(window.BURHAN_POLISH)return;
 const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const html=document.documentElement;
 window.BURHAN_POLISH={reduce};
 if(reduce)return;
 html.classList.add('bz-polish');

 /* 1. direction of travel: the Android shell marks <html> with bz-goback
  * while a Back press changes the page; anything else is forward (CSS). */

 /* 2. closing animation. The element loses its id at once (so code that
  * removes and re-creates the same window keeps working) and leaves after the
  * animation. Ids inside it go at once too. */
 const LEAVE='.bzk-back,.bzw-sheet,#mlModal,#bzQ,#bzSheet,#bzMAct,#bzDone,#bzTarget,#bzDate,.bos-order-detail-backdrop,#burhanTodayBreakdown,#saleConfirmModal,#burhanClearCartDialog';
 const nativeRemove=Element.prototype.remove;
 Element.prototype.remove=function(){
  try{
   if(this.isConnected&&!this.__bzLeaving&&this.nodeType===1&&this.parentElement===document.body&&this.matches(LEAVE)&&this.getClientRects().length){
    this.__bzLeaving=true;
    const id=this.id;if(id){this.dataset.bzWas=id;this.removeAttribute('id');}
    // inner ids go too: a new window with the same parts must not find the fading one (as with a real remove)
    this.querySelectorAll('[id]').forEach(x=>{x.dataset.bzWas=x.id;x.removeAttribute('id');});
    this.classList.add('bz-leaving');this.setAttribute('aria-hidden','true');
    const el=this;setTimeout(()=>nativeRemove.call(el),190);
    return;
   }
  }catch(e){}
  return nativeRemove.call(this);
 };

 /* 3. count-up for amounts on the new pages and in sheets */
 const RE=/^([−\-+]?)₦([\d,]+)$/;
 const SEL='.bzm-tile b,.bzq-sum b,.bz3-big,.bzq-stats b,.bzh2-score b,.bzx-receipt strong,.bzr-big,.bzr-hero strong';
 function countUp(scope){
  if(!scope||html.classList.contains('bz-hide-amounts'))return;
  scope.querySelectorAll(SEL).forEach(el=>{
   if(el.children.length||el._bzCounting||el._bzCounted===el.textContent||!el.offsetParent)return;
   const t=el.textContent.trim(),m=t.match(RE);if(!m)return;
   const target=+m[2].replace(/,/g,'');if(target<100){el._bzCounted=t;return;}
   const sign=m[1],start=performance.now(),dur=600;el._bzCounting=true;let last=null;
   const fmt=v=>sign+'₦'+Math.round(v).toLocaleString('en-US');
   const step=now=>{
    if(last!==null&&el.textContent!==last){el._bzCounting=false;return;}
    const k=Math.max(0,Math.min(1,(now-start)/dur)),e=1-Math.pow(1-k,3);
    if(k>=1){el.textContent=t;el._bzCounted=t;el._bzCounting=false;return;}
    last=fmt(target*e);el.textContent=last;requestAnimationFrame(step);
   };
   requestAnimationFrame(step);
  });
 }
 window.BURHAN_POLISH.countUp=countUp;

 /* 4. sale celebration: a short burst of confetti behind the tick */
 function celebrate(box){
  if(!box||box.querySelector('.bz-confetti'))return;
  const c=document.createElement('div');c.className='bz-confetti';c.setAttribute('aria-hidden','true');
  const colours=['#F2C25B','#3BCB8B','#4AB3E0','#F26D6D','#C27A22','#9C88F2'];
  let h='';for(let i=0;i<22;i++){const x=(Math.random()*2-1)*150,y=-(70+Math.random()*130),r=Math.round(Math.random()*540-270),d=Math.round(Math.random()*120);
   h+=`<i style="--x:${x.toFixed(0)}px;--y:${y.toFixed(0)}px;--r:${r}deg;--d:${d}ms;background:${colours[i%colours.length]}"></i>`;}
  c.innerHTML=h;box.appendChild(c);setTimeout(()=>c.remove(),1700);
 }

 /* 5. skeleton rows while the orders list is still loading */
 function skeleton(){
  const box=document.querySelector('#bzOrderList .bzo-empty');
  if(!box||!/Checking/.test(box.textContent)||box.previousElementSibling?.classList.contains('bz-skel'))return;
  box.insertAdjacentHTML('beforebegin',`<div class="bz-skel" aria-hidden="true">${'<div class="bz-skel-row"><i></i><span><b></b><small></small></span><em></em></div>'.repeat(4)}</div>`);
  box.hidden=true;
 }

 function scan(nodes){
  nodes.forEach(nd=>{
   if(nd.nodeType!==1)return;
   if(nd.id==='bzDone'){const t=nd.querySelector('.bzx-tick')||nd.querySelector('.bzx-done');celebrate(t);setTimeout(()=>countUp(nd),80);}
  });
 }
 function start(){
  new MutationObserver(ms=>{for(const m of ms){if(m.addedNodes.length)scan(m.addedNodes);}}).observe(document.body,{childList:true});
  // Amounts no longer count up each time a page or tab opens (owner: it read as flicker).
  // Only the sale done screen still counts its total. Orders shows skeletons while loading.
  const ol=()=>{const s=document.getElementById('bzOrderList');if(s&&!s.__bzSkel){s.__bzSkel=true;new MutationObserver(skeleton).observe(s,{childList:true,subtree:true});skeleton();}};
  ol();setInterval(ol,2000);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
