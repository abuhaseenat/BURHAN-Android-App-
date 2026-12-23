/* BURHAN: thousand separators in every money box.
 * The app already formats boxes with the class "number-format" while you type
 * (and every reader strips the commas before using the number). This layer gives
 * that class to every number box (inputmode numeric/decimal), and also adds the
 * commas to numbers the app puts into a box, so "71000" shows as "71,000".
 */
(function(){
 'use strict';
 if(window.BURHAN_NUMBERS)return;
 const SEL='input[inputmode="numeric"],input[inputmode="decimal"],input.number-format';
 const ok=el=>el&&el.matches&&el.matches(SEL)&&el.type!=='tel'&&el.type!=='date'&&el.type!=='hidden'&&!el.dataset.nofmt;
 function fmt(v){
  const raw=String(v??'').replace(/,/g,'').trim();
  if(!/^-?\d+(\.\d*)?$/.test(raw))return String(v??'');
  const [i,d]=raw.split('.');const neg=i.startsWith('-');const digits=neg?i.slice(1):i;
  return (neg?'-':'')+digits.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(d!==undefined?'.'+d:'');
 }
 function prep(el){
  if(!ok(el))return;
  if(el.type==='number'){el.type='text';}
  el.classList.add('number-format');
  if(document.activeElement!==el&&el.value){const f=fmt(el.value);if(f!==el.value)el.value=f;}
 }
 function scan(root){if(!root||!root.querySelectorAll)return;if(ok(root))prep(root);root.querySelectorAll(SEL).forEach(prep);}
 function start(){
  scan(document.body);
  new MutationObserver(rs=>{for(const r of rs){if(r.type==='attributes'){prep(r.target);continue;}r.addedNodes.forEach(n=>{if(n.nodeType===1)scan(n);});}})
   .observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['value','inputmode']});
  document.addEventListener('focusout',e=>{if(ok(e.target)&&e.target.value){const f=fmt(e.target.value);if(f!==e.target.value)e.target.value=f;}},true);
  // numbers the app writes into boxes later (edit forms, totals): tidy them now and then
  setInterval(()=>{if(document.hidden)return;document.querySelectorAll('input.number-format').forEach(el=>{if(el!==document.activeElement&&el.value&&!el.value.includes(',')){const f=fmt(el.value);if(f!==el.value)el.value=f;}});},700);
 }
 window.BURHAN_NUMBERS={fmt,scan};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
