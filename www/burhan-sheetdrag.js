/* BURHAN: pull a window down by its top handle to close it (APK 421, owner's request).
 * Works on every bottom window with a handle bar (.bzd-grab, .bzx-grab, .bzlf-grab, .bzrf-grab).
 * Start the drag on the handle or the window's title row. The window follows the finger;
 * let go after about a third of a finger length (or a quick flick) and it closes the same way
 * as its own ✕ button, so every window keeps its own closing rules. Otherwise it springs back.
 * Changes no data. Only transform is animated (smooth on the phone).
 */
(function(){
 'use strict';
 if(window.BURHAN_SHEETDRAG)return;
 const GRAB='.bzd-grab,.bzx-grab,.bzlf-grab,.bzrf-grab';
 let d=null;
 function sheetOf(t){
  const g=t.closest(GRAB);if(g)return g.parentElement;
  const head=t.closest('.bzd-head');if(head&&head.parentElement?.querySelector(':scope > '+GRAB))return head.parentElement;
  return null;
 }
 function closeSheet(sh){
  const x=sh.querySelector('.bzd-x,[data-a="sclose"],[aria-label="Close"],.lux-record-modal-close,.modal-close');
  if(x){x.click();return true;}
  const back=sh.parentElement;if(back){back.dispatchEvent(new MouseEvent('click',{bubbles:true}));return true;}
  return false;
 }
 document.addEventListener('touchstart',e=>{
  if(e.touches.length!==1)return;const t=e.target;if(!(t instanceof Element))return;
  if(t.closest('input,textarea,select'))return;
  const sh=sheetOf(t);if(!sh)return;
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
