/* BURHAN motion layer: light, phone-friendly animation. Changes no data or functions. */
(function(){
 'use strict';
 const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduce){document.documentElement.classList.add('bz-reduce-motion');return;}
 document.documentElement.classList.add('bz-motion');

 /* 1. Page enter: when a view becomes visible, its cards slide in one after another */
 const CARD='.panel,.stat,.item,.b2-finance-card,.b2-quick-action,.b2-performance,.ml-hero,.p410-hero,.bos-hero,.v41-pos-balance,.v42-charge-balance,.lux-module-hero,.product-card,.record-history-row,.expense-history-row,.burhan-icon-tile,.burhan-v3-tool-link,.lux-report-card,.bc-card,.bc-stat,.bos-metric,.bzh-hero,.bzh-card,.bzh-mini,.bzh-att,.bzh-qa button,.bzm-row,.bzm-card,.bzh-target,.bzh-orders,.bza-row,.bzs-card,.bzs-strip>*,.bzs-tools>button,.bzx-prod,.bz3-hero,.bz3-card,.bz3-mini,.bzo-row,.bzw-hero,.bzw-card,.bzw-brand,.bzw-stats>*';
 function enter(view){
  if(!view)return;view.classList.remove('bz-enter');void view.offsetWidth;view.classList.add('bz-enter');
  const done=new Set();let i=0;
  const pass=()=>view.querySelectorAll(CARD).forEach(el=>{if(done.has(el)||!el.offsetParent||el.closest('.bz-stagger-done'))return;const r=el.getBoundingClientRect();if(r.top>window.innerHeight*1.2)return;done.add(el);el.style.setProperty('--bz-d',Math.min(i++,10)*45+'ms');el.classList.remove('bz-in');void el.offsetWidth;el.classList.add('bz-in');});
  pass();
  // some pages draw their cards a moment after they open (Stock, Store…):
  // catch them as soon as they are added, before they are shown
  view._bzMO?.disconnect();const mo=new MutationObserver(pass);mo.observe(view,{childList:true,subtree:true});view._bzMO=mo;
  clearTimeout(view._bzT);view._bzT=setTimeout(()=>{mo.disconnect();view.classList.remove('bz-enter');view.querySelectorAll('.bz-in').forEach(el=>el.classList.remove('bz-in'));},1200);
  countUp(view);
 }
 const vo=new MutationObserver(ms=>{for(const m of ms){const v=m.target;if(v.classList.contains('view')&&!v.classList.contains('hidden')&&m.oldValue&&/\bhidden\b/.test(m.oldValue))enter(v);}});
 function watchViews(){document.querySelectorAll('section.view').forEach(v=>vo.observe(v,{attributes:true,attributeFilter:['class'],attributeOldValue:true}));}

 /* 2. Big money amounts count up to their value. Stops at once if the app changes the number itself. */
 const MONEY_SEL='.b2-performance strong,.b2-performance h2,.ml-hero strong,.p410-hero strong,.v41-pos-balance strong,.v42-charge-balance strong,.lux-module-hero strong,.lux-financial-number,.b2-finance-card strong,.b2-finance-card b,.bzh-big,.bzh-card-copy strong';
 const RE=/^([−\-]?)₦([\d,]+)$/;
 function countUp(scope){
  scope.querySelectorAll(MONEY_SEL).forEach(el=>{
   if(el.children.length||el._bzCounting||!el.offsetParent)return;const t=el.textContent.trim();const m=t.match(RE);if(!m)return;
   const target=+m[2].replace(/,/g,'');if(target<100)return;const sign=m[1];
   const start=performance.now(),dur=650;el._bzCounting=true;let last=null;
   const fmt=v=>sign+'₦'+Math.round(v).toLocaleString('en-US');
   const step=now=>{if(last!==null&&el.textContent!==last){el._bzCounting=false;return;} // app changed it: stop
    const k=Math.max(0,Math.min(1,(now-start)/dur)),e=1-Math.pow(1-k,3);
    if(k>=1){el.textContent=t;el._bzCounting=false;return;}
    last=fmt(target*e);el.textContent=last;requestAnimationFrame(step);};
   requestAnimationFrame(step);
  });
 }

 /* 3. Bottom bar: small bounce on the selected icon */
 document.addEventListener('click',e=>{const b=e.target.closest('#burhanLuxuryNav button');if(!b)return;b.classList.remove('bz-pop');void b.offsetWidth;b.classList.add('bz-pop');setTimeout(()=>b.classList.remove('bz-pop'),500);},true);

 function start(){watchViews();const v=[...document.querySelectorAll('section.view')].find(x=>!x.classList.contains('hidden'));if(v)setTimeout(()=>enter(v),150);
  // pages added later (Store, Products online…) are watched too
  let wt=0;new MutationObserver(()=>{clearTimeout(wt);wt=setTimeout(watchViews,120);}).observe(document.body,{childList:true,subtree:true});
  // switching a tab inside a page: its cards ease in too
  document.addEventListener('click',e=>{const t=e.target.closest?.('[role="tab"],[class*="-tabs"]>button,.bzh-period>button,[data-w="pf"]');if(!t)return;
   setTimeout(()=>{const v=[...document.querySelectorAll('section.view')].find(x=>!x.classList.contains('hidden')&&x.offsetParent!==null);if(v)enter(v);},90);},true);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
