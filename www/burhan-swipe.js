/* BURHAN tab swipe: slide left or right on a page to move to the next or previous tab.
 * Only between the tabs INSIDE a page, never between pages. Works on POS, Charging,
 * Product, Credit, Expenses, Lending, Money, Reports, Sell, Orders, Products online.
 * Not on Home (owner's choice: Home opens the other pages).
 * It only presses the page's own tab buttons, so every tab keeps its own rules
 * (staff limits, Back to Overview first, saving). Changes no data or functions.
 *  - the page follows the finger a little, then glides to the new tab
 *  - at the first or last tab the page only stretches a little and springs back
 *  - ignored near the screen edges (Android's Back gesture), on boxes you type in,
 *    on rows that scroll sideways, on sliders, and when a window is open
 *  - if a page has two tab rows, the row above the finger wins
 */
(function(){
 'use strict';
 if(window.BURHAN_SWIPE)return;
 // [tab bar, tab buttons inside it]
 const BARS=[
  ['.lux-tabs','[data-lux-tab]'],
  ['.bze-tabs','[data-etab]'],
  ['.bzm-tabs','[data-mt]'],
  ['.ml-workspace-tabs','[data-mltab]'],
  ['.bzr-tabs','[data-rt]'],
  ['.bzx-tabs','[data-tab]'],
  ['.bzw-seg','[data-f]'],
  ['.bzo-chips','button']
 ];
 const EDGE=24;            // px kept free for Android's Back gesture
 const LOCK=10;            // px before deciding sideways or up/down
 const EASE='cubic-bezier(.2,.8,.2,1)';
 const reduce=()=>document.documentElement.classList.contains('bz-reduce-motion')||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 const shown=el=>!!el&&el.getClientRects().length>0&&!el.closest('.hidden,[hidden]');
 const isOn=b=>b.classList.contains('active')||b.classList.contains('on')||b.getAttribute('aria-selected')==='true';

 function activeView(){
  const v=[...document.querySelectorAll('main section.view:not(.hidden), section.view:not(.hidden)')].find(shown);
  return v||null;
 }
 // all usable tab bars in this page, top to bottom
 function bars(view){
  const out=[],seen=new Set();
  for(const [bs,ts] of BARS){
   view.querySelectorAll(bs).forEach(bar=>{
    if(seen.has(bar)||!shown(bar))return;
    const tabs=[...bar.querySelectorAll(ts)].filter(b=>shown(b)&&!b.disabled&&b.getAttribute('aria-disabled')!=='true');
    if(tabs.length<2)return;
    const i=tabs.findIndex(isOn);if(i<0)return;
    seen.add(bar);out.push({bar,tabs,i,ts,bs});
   });
  }
  return out.sort((a,b)=>a.bar.compareDocumentPosition(b.bar)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
 }
 // the tab bar that owns the spot under the finger: the nearest one above it
 function pick(view,y){
  const list=bars(view);if(!list.length)return null;
  let best=list[0];
  for(const t of list){if(t.bar.getBoundingClientRect().top<=y)best=t;}
  return best;
 }
 function blocked(t,view){
  if(!t||!t.closest)return true;
  if(t.closest('input[type=range],select,[contenteditable=""],[contenteditable="true"],canvas,video,[data-no-swipe],.bz-noswipe'))return true;
  // a box you are typing in keeps the finger (moving the cursor, selecting words)
  const box=t.closest('input,textarea');if(box&&box===document.activeElement)return true;
  // a row that scrolls sideways keeps its own sideways scroll
  for(let el=t;el&&el!==view;el=el.parentElement){
   if(el.scrollWidth>el.clientWidth+2){const o=getComputedStyle(el).overflowX;if(o==='auto'||o==='scroll')return true;}
  }
  return false;
 }
 function anyWindowOpen(){
  const h=document.documentElement;
  if(h.classList.contains('bzx-lock'))return true;
  const m=document.getElementById('burhanTopMenu');if(m&&!m.hidden&&shown(m))return true;
  return false;
 }

 let g=null; // the current gesture
 function reset(){g=null;}
 function setX(view,x,fade){
  view.style.transform=x?`translate3d(${x}px,0,0)`:'';
  view.style.opacity=fade&&x?String(Math.max(.55,1-Math.abs(x)/360)):'';
 }
 function onStart(e){
  if(e.touches.length!==1){reset();return;}
  const p=e.touches[0];
  if(p.clientX<EDGE||p.clientX>innerWidth-EDGE){reset();return;}
  const view=activeView();
  if(!view||view.id==='home'||!view.contains(e.target)||anyWindowOpen()||blocked(e.target,view)){reset();return;}
  const sel=window.getSelection&&String(window.getSelection()||'');if(sel){reset();return;}
  g={view,x0:p.clientX,y0:p.clientY,t0:e.timeStamp||Date.now(),dx:0,mode:'',info:null,lastX:p.clientX,lastT:e.timeStamp||Date.now(),v:0};
 }
 function onMove(e){
  if(!g||e.touches.length!==1)return;
  const p=e.touches[0],dx=p.clientX-g.x0,dy=p.clientY-g.y0;
  if(!g.mode){
   if(Math.abs(dx)<LOCK&&Math.abs(dy)<LOCK)return;
   if(Math.abs(dx)<Math.abs(dy)*1.4){reset();return;} // up/down: normal scrolling
   const info=pick(g.view,g.y0);if(!info){reset();return;}
   g.mode='x';g.info=info;g.base=dx;
   g.view._bzA?.cancel?.();g.view.style.willChange='transform';
  }
  if(e.cancelable)e.preventDefault();
  const now=e.timeStamp||Date.now(),dt=Math.max(1,now-g.lastT);
  g.v=.7*g.v+.3*((p.clientX-g.lastX)/dt);g.lastX=p.clientX;g.lastT=now;
  g.dx=dx-g.base;
  if(reduce())return;
  const next=g.dx<0?g.info.i+1:g.info.i-1,can=next>=0&&next<g.info.tabs.length;
  const x=can?Math.sign(g.dx)*Math.min(Math.abs(g.dx)*.42,90):Math.sign(g.dx)*Math.min(Math.abs(g.dx)*.14,26);
  g.x=x;setX(g.view,x,can);
 }
 function springBack(view,from){
  if(!from||reduce()||!view.animate){setX(view,0);view.style.willChange='';return;}
  setX(view,0);
  const a=view.animate([{transform:`translate3d(${from}px,0,0)`},{transform:'none'}],{duration:240,easing:EASE});
  a.onfinish=a.oncancel=()=>{view.style.willChange='';};
 }
 function onEnd(){
  if(!g)return;const s=g;reset();
  if(s.mode!=='x')return;
  const {view,info}=s,dir=s.dx<0?1:-1,next=info.i+dir;
  const fast=Math.abs(s.v)>.45&&Math.abs(s.dx)>36&&Math.sign(s.v)===Math.sign(s.dx);
  const far=Math.abs(s.dx)>Math.min(110,innerWidth*.26);
  if(next<0||next>=info.tabs.length||!(fast||far)){springBack(view,s.x||0);return;}
  go(view,info,next,dir,s.x||0);
 }
 function go(view,info,next,dir,from){
  const press=()=>{
   setX(view,0);
   try{info.tabs[next].click();}catch(_){}
   navigator.vibrate?.(6);
   // the page may have been drawn again: find the tab bar again
   const v=activeView()||view;
   requestAnimationFrame(()=>reveal(v,info));
   if(reduce()||!v.animate){v.style.willChange='';return;}
   const a=v.animate([{opacity:.55,transform:`translate3d(${dir*46}px,0,0)`},{opacity:1,transform:'none'}],{duration:230,easing:EASE});
   v._bzA=a;a.onfinish=a.oncancel=()=>{v.style.willChange='';};
  };
  if(reduce()||!view.animate){press();return;}
  const out=view.animate([{opacity:Math.max(.55,1-Math.abs(from)/360),transform:`translate3d(${from}px,0,0)`},{opacity:.4,transform:`translate3d(${-dir*64}px,0,0)`}],{duration:110,easing:'ease-in',fill:'forwards'});
  setX(view,0);
  out.onfinish=()=>{press();out.cancel();};
  out.oncancel=null;
 }
 // keep the new tab in sight: scroll its bar sideways, and bring the bar back on screen
 function reveal(view,info){
  const bar=[...view.querySelectorAll(info.bs)].find(shown);if(!bar)return;
  const on=[...bar.querySelectorAll(info.ts)].find(isOn);
  if(on&&bar.scrollWidth>bar.clientWidth){
   const l=on.offsetLeft-bar.offsetLeft,r=l+on.offsetWidth;
   if(l<bar.scrollLeft)bar.scrollTo({left:Math.max(0,l-16),behavior:'smooth'});
   else if(r>bar.scrollLeft+bar.clientWidth)bar.scrollTo({left:r-bar.clientWidth+16,behavior:'smooth'});
  }
  const top=bar.getBoundingClientRect().top,head=document.getElementById('burhanTopHeader'),hh=head&&shown(head)?Math.max(0,head.getBoundingClientRect().bottom):0;
  if(top<hh)window.scrollBy(0,top-hh-10);
 }

 document.addEventListener('touchstart',onStart,{passive:true,capture:true});
 document.addEventListener('touchmove',onMove,{passive:false,capture:true});
 document.addEventListener('touchend',onEnd,{passive:true,capture:true});
 document.addEventListener('touchcancel',()=>{if(g&&g.mode==='x')springBack(g.view,g.x||0);reset();},{passive:true,capture:true});
 // (a sideways drag is not a tap: the browser sends no click after it)
 window.BURHAN_SWIPE={version:1,bars:v=>bars(v||activeView())};
})();
