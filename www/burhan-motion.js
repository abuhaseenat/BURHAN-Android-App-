/* BURHAN motion layer: light, phone-friendly animation. Changes no data or functions. */
(function(){
 'use strict';
 const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduce){document.documentElement.classList.add('bz-reduce-motion');return;}
 document.documentElement.classList.add('bz-motion');

 /* 1. Page enter: the page slides in gently with its cards already in place.
    (Cards no longer fade in one by one and amounts no longer count up on every
    visit: the owner saw that as flicker.) Web Animations, opacity/transform only. */
 const EASE='cubic-bezier(.2,.8,.2,1)';
 function enter(view){
  if(!view)return;
  clockSync(view);requestAnimationFrame(()=>clockSync(view));
  if(view.animate){
   view._bzA?.cancel();
   const h=document.documentElement,back=h.classList.contains('bz-goback');
   view._bzA=h.classList.contains('bz-polish')
    ?view.animate([{opacity:.8,transform:`translateX(${back?-12:12}px)`},{opacity:1,transform:'none'}],{duration:220,easing:EASE})
    :view.animate([{opacity:.8},{opacity:1}],{duration:200,easing:'ease-out'});
  }
  if(view.id==='home')window.BURHAN_HOME_COUNT?.(); // back on Home: only amounts that changed move
 }
 const vo=new MutationObserver(ms=>{const vs=new Set();for(const m of ms){const v=m.target;if(v.classList.contains('view')&&!v.classList.contains('hidden')&&m.oldValue&&/\bhidden\b/.test(m.oldValue))vs.add(v);}vs.forEach(v=>enter(v));});
 /* Looping glows (edge light, breathing bars) restart when a hidden page is shown again.
    Put each one back where the clock says it should be, so it carries on instead of jumping. */
 const LOOP=1386000; // divisible by the 5.5 s, 7 s and 9 s loops
 function clockSync(view){if(!view||typeof document.getAnimations!=='function')return;const t=Date.now()%LOOP;
  document.getAnimations().forEach(a=>{try{const el=a.effect?.target;if(!el||!view.contains(el))return;const tm=a.effect.getTiming();if(tm.iterations!==Infinity||!a.animationName)return;a.currentTime=t;}catch(e){}});}
 window.BURHAN_CLOCK_SYNC=clockSync;
 function litSync(el){try{const t=Date.now()%LOOP;el.getAnimations({subtree:true}).forEach(a=>{if(a.effect?.getTiming().iterations===Infinity&&a.animationName)a.currentTime=t;});}catch(e){}}
 function watchViews(){document.querySelectorAll('section.view').forEach(v=>vo.observe(v,{attributes:true,attributeFilter:['class'],attributeOldValue:true}));}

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


 /* 4. Edge light: only cards on or near the screen spin it (saves the phone's graphics). The light is
    added well before a card scrolls in, so the phone never draws it in view (that blinked). */
 const LIT='#bzHome .bzh-hero,.bzh-card,.bzh-mini,.bzs-card,.bzx-prod,.bzm-list,.bzm-card,.bz3-card';
 const seenLit=new Set();let litT=0;
 const io=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{es.forEach(en=>{const r=en.boundingClientRect;/* a page that is only hidden (size 0) keeps its light: turning it off and on made the edges blink on return */if(!en.isIntersecting&&!r.width&&!r.height)return;en.target.classList.toggle('bz-lit',en.isIntersecting);if(en.isIntersecting)litSync(en.target);});},{rootMargin:'320px 0px'}):null;
 /* APK 410: the edge light no longer moves, so nothing needs switching on and off while scrolling */
 function watchLit(){return;seenLit.forEach(el=>{if(!el.isConnected){io.unobserve(el);seenLit.delete(el);}});document.querySelectorAll(LIT).forEach(el=>{if(seenLit.has(el))return;seenLit.add(el);io.observe(el);});}
 window.BURHAN_MOTION_LIT=watchLit;
 /* APK 410: light touches the owner chose (like the first app): the big card shines (CSS .bzh-shine)
    and a card glows softly when tapped. (The rise when the app opens was removed in 413: owner wanted Home smoother.)
    All transform/opacity on the phone's graphics chip: no layer is added or removed while scrolling. */
 const TAP='.bzh-hero,.bzh-card,.bzh-mini,.bzs-card,.bzm-card,.bz3-card';
 /* now and then one card on screen shines once (not the big Home card: it has its own light) */
 let lastScroll=0;addEventListener('scroll',()=>{lastScroll=performance.now();},{passive:true,capture:true});
 function sweep(){
  setTimeout(sweep,2500+Math.random()*3500);
  if(document.hidden||performance.now()-lastScroll<500)return;
  const v=[...document.querySelectorAll('section.view')].find(x=>!x.classList.contains('hidden'));if(!v)return;
  const list=[...v.querySelectorAll('.bzh-card,.bzh-mini,.bzs-card,.bzm-card,.bz3-card')].filter(el=>{if(el.querySelector('.bz-sweep'))return false;const r=el.getBoundingClientRect();return r.width>40&&r.top>40&&r.bottom<innerHeight-60;});
  if(!list.length)return;
  const el=list[Math.floor(Math.random()*list.length)],s=document.createElement('span');s.className='bz-sweep';s.setAttribute('aria-hidden','true');el.appendChild(s);setTimeout(()=>s.remove(),1600);
 }
 setTimeout(sweep,4000);
 /* APK 412/413: a small comet of light goes round the edge of each card, for ever (owner's choice).
    413: it moves by transform (Web Animations), which the phone's graphics chip runs by itself, so it
    keeps going while you swipe (the first version used offset-path, which the main thread had to drive).
    Its place follows the clock, so a redrawn card carries on where it was; it rests while off screen. */
 const COMET='.bzh-hero,.bzh-card,.bzh-mini,.bzs-card,.bz3-card',HEAD=46;
 const cometOK=!!document.body.animate;
 function lap(w,h,r){
  r=Math.max(2,Math.min(r,w/2,h/2));
  const pts=[];const arc=(cx,cy,a0)=>{for(let k=1;k<=4;k++){const a=(a0+k*22.5)*Math.PI/180;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a),a0+90+k*22.5]);}};
  pts.push([r,0,0]);pts.push([w-r,0,0]);arc(w-r,r,-90);pts.push([w,h-r,90]);arc(w-r,h-r,0);pts.push([r,h,180]);arc(r,h-r,90);pts.push([0,r,270]);arc(r,r,180);
  let d=[0];for(let k=1;k<pts.length;k++)d.push(d[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]));
  const tot=d[d.length-1];
  return {kf:pts.map((q,k)=>({offset:d[k]/tot,transform:`translate(${(q[0]-HEAD).toFixed(1)}px,${(q[1]-1.5).toFixed(1)}px) rotate(${q[2].toFixed(1)}deg)`})),tot};
 }
 function run(c){
  const i=c._bzComet;if(!i)return;const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
  if(i._wh===w+'x'+h&&i._a)return;i._wh=w+'x'+h;
  const {kf}=lap(w,h,parseFloat(getComputedStyle(c).borderTopLeftRadius)||16);
  i._a?.cancel();i._a=i.animate(kf,{duration:i._t,iterations:Infinity,easing:'linear'});
  i._a.currentTime=(Date.now()+i._off)%i._t;
 }
 const cio=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>es.forEach(en=>{const i=en.target._bzComet;if(!i)return;
  if(en.isIntersecting){run(en.target);if(i._a){i._a.currentTime=(Date.now()+i._off)%i._t;i._a.play();}}else if(i._a&&(en.boundingClientRect.width||en.boundingClientRect.height))i._a.pause();}),{rootMargin:'160px 0px'}):null;
 const cro=typeof ResizeObserver==='function'?new ResizeObserver(es=>es.forEach(en=>run(en.target))):null;
 function comets(){
  if(!cometOK)return;
  document.querySelectorAll(COMET).forEach((c,n)=>{
   if(c._bzComet&&c._bzComet.isConnected)return;
   if(getComputedStyle(c).position==='static')return;
   const hero=c.classList.contains('bzh-hero'),key=(c.dataset.card||c.dataset.bzh||c.className||'').length+n;
   const w=document.createElement('bz-comet');w.setAttribute('aria-hidden','true');const i=document.createElement('i');w.appendChild(i);c.appendChild(w);
   i._t=(hero?9000:6000+(key*370)%3000);i._off=(key*1900)%i._t;c._bzComet=i;
   run(c);cio?.observe(c);cro?.observe(c);
  });
 }
 window.BURHAN_COMETS=comets;
 document.addEventListener('pointerdown',e=>{
  const el=e.target.closest&&e.target.closest(TAP);if(!el||!el.animate)return;
  el.animate([{transform:'none'},{transform:'scale(.975)',offset:.3},{transform:'none'}],{duration:420,easing:'ease-out'});
  try{el.animate([{filter:'none'},{filter:'brightness(1.6)',offset:.3},{filter:'none'}],{duration:950,easing:'ease-out',pseudoElement:'::before'});}catch(x){}
  const r=el.getBoundingClientRect(),w=document.createElement('span');w.className='bz-tapfx';w.setAttribute('aria-hidden','true');
  const d=document.createElement('i');d.style.left=(e.clientX-r.left)+'px';d.style.top=(e.clientY-r.top)+'px';w.appendChild(d);el.appendChild(w);
  const s=Math.max(r.width,r.height)/12;
  d.animate([{transform:'scale(1)',opacity:1},{transform:`scale(${s.toFixed(1)})`,opacity:0}],{duration:900,easing:'ease-out',fill:'forwards'}).onfinish=()=>w.remove();
  setTimeout(()=>w.remove(),1300);
 },{passive:true});

 function start(){watchViews();watchLit();comets();const v=[...document.querySelectorAll('section.view')].find(x=>!x.classList.contains('hidden'));if(v)setTimeout(()=>enter(v),150);
  // pages added later (Store, Products online…) are watched too
  let wt=0;new MutationObserver(()=>{clearTimeout(wt);wt=setTimeout(watchViews,120);if(!litT)litT=setTimeout(()=>{litT=0;watchLit();comets();},150);}).observe(document.body,{childList:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
