/* BURHAN: Money Lent forms, modernised.
 * The Money Lent windows (new loan, repayment, keep money, collect, borrower,
 * sources, person details) are still built and saved by the app's own ML code.
 * This layer only rearranges and dresses them when they open: a bottom sheet you
 * can pull down, the amount first and large, quick amount chips, the source rows
 * as tidy cards, a coloured check line, and call/WhatsApp buttons on a person.
 * Every id, field and save rule stays the same.
 */
(function(){
 'use strict';
 if(window.BURHAN_LENDFORMS)return;
 const $=id=>document.getElementById(id);
 const n=v=>{const x=Number(String(v??'').replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const cash=v=>'₦'+Math.round(n(v)).toLocaleString('en-NG');
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const fire=el=>{el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));};
 const setVal=(el,v)=>{el.value=window.BURHAN_NUMBERS?window.BURHAN_NUMBERS.fmt(String(v)):String(v);fire(el);};

 const KINDS=[
  ['mlLoanAmount','loan','lending','Money going out to a person. Your cash sources go down; it is not income.'],
  ['mlHeldAmount','held','backup','Money someone left with you to keep. It still belongs to them.'],
  ['mlRepayAmount','repay','check','Money coming back. It returns to the sources that paid for the loan.'],
  ['mlCollectAmount','collect','back','The owner is taking back money they left with you.'],
  ['mlName','person','user','Save someone you lend to or keep money for.'],
  ['mlSourceOpening','source','storage','How much this cash source had before you started using Money Lent.'],
  ['mlCustomName','newsource','plus','Add another place you keep money, like a bank account.']
 ];
 function kindOf(card){for(const k of KINDS)if(card.querySelector('#'+k[0]))return k;return [null,'detail','user',''];}

 function dress(back){
  if(back.__bzlf)return;back.__bzlf=true;
  const card=back.querySelector('.ml-modal');if(!card)return;
  const [amtId,kind,icon,sub]=kindOf(card);
  back.classList.add('bzlf');card.classList.add('bzlf-card','bzlf-'+kind);
  card.insertAdjacentHTML('afterbegin','<div class="bzlf-grab"></div>');
  const head=card.querySelector('.ml-modal-head');
  if(head){head.insertAdjacentHTML('afterbegin',`<span class="bzlf-hic">${ic(icon)}</span>`);const h=head.querySelector('h3');if(h&&sub)h.insertAdjacentHTML('beforeend',`<small>${sub}</small>`);
   const x=head.querySelector('button');if(x){x.innerHTML=ic('close');x.classList.add('bzlf-x');}}
  const form=card.querySelector('form');
  if(form&&amtId&&!['person','newsource'].includes(kind)){
   const amt=$(amtId),lab=amt?.closest('label');
   if(lab){lab.classList.add('bzlf-amt');form.prepend(lab);amt.setAttribute('autocomplete','off');
    const chips=chipsFor(kind);if(chips)lab.insertAdjacentHTML('afterend',chips);}
  }
  // help text: one quiet line
  card.querySelectorAll('.ml-help').forEach(p=>p.classList.add('bzlf-help'));
  if(kind==='held')card.querySelectorAll('.bzlf-help').forEach(p=>p.hidden=true);
  // "Set opening balance" becomes a small link next to the sources title
  const setBtn=[...card.querySelectorAll('button')].find(b=>/opening balance for selected/i.test(b.textContent));
  const subT=card.querySelector('.ml-form-subtitle');
  if(setBtn&&subT){setBtn.textContent='Set opening balance';setBtn.className='bzlf-link';subT.classList.add('bzlf-subrow');subT.appendChild(setBtn);}
  card.querySelectorAll('.ml-outline.ml-wide').forEach(b=>{if(/another source/i.test(b.textContent)){b.classList.add('bzlf-addrow');b.innerHTML=`${ic('plus')}Add another source`;}});
  // primary button stays in reach
  const save=card.querySelector('form .ml-primary.ml-wide');if(save)save.classList.add('bzlf-save');
  // the check line changes colour with its message
  const prev=card.querySelector('.ml-preview');if(prev){const tone=()=>{const t=prev.textContent.toLowerCase();prev.classList.toggle('ok',/matches|allocation matches/.test(t)&&!/only|exceeds/.test(t));prev.classList.toggle('bad',/exceeds|has only|does not/.test(t));};tone();new MutationObserver(tone).observe(prev,{childList:true,subtree:true,characterData:true});}
  if(kind==='loan')autoFill('mlLoanAmount','#mlFundingRows');
  if(kind==='held')autoFill('mlHeldAmount','#mlHeldRows');
  if(kind==='detail'){person(card);actions(card);}
  if(kind==='loan'||kind==='held')newPerson(card);
  if(kind==='repay'){const pv=$('mlRepayPreview');if(pv)new MutationObserver(repayChips).observe(pv,{childList:true,subtree:true,characterData:true});$('mlRepayLoan')?.addEventListener('change',()=>setTimeout(repayChips,0));setTimeout(repayChips,0);setTimeout(repayChips,300);}
  drag(back,card);
 }
 // add a new person without leaving the loan or money-kept form
 function newPerson(card){
  const sel=card.querySelector('#mlLoanBorrower,#mlHeldBorrower'),lab=sel?.closest('label');if(!lab)return;
  lab.insertAdjacentHTML('afterend',`<button type="button" class="ml-outline ml-wide bzlf-np">${ic('plus')}New person</button><div class="bzlf-npbox" hidden><label>Full name<input class="bzlf-npname" maxlength="80" autocomplete="off"></label><label>Phone number (optional)<input class="bzlf-npphone" inputmode="tel" maxlength="30"></label><button type="button" class="ml-outline ml-wide bzlf-npadd">Add this person</button></div>`);
  const open=card.querySelector('.bzlf-np'),box=card.querySelector('.bzlf-npbox'),name=box.querySelector('.bzlf-npname'),phone=box.querySelector('.bzlf-npphone');
  const add=()=>{
   const nm=name.value.trim(),ph=phone.value.trim();if(!nm){window.toast?.('Enter the name.');return;}
   const D=typeof db!=='undefined'?db:window.db,list=D.moneyLent.borrowers;
   let b=list.find(x=>String(x.name).toLowerCase()===nm.toLowerCase()&&(x.phone||'')===ph);
   if(!b){b={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),name:nm,phone:ph,note:'',createdAt:new Date().toISOString(),creditLots:[]};list.push(b);if(window.save?.()===false){list.pop();return;}}
   if(![...sel.options].some(o=>o.value===b.id))sel.add(new Option(b.name,b.id));
   sel.value=b.id;fire(sel);box.hidden=true;open.hidden=false;name.value=phone.value='';window.toast?.(b.name+' is selected.');
  };
  open.addEventListener('click',()=>{box.hidden=false;open.hidden=true;name.focus();});
  box.querySelector('.bzlf-npadd').addEventListener('click',add);
  box.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add();}});
 }
 // a person's page: only offer what can be done for them
 function actions(card){
  const row=card.querySelector('.ml-detail-actions'),rb=row?.querySelector('.ml-secondary');if(!rb)return;
  const bid=(/openRepaymentFor\('([^']+)'\)/.exec(rb.getAttribute('onclick')||'')||[])[1];if(!bid)return;
  const D=typeof db!=='undefined'?db:window.db;
  const owes=(D?.moneyLent?.loans||[]).some(l=>l.borrowerId===bid&&window.ML._test.loanOutstanding(l)>0);
  if(!owes)rb.remove();
  const backs=[...card.querySelectorAll('button[onclick^="ML.collectCredit"]')];
  backs.forEach(b=>b.textContent='Give back');
  if(backs.length===1){const g=document.createElement('button');g.type='button';g.className='ml-secondary';g.textContent='Give money back';g.addEventListener('click',()=>backs[0].click());row.appendChild(g);}
 }
 function chipsFor(kind){
  if(kind==='loan'||kind==='held')return `<div class="bzlf-chips">${[5000,10000,20000,50000].map(v=>`<button type="button" data-lf-add="${v}">+${v>=1000?v/1000+'k':v}</button>`).join('')}<button type="button" data-lf-clear>Clear</button></div>`;
  if(kind==='repay')return `<div class="bzlf-chips" id="bzlfRepayChips"></div>`;
  if(kind==='collect')return `<div class="bzlf-chips"><button type="button" data-lf-max>Everything held</button></div>`;
  return '';
 }
 // With one source row, the row follows the amount until you type in it yourself.
 function autoFill(amtId,rowsSel){
  const amt=$(amtId),rows=document.querySelector(rowsSel);if(!amt||!rows)return;
  const sync=()=>{const r=rows.querySelectorAll('.ml-funding-row');if(r.length!==1)return;const f=r[0].querySelector('.ml-famount');if(!f||f.__mine)return;setVal(f,n(amt.value)||'');};
  amt.addEventListener('input',sync);
  rows.addEventListener('input',e=>{if(e.target.classList.contains('ml-famount')&&e.isTrusted)e.target.__mine=true;});
 }
 function repayChips(){
  const box=$('bzlfRepayChips'),sel=$('mlRepayLoan');if(!box||!sel)return;
  const due=n((sel.selectedOptions[0]?.textContent||'').split('outstanding').pop().replace(/[^0-9.]/g,''));
  box.innerHTML=due?`<button type="button" data-lf-set="${due}">Full ${cash(due)}</button>${due>=2?`<button type="button" data-lf-set="${Math.round(due/2)}">Half ${cash(Math.round(due/2))}</button>`:''}`:`<span class="bzlf-hint">Choose who is paying below, then tap Full or Half.</span>`;
 }
 function person(card){
  // a person's page: call and WhatsApp buttons when a phone is saved
  const name=card.querySelector('.ml-modal-head h3')?.textContent?.trim()||'';
  const D=(()=>{try{return typeof db!=='undefined'?db:window.db;}catch(e){return window.db;}})();const b=(D?.moneyLent?.borrowers||[]).find(x=>x.name===name);
  const head=card.querySelector('.ml-modal-head');if(!head)return;
  const hic=head.querySelector('.bzlf-hic');if(hic){hic.classList.add('av');hic.textContent=(name[0]||'?').toUpperCase();}
  if(b?.phone){
   head.insertAdjacentHTML('afterend',`<div class="bzlf-contact"><a href="tel:${encodeURIComponent(b.phone)}">${ic('user')}Call ${b.phone}</a></div>`);
  }
 }
 function drag(back,card){
  let y0=null,x0=0,dy=0,dir='';
  card.addEventListener('touchstart',e=>{if(card.scrollTop>2||e.target.closest('input,select,textarea'))return;y0=e.touches[0].clientY;x0=e.touches[0].clientX;dy=0;dir='';},{passive:true});
  card.addEventListener('touchmove',e=>{if(y0===null)return;const t=e.touches[0],mx=t.clientX-x0,my=t.clientY-y0;
   if(!dir){if(Math.abs(mx)>8||Math.abs(my)>8)dir=Math.abs(my)>Math.abs(mx)&&my>0?'y':'x';else return;}
   if(dir!=='y'){y0=null;return;}dy=Math.max(0,my);card.style.transition='none';card.style.transform=`translateY(${dy}px)`;},{passive:true});
  card.addEventListener('touchend',()=>{if(y0===null)return;y0=null;if(dy>110){window.ML?.closeModal?.();return;}card.style.transition='transform .2s ease';card.style.transform='';},{passive:true});
 }
 document.addEventListener('click',e=>{
  const back=e.target.closest('#mlModal');if(!back)return;
  const a=e.target.closest('[data-lf-add],[data-lf-clear],[data-lf-set],[data-lf-max]');if(!a)return;
  const amt=back.querySelector('#mlLoanAmount,#mlHeldAmount,#mlRepayAmount,#mlCollectAmount');if(!amt)return;
  if(a.dataset.lfAdd)setVal(amt,n(amt.value)+n(a.dataset.lfAdd));
  else if(a.hasAttribute('data-lf-clear'))setVal(amt,'');
  else if(a.dataset.lfSet)setVal(amt,a.dataset.lfSet);
  else if(a.hasAttribute('data-lf-max')){const m=/max\s*₦?([\d,]+)/i.exec(amt.closest('label')?.textContent||'');if(m)setVal(amt,n(m[1]));}
  try{navigator.vibrate?.(6);}catch(err){}
 });
 document.addEventListener('change',e=>{if(e.target.id==='mlRepayLoan')repayChips();});
 // Back goes one window at a time: a repayment opened from a person's page
 // returns to that page instead of closing everything.
 const ORIG={};let stack=[],cur=null,closedAt=0,closedCur=null;
 function wrapML(){
  const ML=window.ML;if(!ML||ML.__bzlfStack)return;ML.__bzlfStack=true;
  const oc=ML.closeModal;
  if(typeof oc==='function')ML.closeModal=function(){if($('mlModal')){closedAt=Date.now();closedCur=cur;}return oc.apply(this,arguments);};
  ['borrowerDetail','openLoan','openRepayment','openRepaymentFor','openFundsHeld','collectCredit','openBorrower','editSource'].forEach(k=>{
   const f=ML[k];if(typeof f!=='function')return;ORIG[k]=f;
   ML[k]=function(...a){
    const open=!!$('mlModal');
    if(open&&cur)stack.push(cur);
    else if(!open&&closedCur&&Date.now()-closedAt<500)stack.push(closedCur);
    else if(!open)stack=[];
    cur={k,a};closedCur=null;
    return f.apply(this,a);
   };
  });
 }
 window.BURHAN_ML_BACK=()=>{
  if(!$('mlModal'))return false;
  const prev=stack.pop();
  if(!prev||!ORIG[prev.k]){stack=[];cur=null;closedCur=null;window.ML?.closeModal?.();closedCur=null;return true;}
  $('mlModal')?.remove();cur=prev;closedCur=null;
  try{ORIG[prev.k].apply(window.ML,prev.a);}catch(e){console.warn('BURHAN Money Lent back failed',e);}
  return true;
 };
 function start(){
  wrapML();
  new MutationObserver(rs=>{for(const r of rs)r.addedNodes.forEach(x=>{if(x.id==='mlModal'){wrapML();dress(x);repayChips();}});}).observe(document.body,{childList:true});
  const m=$('mlModal');if(m){dress(m);repayChips();}
 }
 window.BURHAN_LENDFORMS={dress};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
