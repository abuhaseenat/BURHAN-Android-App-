/* BURHAN phone reminders (idea 8, part 1: no cloud, no Firebase, free).
 * The phone itself shows these, even when the app is closed (Android app only):
 *  - Owner, 9:00 PM: today's summary ("Today ₦12,500 gain · POS … · Charging … · Products …").
 *  - Owner and staff who record POS / charging, 7:30 PM: "Close the day" if today is still open.
 *  - Owner and staff with orders.read, 10:00 / 14:00 / 18:30: pending website orders (until answered).
 *  - Owner, 9:00 AM next morning: "Yesterday's POS closing is missing" if it is still missing.
 * Texts are worked out from the records on this phone and refreshed after every save,
 * so a record saved later removes or updates the reminder. Off: Settings (☰) → Reminders.
 * Push from the cloud (new website order, staff records at once) needs Firebase: later.
 */
(function(){
 'use strict';
 if(window.BURHAN_NOTIFY)return;
 const OFF='burhan_notify_off_v1',ASKED='burhan_notify_asked_v1';
 const n=v=>{const x=Number(String(v??0).replace(/,/g,''));return Number.isFinite(x)?x:0;};
 const DB=()=>{try{return typeof db!=='undefined'?db:(window.db||{});}catch(e){return window.db||{};}};
 const cash=v=>{const x=n(v);return (x<0?'−':'')+'₦'+Math.abs(Math.round(x)).toLocaleString('en-NG');};
 const pad=x=>String(x).padStart(2,'0');
 const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const dayOf=v=>{const s=String(v||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;const d=new Date(s);return isNaN(d)?s.slice(0,10):ymd(d);};
 const acc=()=>window.BURHAN_ACCESS||{};
 const owner=()=>acc().role==='owner';
 const can=k=>owner()||acc().permissions?.[k]===true;
 const at=(base,h,m,addDays=0)=>{const d=new Date(base);d.setDate(d.getDate()+addDays);d.setHours(h,m,0,0);return d.getTime();};
 const off=()=>{try{return localStorage.getItem(OFF)==='1';}catch(e){return false;}};

 function plan(now=new Date()){
  const out=[],d=DB(),T=ymd(now),H=window.BURHAN_HOME?._test;
  if(!acc().role)return out;
  const cd=window.BURHAN_CLOSEDAY?.pending?.()||{};
  // 7:30 PM tonight: close the day (owner + staff who record POS / charging)
  if(cd.any){const parts=[cd.posOpen?'POS closing':'',cd.chOpen?'charging income':''].filter(Boolean).join(' and ');
   out.push({id:7001,at:at(now,19,30),title:'Close the day',body:`Today's ${parts} ${parts.includes(' and ')?'are':'is'} not recorded yet. It takes one minute.`,route:'closeDay'});}
  // Pending website orders: remind at 10:00, 14:00 and 18:30 (today and tomorrow) until they are answered.
  const po=Array.isArray(window.BURHAN_PENDING_ORDERS)?window.BURHAN_PENDING_ORDERS.length:0;
  if(po&&can('orders.read')){
   const title=`${po} pending order${po===1?'':'s'} waiting`;
   [[10,0],[14,0],[18,30]].forEach(([h,m],i)=>[0,1].forEach(dd=>out.push({id:7011+i+dd*3,at:at(now,h,m,dd),title,body:'A customer is waiting for your answer. Tap to open Orders.',route:'orders'})));
  }
  if(!owner())return out;
  // 9:00 PM tonight: today's summary
  if(H&&typeof H.daily==='function'&&typeof H.sum==='function'){
   const s=H.sum(H.daily(),T,T),bits=[];
   if(can('pos.read'))bits.push(`POS ${cash(s.pos)}`);bits.push(`Charging ${cash(s.ch)}`);bits.push(`Products ${cash(s.p)}${s.sales?` (${s.sales} sale${s.sales===1?'':'s'})`:''}`);
   if(s.exp)bits.push(`Expenses ${cash(-s.exp)}`);
   out.push({id:7002,at:at(now,21,0),title:`Today ${cash(s.net)} ${s.net>=0?'gain':'loss'}`,body:bits.join(' · ')+(cd.any?' · Some records are still open.':''),route:'home'});
  }
  // 9:00 AM tomorrow: today's closing still missing
  const pos=(d.posRecords||[]).find(r=>dayOf(r.date)===T),posClosed=pos&&pos.closing!==null&&pos.closing!==undefined&&pos.closing!=='';
  const ch=(d.chargingRecords||[]).some(r=>dayOf(r.date)===T);
  const miss=[!posClosed?'POS closing':'',!ch?'charging income':''].filter(Boolean);
  if(miss.length)out.push({id:7003,at:at(now,9,0,1),title:`Yesterday's ${miss.join(' and ')} ${miss.length>1?'are':'is'} missing`,body:'Tap to record it now, so your reports stay correct.',route:'yesterday'});
  return out;
 }
 let t=0,last='';
 async function refresh(ask){
  if(typeof window.BURHAN_NOTIFY_SCHEDULE!=='function')return null;
  const list=off()?[]:plan();
  const key=JSON.stringify(list);if(key===last&&!ask)return null;last=key;
  let first=false;try{first=!localStorage.getItem(ASKED);if(first)localStorage.setItem(ASKED,'1');}catch(e){}
  return window.BURHAN_NOTIFY_SCHEDULE(list,!!ask||first);
 }
 const soon=()=>{clearTimeout(t);t=setTimeout(()=>refresh(false),1500);};
 function hook(){const sv=window.save;if(typeof sv==='function'&&!sv.__bzNotify){const w=function(){const r=sv.apply(this,arguments);if(r!==false)soon();return r;};w.__bzNotify=true;window.save=w;}}
 hook();document.addEventListener('DOMContentLoaded',()=>{setTimeout(hook,500);setTimeout(soon,4000);});
 ['burhan-owner-ready','burhan-staff-access-ready','burhan-orders-updated'].forEach(e=>window.addEventListener(e,()=>{hook();soon();}));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)soon();});

 // tapping a reminder opens the right place
 window.BURHAN_NOTIFY_OPEN=route=>{
  const H=window.BURHAN_HOME;
  if(route==='orders'&&window.BURHAN_STORE?.openOrders)return window.BURHAN_STORE.openOrders('all');
  if(route==='closeDay'&&window.BURHAN_CLOSEDAY?.open)return window.BURHAN_CLOSEDAY.open();
  if(route==='yesterday'&&H?._record){const y=new Date();y.setDate(y.getDate()-1);return H._record('pos',ymd(y));}
  H?.go?.('home');
 };
 function setOff(v){try{localStorage.setItem(OFF,v?'1':'0');}catch(e){}last='';return refresh(!v);}
 window.BURHAN_NOTIFY={plan,refresh,setOff,isOff:off};
})();
