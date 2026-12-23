/* BURHAN: pull a window down by its top handle to close it (APK 421, owner's request).
 * Works on every bottom window with a handle bar (.bzd-grab, .bzx-grab, .bzlf-grab, .bzrf-grab).
 * Start the drag on the handle, the title row, or anywhere in the window when it is scrolled to the top. The window follows the finger;
 * let go after about a third of a finger length (or a quick flick) and it closes the same way
 * as its own ✕ button, so every window keeps its own closing rules (Market trip and Requests & needs close
 * completely, all steps). Otherwise it springs back.
 * Changes no data. Only transform is animated (smooth on the phone).
 */
(function(){
 'use strict';
 if(window.BURHAN_SHEETDRAG)return;
 const GRAB='.bzd-grab,.bzx-grab,.bzlf-grab,.bzrf-grab';
 let d=null;
 // the window: the nearest box that has a handle bar as its own child
 function sheetOf(t){
  for(let el=t;el&&el!==document.body;el=el.parentElement){if(el.querySelector?.(':scope > '+GRAB))return el;}
  return null;
 }
 // true when the finger is on a part that is scrolled down (then the swipe scrolls up instead)
 function scrolledDown(t,sh){
  for(let el=t;el&&el!==sh.parentElement;el=el.parentElement){
   if(el.scrollTop>0){const oy=getComputedStyle(el).overflowY;if(oy==='auto'||oy==='scroll')return true;}
  }
  return false;
 }
 function closeSheet(sh){
  // windows that open more steps on top (Market trip, Requests & needs): pulling down closes the whole thing,
  // not just one step (owner, 23 Dec). Back still goes one step at a time.
  const host=sh.closest('.bzk-back');
  if(host?.classList.contains('bzmk')&&window.BURHAN_TRIP?.closeEvery)return window.BURHAN_TRIP.closeEvery();
  if(host?.id==='bzReq'&&window.BURHAN_REQUESTS?.close){window.BURHAN_REQUESTS.close();return true;}
  const x=sh.querySelector('.bzd-x,[data-a="sclose"],[aria-label="Close"],.lux-record-modal-close,.modal-close');
  if(x){x.click();return true;}
  const back=sh.parentElement;if(back){back.dispatchEvent(new MouseEvent('click',{bubbles:true}));return true;}
  return false;
 }
 document.addEventListener('touchstart',e=>{
  if(e.touches.length!==1)return;const t=e.target;if(!(t instanceof Element))return;
  if(t.closest('input,textarea,select'))return;
  if(t.closest('input[type=range],[data-noswipe],.bzx-sizes,.bza-grid'))return;
  const sh=sheetOf(t);if(!sh)return;
  const onGrab=!!t.closest(GRAB+',.bzd-head');if(!onGrab&&scrolledDown(t,sh))return;
  d={sh,y0:e.touches[0].clientY,x0:e.touches[0].clientX,t0:Date.now(),dy:0,on:false};
 },{passive:true});
 document.addEventListener('touchmove',e=>{
  if(!d)return;const y=e.touches[0].clientY,x=e.touches[0].clientX;const dy=y-d.y0,dx=x-d.x0;
  if(!d.on){if(Math.abs(dx)>Math.abs(dy)+4||dy<-6){d=null;return;}if(dy<8)return;d.on=true;d.sh.style.transition='none';}
  d.dy=Math.max(0,dy);d.sh.style.transform=`translateY(${d.dy}px)`;
  if(e.cancelable)e.preventDefault();
 },{passive:false});
 function end(){
  if(!d)return;const {sh,dy,t0,on}=d;d=null;if(!on)return;
  const fast=dy>40&&(Date.now()-t0)<260,far=dy>Math.min(140,sh.offsetHeight*.25);
  sh.style.transition='transform .2s ease';
  if(fast||far){sh.style.transform=`translateY(${sh.offsetHeight}px)`;setTimeout(()=>{if(!closeSheet(sh)){sh.style.transform='';}setTimeout(()=>{sh.style.transform='';sh.style.transition='';},400);},170);}
  else{sh.style.transform='';setTimeout(()=>{sh.style.transition='';},220);}
 }
 document.addEventListener('touchend',end,{passive:true});
 document.addEventListener('touchcancel',end,{passive:true});
 window.BURHAN_SHEETDRAG={closeSheet};
})();
