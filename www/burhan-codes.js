/* BURHAN short product numbers (APK 419).
 * Every product gets a short number (101, 102, ...) in product.productCode, so the owner can write it on the
 * box with a marker and type it in Sell or Stock to find the product at once.
 * Old products are numbered in the order they were added (oldest first), so every phone gives the same numbers.
 * New products get the next free number when they are saved. The number lives inside the product record,
 * so it goes to the cloud with it (legacy_data) and is the same on every phone.
 */
(function(){
 'use strict';
 if(window.BURHAN_CODES)return;
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const START=101;
 const num=p=>{const v=parseInt(String(p?.productCode??'').replace(/\D/g,''),10);return Number.isFinite(v)&&v>0?v:0;};

 /** Gives a number to every product that has none. Returns how many got one. */
 function ensure(){
  const ps=Array.isArray(DB().products)?DB().products:[];if(!ps.length)return 0;
  const need=ps.filter(p=>p&&!num(p));if(!need.length)return 0;
  let next=Math.max(START-1,...ps.map(num))+1;
  need.slice().sort((a,b)=>String(a.createdAt||a.savedAt||'').localeCompare(String(b.createdAt||b.savedAt||''))||String(a.id).localeCompare(String(b.id)))
   .forEach(p=>{p.productCode=String(next++);});
  return need.length;
 }
 /** Is the search text a product number (like 104 or #104)? */
 function asCode(q){const m=String(q||'').trim().match(/^#?\s*(\d{1,6})$/);return m?m[1]:'';}
 function find(code){const c=String(parseInt(code,10));return (DB().products||[]).filter(p=>String(num(p))===c);}
 const label=p=>num(p)?'#'+num(p):'';

 // Number new products whenever the app saves.
 function wrap(){
  const f=window.save;if(typeof f!=='function'||f.__bzCodes)return false;
  const w=function(){try{ensure();}catch(e){}return f.apply(this,arguments);};
  w.__bzCodes=true;Object.keys(f).forEach(k=>{try{w[k]=f[k];}catch(e){}});window.save=w;return true;
 }
 function start(){
  wrap();
  // number the products already on the phone once the data is loaded
  let tries=0;const t=setInterval(()=>{tries++;wrap();const ps=DB().products;
   if(Array.isArray(ps)){if(ensure()&&typeof window.save==='function')window.save();if(tries>3)clearInterval(t);}
   if(tries>20)clearInterval(t);},1500);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
 window.BURHAN_CODES={ensure,asCode,find,label,num};
})();
