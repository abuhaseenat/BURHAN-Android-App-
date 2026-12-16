/* BURHAN motion layer: light, phone-friendly animation. Changes no data or functions. */
(function(){
 'use strict';
 const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduce){document.documentElement.classList.add('bz-reduce-motion');return;}
 document.documentElement.classList.add('bz-motion');

 /* 1. Page enter: when a view becomes visible, its cards slide in one after another */
 const CARD='.panel,.stat,.item,.b2-finance-card,.b2-quick-action,.b2-performance,.ml-hero,.p410-hero,.bos-hero,.v41-pos-balance,.v42-charge-balance,.lux-module-hero,.product-card,.record-history-row,.expense-history-row,.burhan-icon-tile,.burhan-v3-tool-link,.lux-report-card,.bc-card,.bc-stat,.bos-metric,.bzh-hero,.bzh-card,.bzh-mini,.bzh-att,.bzh-qa button,.bzm-row,.bzm-card,.bzh-target,.bzh-orders,.bza-row,.bzs-card,.bzs-strip>*,.bzs-tools>button,.bzx-prod,.bz3-hero,.bz3-card,.bz3-mini,.bzo-row,.bzw-hero,.bzw-card,.bzw-brand,.bzw-stats>*';
 const shown=new WeakSet(); // cards already on screen once
 // Web Animations: no class toggles and no forced restyle of the whole page,
 // and the phone's graphics chip runs them (opacity/transform only).
 const EASE='cubic-bezier(.2,.8,.2,1)';
 function enter(view,tabOnly){
  if(!view)return;
  // a tab inside the page: only the new cards ease in; the page itself stays still
  if(!tabOnly&&view.animate){
   view._bzA?.cancel();
   const h=document.documentElement,back=h.classList.contains('bz-goback');
   view._bzA=h.classList.contains('bz-polish')
    ?view.animate([{opacity:.75,transform:`translateX(${back?-14:14}px)`},{opacity:1,transform:'none'}],{duration:220,easing:EASE})
    :view.animate([{opacity:.75},{opacity:1}],{duration:200,easing:'ease-out'});
  }
  const done=new Set();let i=0;
  // read every position in one go (one layout), then start the card animations
  const pass=()=>{
   const vh=window.innerHeight*1.2,list=[];
   view.querySelectorAll(CARD).forEach(el=>{if(done.has(el))return;done.add(el);if(tabOnly&&shown.has(el))return;shown.add(el);list.push(el);});
   if(!list.length)return;
   const keep=list.filter(el=>el.offsetParent&&!el.closest('.bz-stagger-done')&&el.getBoundingClientRect().top<=vh);
   keep.forEach(el=>{if(!el.animate)return;el._bzA?.cancel();el._bzA=el.animate([{opacity:.7,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:340,delay:Math.min(i++,6)*28,easing:EASE,fill:'backwards'});});
  };
  pass();
  // some pages draw their cards a moment after they open (Stock, Store…):
  // catch them as soon as they are added, before they are shown
  view._bzMO?.disconnect();const mo=new MutationObserver(pass);mo.observe(view,{childList:true,subtree:true});view._bzMO=mo;
  clearTimeout(view._bzT);view._bzT=setTimeout(()=>mo.disconnect(),1200);
  if(view.id==='home'&&!tabOnly)window.BURHAN_HOME_COUNT?.(); // back on Home: show what changed
  countUp(view);
 }
 const vo=new MutationObserver(ms=>{const vs=new Set();for(const m of ms){const v=m.target;if(v.classList.contains('view')&&!v.classList.contains('hidden')&&m.oldValue&&/\bhidden\b/.test(m.oldValue))vs.add(v);}vs.forEach(v=>enter(v));});
 function watchViews(){document.querySelectorAll('section.view').forEach(v=>vo.observe(v,{attributes:true,attributeFilter:['class'],attributeOldValue:true}));}

 /* 2. Big money amounts count up to their value. Stops at once if the app changes the number itself. */
 const MONEY_SEL='.b2-performance strong,.b2-performance h2,.ml-hero strong,.p410-hero strong,.v41-pos-balance strong,.v42-charge-balance strong,.lux-module-hero strong,.lux-financial-number,.b2-finance-card strong,.b2-finance-card b,.bzh-card-copy strong';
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

 /* 2b. Home amounts: count up from zero when the app opens, then count
    up or down from the old amount whenever a number changes. */
 (function homeCounter(){
  const AMT=/^(.*?)([−\-+]?)₦([\d,]+)(.*)$/s;
  const last=new Map();          // key -> amount shown last time
  const running=new Map();       // key -> element being animated
  const real=new WeakMap();      // element -> its real text while ₦0 is shown
  let firstDone=false;
  function leaves(root){return [...root.querySelectorAll('*')].filter(e=>!e.children.length&&e.textContent.indexOf('₦')>=0&&e.textContent.split('₦').length===2);}
  function keyOf(el,root,seen){
   let k='';for(let x=el;x&&x!==root;x=x.parentElement)k=(x.className&&typeof x.className==='string'?x.className.split(' ')[0]:x.tagName)+'>'+k;
   const n=(seen.get(k)||0);seen.set(k,n+1);return k+'#'+n;
  }
  // Smooth count (like a bank app): the amount runs from the old value to the
  // new one with a soft ease-out. Fixed-width digits, so nothing jumps around,
  // and every in-between frame is a real, well-formed amount (no empty gaps).
  function run(el,key,from,to,parts){
   const [pre,sign,post]=parts;running.set(key,el);last.set(key,to);const tok=el.__bzrTok=(el.__bzrTok||0)+1;
   const dist=Math.abs(to-from),dur=dist<1?0:Math.min(1100,620+Math.log10(dist+1)*80),t0=performance.now();
   const fmt=v=>{const r=Math.round(v);return pre+(sign==='+'?'+':(r<0?'−':''))+'₦'+Math.abs(r).toLocaleString('en-US')+post;};
   el.classList.add('bz-num-run',to>=from?'bz-num-up':'bz-num-down');
   const end=()=>{el.textContent=parts.final;if(running.get(key)===el)running.delete(key);setTimeout(()=>{if(el.__bzrTok===tok)el.classList.remove('bz-num-run','bz-num-up','bz-num-down');},200);};
   const step=now=>{if(el.__bzrTok!==tok)return;const k=dur?Math.min(1,(now-t0)/dur):1;if(k>=1){end();return;}
    const e=1-Math.pow(1-k,4);el.textContent=fmt(from+(to-from)*e);requestAnimationFrame(step);};
   el.textContent=fmt(from);requestAnimationFrame(step);
  }
  // wait while the lock screen or the opening reveal is in front of Home
  let lastBlock=0;
  const blockedNow=()=>document.body.classList.contains('burhan-lock-active')||!!document.getElementById('burhanAndroidLock')||!!document.getElementById('burhanAndroidLockOut')||!!document.getElementById('burhanAndroidReveal');
  // still "blocked" for a moment after the lock screen has gone, so the count is seen from the start
  const blocked=()=>{if(blockedNow()){lastBlock=performance.now();return true;}return performance.now()-lastBlock<250;};
  let waitT=0,lastMut=performance.now(),firstTry=0;
  function scan(){
   const root=document.getElementById('bzHome');if(!root||!root.offsetParent)return;
   if(!firstTry)firstTry=performance.now();
   if(!firstDone&&(blocked()||(performance.now()-lastMut<350&&performance.now()-firstTry<1500))){ // wait for Home to finish loading too (at most 1.5 s)
    // while the lock screen is up, show ₦0 so the count starts from zero when Home appears
    leaves(root).forEach(el=>{const t=real.get(el)??el.textContent;const m=t.match(AMT);if(!m)return;real.set(el,t);const z=m[1]+'₦0'+m[4];if(el.textContent!==z)el.textContent=z;});
    clearTimeout(waitT);waitT=setTimeout(scan,150);return;}
   const seen=new Map();
   leaves(root).forEach(el=>{
    const key=keyOf(el,root,seen);if(running.get(key)===el)return;
    const t=real.get(el)??el.textContent;real.delete(el);const m=t.match(AMT);if(!m)return;
    const to=(m[2]==='−'||m[2]==='-'?-1:1)*Number(m[3].replace(/,/g,''));
    const had=last.has(key);const from=had?last.get(key):0;
    last.set(key,to);
    if(firstDone&&had&&Math.round(from)===to)return;
    if(!firstDone&&to===0){if(el.textContent!==t)el.textContent=t;return;}
    if(firstDone&&!had)return;  // a new row appearing: just show it
    run(el,key,from,to,Object.assign([m[1],m[2]==='+'?'+':'',m[4]],{final:t}));
   });
   firstDone=true;
  }
  let q=0;const later=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;scan();});};
  function hook(){const root=document.getElementById('bzHome');if(!root){setTimeout(hook,60);return;}
   new MutationObserver(ms=>{const own=[...running.values()];if(ms.every(m=>own.includes(m.target)||own.includes(m.target.parentElement)||real.has(m.target)))return;lastMut=performance.now();later();}).observe(root,{childList:true,subtree:true,characterData:true});
   scan();}
  window.BURHAN_HOME_COUNT=()=>later();
  hook();
 })();

 /* 3. Bottom bar: small bounce on the selected icon */
 document.addEventListener('click',e=>{const b=e.target.closest('#burhanLuxuryNav button');if(!b)return;b.classList.remove('bz-pop');void b.offsetWidth;b.classList.add('bz-pop');setTimeout(()=>b.classList.remove('bz-pop'),500);},true);

 /* 4. Edge light: only cards on screen spin it (saves the phone's graphics; no flicker) */
 const LIT='#bzHome .bzh-hero,.bzh-card,.bzh-mini,.bzs-card,.bzx-prod,.bzm-list,.bzm-card,.bz3-card';
 const seenLit=new Set();let litT=0;
 const io=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{es.forEach(en=>en.target.classList.toggle('bz-lit',en.isIntersecting));},{rootMargin:'40px 0px'}):null;
 function watchLit(){if(!io)return;seenLit.forEach(el=>{if(!el.isConnected){io.unobserve(el);seenLit.delete(el);}});document.querySelectorAll(LIT).forEach(el=>{if(seenLit.has(el))return;seenLit.add(el);io.observe(el);});}
 window.BURHAN_MOTION_LIT=watchLit;

 function start(){watchViews();watchLit();const v=[...document.querySelectorAll('section.view')].find(x=>!x.classList.contains('hidden'));if(v)setTimeout(()=>enter(v),150);
  // pages added later (Store, Products online…) are watched too
  let wt=0;new MutationObserver(()=>{clearTimeout(wt);wt=setTimeout(watchViews,120);if(!litT)litT=setTimeout(()=>{litT=0;watchLit();},150);}).observe(document.body,{childList:true,subtree:true});
  // switching a tab inside a page: its cards ease in too
  document.addEventListener('click',e=>{const t=e.target.closest?.('[role="tab"],[class*="-tabs"]>button,.bzh-period>button,[data-w="pf"]');if(!t)return;
   setTimeout(()=>{const v=[...document.querySelectorAll('section.view')].find(x=>!x.classList.contains('hidden')&&x.offsetParent!==null);if(v)enter(v,true);},90);},true);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
