/* BURHAN Stage 3: Reports page tidy-up.
 * Every figure still comes from the app's own report code. This file only:
 *  - adds a summary card at the top (copied from the app's own result cards)
 *  - colours numbers by meaning (zero plain, income/profit green, costs/losses red,
 *    balances such as stock value and money owed to you plain)
 *  - hides the "Performance breakdown" table, which repeats "Business activity",
 *    and keeps its explanation note as small print.
 */
(function(){
 'use strict';
 if(window.BURHAN_REPORTS_V3)return;
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=t=>Number(String(t||'').replace(/[^0-9.]/g,''))||0;
 const neg=t=>/[−-]\s*₦|₦\s*[−-]/.test(String(t||''));
 const labelOf=card=>(card.querySelector('.label')?.textContent||card.querySelector('small,span')?.textContent||'').trim();
 function tone(label,text){
  const l=label.toLowerCase();if(!num(text))return 'zero';
  if(/net|result|profit|performance/.test(l))return neg(text)?'loss':'gain';
  if(/cost|expense|expenditure|restock|spent/.test(l))return 'loss';
  if(/income|collected|received/.test(l))return 'gain';
  return neg(text)?'loss':'plain';
 }
 function find(grid,re){return [...grid.querySelectorAll('.stat')].find(c=>re.test(labelOf(c)));}
 function val(grid,re){return find(grid,re)?.querySelector('strong')?.textContent?.trim()||'₦0';}
 let busy=false;
 function run(){
  if(busy)return;busy=true;
  try{
   const sec=$('summary');if(!sec)return;
   sec.querySelectorAll('.stat').forEach(c=>{const s=c.querySelector('strong');if(!s)return;const t=tone(labelOf(c),s.textContent);if(s.dataset.tone!==t)s.dataset.tone=t;});
   const grid=$('phase6ReportCards'),ctrl=sec.querySelector('.phase6-report-controls');
   if(grid&&ctrl){
    let hero=$('bz3ReportHero');
    if(!hero){hero=document.createElement('section');hero.id='bz3ReportHero';hero.className='bz3-hero bz3-rhero';ctrl.insertAdjacentElement('afterend',hero);}
    const big=val(grid,/^business net result/i),rng=$('reportRangeLabel')?.textContent?.trim()||'';
    const cell=(t,re)=>{const v=val(grid,re);const tn=tone('net',v);return `<span><small>${t}</small><b class="${tn}">${esc(v)}</b></span>`;};
    const html=`<div class="bz3-hero-top"><span class="bz3-kicker">BUSINESS NET RESULT</span></div><strong class="bz3-big ${tone('net',big)}">${esc(big)}</strong><small class="bz3-sub">${esc(rng)}</small><div class="bz3-split">${cell('Sales',/^sales net result/i)}${cell('POS',/^pos net result/i)}${cell('Charging',/^charging net result/i)}</div>`;
    if(hero.innerHTML!==html)hero.innerHTML=html;
   }
   [...sec.querySelectorAll('.record-section')].forEach(s=>{const h=s.querySelector('h3');if(h&&/performance breakdown/i.test(h.textContent)&&!s.classList.contains('bz3-notes'))s.classList.add('bz3-notes');});
  }finally{busy=false;}
 }
 function start(){
  const sec=$('summary');if(!sec)return;
  new MutationObserver(()=>{if(!busy)run();}).observe(sec,{childList:true,subtree:true,characterData:true});
  run();
 }
 window.BURHAN_REPORTS_V3={run};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
