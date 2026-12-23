/* BURHAN phone reminders (no cloud, no Firebase, free). The phone itself shows these,
 * even when the app is closed (Android app only). Everything the bell shows also rings the phone
 * (owner asked, 20 Dec 2026):
 *  - 7:30 AM: good morning: record today's POS opening (and yesterday's closing / charging if missing).
 *  - 9:00, 12:00, 15:00, 18:00 and 20:30: pending website orders, until they are answered.
 *    (A brand-new website order rings at once through the cloud: Order alerts.)
 *  - 12:30 PM: products that are low or out of stock.
 *  - 9:00 PM: today's charging income not recorded yet.
 *  - 9:30 PM: close the day (POS closing and charging income) if still open.
 *  - 10:00 PM (owner): today's summary.
 *  - Friday 6:00 PM (owner): pay the partner share from charging (unless paused, ended or paid).
 *  - Monday 9:00 AM (owner): weekly health check found something. Noon (owner): cloud space getting full.
 * Texts come from the records on this phone and are worked out again after every save and every
 * time the app opens, so a record saved later removes or updates the reminder. The fixed daily ones
 * are also set 3 days ahead with a plain text, so the phone still reminds you if the app stays closed.
 * Off: Settings (☰) → Reminders.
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
 const canAny=(...k)=>k.some(can);
 const at=(base,h,m,addDays=0)=>{const d=new Date(base);d.setDate(d.getDate()+addDays);d.setHours(h,m,0,0);return d.getTime();};
 const off=()=>{try{return localStorage.getItem(OFF)==='1';}catch(e){return false;}};
 const plural=(k,w)=>`${k} ${w}${k===1?'':'s'}`;
 const AHEAD=3; // the fixed daily reminders are also set this many days ahead

 function plan(now=new Date()){
  const out=[],d=DB(),T=ymd(now),H=window.BURHAN_HOME?._test;
  if(!acc().role)return out;
  const pos=canAny('pos.read','pos.write'),chg=canAny('charging.read','charging.write');
  const posToday=(d.posRecords||[]).find(r=>dayOf(r.date)===T);
  const posClosed=!!posToday&&posToday.closing!==null&&posToday.closing!==undefined&&posToday.closing!=='';
  const chToday=(d.chargingRecords||[]).some(r=>dayOf(r.date)===T);
  const cd=window.BURHAN_CLOSEDAY?.pending?.()||{};

  // 7:30 AM: good morning (ids 7020-7023: today if before 7:30, tomorrow, then plain days ahead)
  if(pos||chg){
   if(pos&&!posToday)out.push({id:7020,at:at(now,7,30),title:'Good morning',body:"Record today's POS opening before the first customer.",route:'recordPos'});
   const miss=[pos&&!posClosed?'POS closing':'',chg&&!chToday?'charging income':''].filter(Boolean);
   out.push({id:7021,at:at(now,7,30,1),title:'Good morning',body:(pos?"Record today's POS opening.":'Have a good day.')+(miss.length?` Yesterday's ${miss.join(' and ')} ${miss.length>1?'are':'is'} missing.`:''),route:miss.length?'yesterday':'recordPos'});
   for(let k=2;k<=AHEAD;k++)out.push({id:7020+k,at:at(now,7,30,k),title:'Good morning',body:pos?"Record today's POS opening before the first customer.":'Have a good day.',route:'recordPos'});
  }
  // POS money short and not settled: every morning at 7:35 until it is found, saved as a loss or as missing (ids 7024-7026)
  if(pos){const short=(window.BURHAN_POSDAY?.toCheck?.()||[]);
   if(short.length){const tot=short.reduce((a,r)=>a+n(r.missingAmount),0),body=`${short.length===1?'One POS day is':short.length+' POS days are'} short by ${cash(tot)}. Count again, then settle it in the app.`;
    for(let k=0;k<3;k++)out.push({id:7024+k,at:at(now,7,35,k),title:'POS money short',body,route:'posShort'});}}
  // Pending website orders: 9:00, 12:00, 15:00, 18:00, 20:30, today and tomorrow (ids 7030-7039)
  const po=Array.isArray(window.BURHAN_PENDING_ORDERS)?window.BURHAN_PENDING_ORDERS.length:0;
  if(po&&can('orders.read')){
   const title=`${plural(po,'pending order')} waiting`;
   [[9,0],[12,0],[15,0],[18,0],[20,30]].forEach(([h,m],i)=>[0,1].forEach(dd=>out.push({id:7030+i+dd*5,at:at(now,h,m,dd),title,body:'A customer is waiting for your answer. Tap to open Orders.',route:'orders'})));
  }
  // 12:30 PM: low or out of stock (id 7040, 7041 tomorrow)
  if(typeof window.stockState==='function'){
   const low=(d.products||[]).filter(p=>p.productType!=='supplier'&&window.stockState(p)!=='ok');
   if(low.length){const outN=low.filter(p=>window.stockState(p)==='out').length;
    const body=low.slice(0,3).map(p=>p.name||'Product').join(', ')+(low.length>3?` and ${low.length-3} more`:'')+'. Tap to see your stock.';
    const title=outN?`${plural(outN,'product')} out of stock`+(low.length>outN?`, ${low.length-outN} low`:''):`${plural(low.length,'product')} low in stock`;
    [0,1].forEach(dd=>out.push({id:7040+dd,at:at(now,12,30,dd),title,body,route:'stock'}));}
  }
  // 9:00 PM: today's charging income (ids 7045-7047)
  if(chg){
   if(!chToday)out.push({id:7045,at:at(now,21,0),title:"Today's charging income",body:'Not recorded yet. Tap to record it.',route:'recordCharging'});
   for(let k=1;k<=AHEAD;k++)out.push({id:7045+k,at:at(now,21,0,k),title:"Today's charging income",body:'Remember to record it before you close.',route:'recordCharging'});
  }
  // 9:30 PM: close the day (ids 7050-7053)
  if(pos||chg){
   if(cd.any){const parts=[cd.posOpen?'POS closing':'',cd.chOpen?'charging income':''].filter(Boolean).join(' and ')||'records';
    out.push({id:7050,at:at(now,21,30),title:'Close the day',body:`Today's ${parts} ${parts.includes(' and ')?'are':'is'} not recorded yet. It takes one minute.`,route:'closeDay'});}
   for(let k=1;k<=AHEAD;k++)out.push({id:7050+k,at:at(now,21,30,k),title:'Close the day',body:'Record the POS closing and charging income. It takes one minute.',route:'closeDay'});
  }
  if(!owner())return out;
  // 10:00 PM: today's summary (ids 7060-7063; days ahead: plain text, the numbers come when the app opens)
  if(H&&typeof H.daily==='function'&&typeof H.sum==='function'){
   const s=H.sum(H.daily(),T,T),bits=[];
   if(can('pos.read'))bits.push(`POS ${cash(s.pos)}`);bits.push(`Charging ${cash(s.ch)}`);bits.push(`Products ${cash(s.p)}${s.sales?` (${plural(s.sales,'sale')})`:''}`);
   if(s.exp)bits.push(`Expenses ${cash(-s.exp)}`);
   out.push({id:7060,at:at(now,22,0),title:`Today ${cash(s.net)} ${s.net>=0?'gain':'loss'}`,body:bits.join(' · ')+(cd.any?' · Some records are still open.':''),route:'home'});
  }
  for(let k=1;k<=AHEAD;k++)out.push({id:7060+k,at:at(now,22,0,k),title:"Today's summary",body:'Tap to see how the shop did today.',route:'home'});
  // Friday 6:00 PM: partner share from charging (ids 7072 this Friday, 7073 next Friday)
  {const r=window.BURHAN_SHARE?.reminder?.(now);
   if(r){const fri=new Date(now);fri.setDate(fri.getDate()+((5-fri.getDay()+7)%7));
    if(!r.next)out.push({id:7072,at:at(fri,18,0),title:`Pay ${r.name}'s share`,body:r.amount>0?`This week: ${cash(r.amount)} from charging. Tap to pay.`:'Tap to see this week\'s share.',route:'share'});
    out.push({id:7073,at:at(fri,18,0,7),title:`Pay ${r.name}'s share`,body:'Payday today. Tap to see this week\'s share.',route:'share'});}}
  // 11:00 AM: customer requests waiting (owner)
  {const w=window.BURHAN_ACCESS?.role==='owner'?window.BURHAN_REQUESTS?.waiting?.():null;if(w&&w.count)out.push({id:7080,at:at(now,11,0,now.getHours()>=11?1:0),title:w.here?'Customer items not collected':'Customer requests waiting',body:w.here?`${w.here} item${w.here>1?'s are':' is'} here. Tap to tell the customer.`:`${w.count} request${w.count>1?'s':''} waiting 3 days or more. Tap to see.`,route:'requests'});}
  // Monday 9:00 AM: weekly health check
  {const hn=window.BURHAN_HEALTH?.bellNote?.();if(hn)out.push({id:7070,at:at(now,9,0),title:'Weekly health check',body:`${plural(hn,'thing')} in your records to look at. Tap to see.`,route:'health'});}
  // Noon: cloud space getting full
  {let sl=null;try{sl=JSON.parse(localStorage.getItem('burhan_storage_level')||'null');}catch(e){}
   if(sl&&sl.pct>=70)out.push({id:7071,at:at(now,12,0,now.getHours()>=12?1:0),title:sl.pct>=90?'Cloud space almost full':'Cloud space getting full',body:`${sl.pct}% used. Tap to free up space.`,route:'storage'});}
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
  if(route==='recordPos'&&H?._record)return H._record('pos',ymd(new Date()));
  if(route==='recordCharging'&&H?._record)return H._record('charging',ymd(new Date()));
  if(route==='stock'&&H?.openStock)return H.openStock();
  if(route==='health'&&window.BURHAN_HEALTH?.open)return window.BURHAN_HEALTH.open();
  if(route==='storage'&&window.BURHAN_LUX?.go)return window.BURHAN_LUX.go('storageManager');
  if(route==='posShort'){const r=window.BURHAN_POSDAY?.toCheck?.()[0];if(r)return setTimeout(()=>window.BURHAN_POSDAY.openShort(r.id),600);return;}
  if(route==='requests'&&window.BURHAN_REQUESTS?.open)return window.BURHAN_REQUESTS.open();
  if(route==='share'){H?.go?.('chargingOverview');return setTimeout(()=>window.BURHAN_SHARE?.openPay?.(),700);}
  H?.go?.('home');
 };
 function setOff(v){try{localStorage.setItem(OFF,v?'1':'0');}catch(e){}last='';return refresh(!v);}
 // "Test reminder": the phone itself rings in 5 seconds (no cloud), to check the phone's settings
 async function test(){
  if(typeof window.BURHAN_NOTIFY_TEST!=='function')return {error:'Only in the Android app.'};
  return window.BURHAN_NOTIFY_TEST();
 }
 window.BURHAN_NOTIFY={plan,refresh,setOff,isOff:off,test};
})();
