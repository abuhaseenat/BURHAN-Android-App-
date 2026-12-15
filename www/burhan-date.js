/* BURHAN: one calendar for every date box.
 * Every <input type="date"> stays in the page with its id, value and events, so
 * all saving and checking code keeps working. It is only hidden, and a button that
 * reads "Tue, 15 Dec 2026" takes its place. Tapping the button opens a calendar
 * sheet. Choosing a day writes the normal yyyy-mm-dd value into the real box and
 * fires its "input" and "change" events, exactly as the phone's own picker does.
 */
(function(){
 'use strict';
 if(window.BURHAN_DATE)return;
 const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const MS=MON.map(m=>m.slice(0,3));
 const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const parse=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));if(!m)return null;const d=new Date(+m[1],+m[2]-1,+m[3]);return isNaN(d)?null:d;};
 const nice=s=>{const d=parse(s);return d?`${DAYS[d.getDay()]}, ${d.getDate()} ${MS[d.getMonth()]} ${d.getFullYear()}`:'';};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const proto=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
 const CAL='<svg class="bzd-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="7" y="13" width="3" height="3" rx=".8" fill="currentColor"/></svg>';

 function label(inp){
  const b=inp.__bzdBtn;if(!b)return;const v=proto.get.call(inp);
  const today=ymd(new Date()),yest=ymd(new Date(Date.now()-864e5));
  const narrow=b.clientWidth&&b.clientWidth<210,d=parse(v);
  const t=v?(narrow?(v===today?'Today':v===yest?'Yesterday':d?`${d.getDate()} ${MS[d.getMonth()]} ${d.getFullYear()}`:v):(v===today?'Today · ':v===yest?'Yesterday · ':'')+nice(v)):(inp.getAttribute('placeholder')||(narrow?'Any':'Any date'));
  b.querySelector('.bzd-tx').textContent=t;b.classList.toggle('empty',!v);b.disabled=inp.disabled;
 }
 function prep(inp){
  if(!inp||inp.__bzd||inp.type!=='date'||inp.dataset.native)return;inp.__bzd=true;
  const b=document.createElement('button');b.type='button';b.className='bzd-btn';b.innerHTML=`${CAL}<span class="bzd-tx"></span><svg class="bzd-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  b.setAttribute('aria-label','Choose date');
  inp.__bzdBtn=b;inp.classList.add('bzd-hidden');inp.insertAdjacentElement('afterend',b);
  // keep the button text right when code writes a new value
  try{Object.defineProperty(inp,'value',{configurable:true,get(){return proto.get.call(this);},set(v){proto.set.call(this,v);label(this);}});}catch(e){}
  inp.addEventListener('input',()=>label(inp));inp.addEventListener('change',()=>label(inp));
  b.addEventListener('click',()=>open(inp));
  if(window.ResizeObserver){let w=0;new ResizeObserver(()=>{const nw=b.clientWidth;if(Math.abs(nw-w)>8){w=nw;label(inp);}}).observe(b);}
  label(inp);
 }
 function scan(root){if(!root||root.nodeType!==1)return;if(root.matches('input[type=date]'))prep(root);root.querySelectorAll('input[type=date]').forEach(prep);}

 // ---- calendar sheet ----
 let cur=null,view=null,mode='days';
 function bounds(inp){return {min:parse(inp.min),max:parse(inp.max)};}
 function allowed(d,inp){const {min,max}=bounds(inp);return !(min&&d<min)&&!(max&&d>max);}
 function open(inp){
  if(inp.disabled||inp.readOnly)return;
  cur=inp;const v=parse(proto.get.call(inp));view=v?new Date(v.getFullYear(),v.getMonth(),1):new Date(new Date().getFullYear(),new Date().getMonth(),1);mode='days';
  let el=document.getElementById('bzDate');if(el)el.remove();
  el=document.createElement('div');el.id='bzDate';el.innerHTML='<div class="bzd-sheet" role="dialog" aria-modal="true" aria-label="Choose a date"></div>';
  el.addEventListener('click',onClick);document.body.appendChild(el);draw();drag(el);
 }
 function close(){const el=document.getElementById('bzDate');if(!el)return;cur=null;el.classList.add('closing');setTimeout(()=>el.remove(),200);}
 function title(inp){const lab=inp.closest('label');let t=lab?[...lab.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim():'';
  if(!t&&inp.id)t=document.querySelector(`label[for="${inp.id}"]`)?.textContent?.trim()||'';return t||'Choose a date';}
 function draw(){
  const el=document.getElementById('bzDate');if(!el||!cur)return;const sh=el.querySelector('.bzd-sheet');
  const sel=parse(proto.get.call(cur)),today=new Date();today.setHours(0,0,0,0);
  const y=view.getFullYear(),m=view.getMonth();
  let body='';
  if(mode==='days'){
   const first=new Date(y,m,1).getDay(),dim=new Date(y,m+1,0).getDate();
   let cells='';for(let i=0;i<first;i++)cells+='<span></span>';
   for(let d=1;d<=dim;d++){const dt=new Date(y,m,d),ok=allowed(dt,cur);const on=sel&&+dt===+sel,td=+dt===+today;
    cells+=`<button type="button" data-d="${ymd(dt)}" class="${on?'on':''} ${td?'today':''}" ${ok?'':'disabled'}>${d}</button>`;}
   body=`<div class="bzd-wd">${DAYS.map(d=>`<span>${d[0]}</span>`).join('')}</div><div class="bzd-grid">${cells}</div>`;
  }else{
   const ys=[];for(let k=today.getFullYear()+1;k>=today.getFullYear()-9;k--)ys.push(k);
   body=`<div class="bzd-months">${MS.map((n,i)=>`<button type="button" data-m="${i}" class="${i===m?'on':''}">${n}</button>`).join('')}</div><div class="bzd-years">${ys.map(k=>`<button type="button" data-y="${k}" class="${k===y?'on':''}">${k}</button>`).join('')}</div>`;
  }
  const t0=ymd(today),y0=ymd(new Date(Date.now()-864e5));
  const quick=[[t0,'Today'],[y0,'Yesterday']].filter(([d])=>allowed(parse(d),cur));
  sh.innerHTML=`<div class="bzd-grab"></div><div class="bzd-head"><div><small>${esc(title(cur))}</small><b>${sel?esc(nice(ymd(sel))):'No date chosen'}</b></div><button type="button" class="bzd-x" data-a="close" aria-label="Close">✕</button></div>
   <div class="bzd-nav"><button type="button" data-a="prev" aria-label="Previous month">‹</button><button type="button" class="bzd-my" data-a="mode">${MON[m]} ${y}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><button type="button" data-a="next" aria-label="Next month">›</button></div>
   ${body}
   <div class="bzd-quick">${quick.map(([d,l])=>`<button type="button" data-d="${d}">${l}</button>`).join('')}${cur.required?'':`<button type="button" data-a="clear" class="ghost">Clear</button>`}</div>`;
 }
 function choose(v){
  const inp=cur;if(!inp)return;proto.set.call(inp,v);label(inp);
  inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));
  try{navigator.vibrate?.(8);}catch(e){}
  draw();setTimeout(close,140);
 }
 function onClick(e){
  if(e.target.id==='bzDate')return close();
  const d=e.target.closest('[data-d]');if(d&&!d.disabled)return choose(d.dataset.d);
  const mm=e.target.closest('[data-m]');if(mm){view=new Date(view.getFullYear(),+mm.dataset.m,1);mode='days';return draw();}
  const yy=e.target.closest('[data-y]');if(yy){view=new Date(+yy.dataset.y,view.getMonth(),1);return draw();}
  const a=e.target.closest('[data-a]')?.dataset.a;if(!a)return;
  if(a==='close')return close();
  if(a==='prev'||a==='next'){view=new Date(view.getFullYear(),view.getMonth()+(a==='next'?1:-1),1);const g=document.querySelector('#bzDate .bzd-grid');draw();const g2=document.querySelector('#bzDate .bzd-grid');if(g2&&g){g2.classList.add(a==='next'?'in-r':'in-l');}return;}
  if(a==='mode'){mode=mode==='days'?'my':'days';return draw();}
  if(a==='clear')return choose('');
 }
 function drag(el){
  let y0=null,x0=0,dy=0,dir='';
  el.addEventListener('touchstart',e=>{y0=e.touches[0].clientY;x0=e.touches[0].clientX;dy=0;dir='';},{passive:true});
  el.addEventListener('touchmove',e=>{if(y0===null)return;const t=e.touches[0],mx=t.clientX-x0,my=t.clientY-y0;
   if(!dir){if(Math.abs(mx)>10||Math.abs(my)>10)dir=Math.abs(mx)>Math.abs(my)?'x':'y';else return;}
   if(dir==='y'){dy=Math.max(0,my);const sh=el.querySelector('.bzd-sheet');sh.style.transition='none';sh.style.transform=`translateY(${dy}px)`;}},{passive:true});
  el.addEventListener('touchend',e=>{if(y0===null)return;const t=e.changedTouches[0],mx=t.clientX-x0;y0=null;const sh=el.querySelector('.bzd-sheet');
   if(dir==='y'){if(dy>100)return close();sh.style.transition='transform .2s ease';sh.style.transform='';}
   // swipe left/right on the days to change month
   else if(dir==='x'&&Math.abs(mx)>50&&mode==='days'){view=new Date(view.getFullYear(),view.getMonth()+(mx<0?1:-1),1);draw();document.querySelector('#bzDate .bzd-grid')?.classList.add(mx<0?'in-r':'in-l');}
  },{passive:true});
 }
 // a required date box left empty: open the calendar instead of failing silently
 document.addEventListener('invalid',e=>{const t=e.target;if(t.type==='date'&&t.__bzdBtn){e.preventDefault();open(t);}},true);
 function start(){
  scan(document.body);
  new MutationObserver(rs=>{for(const r of rs)r.addedNodes.forEach(n=>scan(n));}).observe(document.body,{childList:true,subtree:true});
 }
 window.BURHAN_DATE={open,close,nice,_test:{scan}};
 window.BURHAN_DATE_BACK=()=>{if(document.getElementById('bzDate')){close();return true;}return false;};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
