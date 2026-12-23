const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db:db0}=require('./seed.js');const db=JSON.parse(JSON.stringify(db0));{const pad=x=>String(x).padStart(2,'0'),d=new Date(),k=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;db.productFinance={openingBalance:300000,movements:[]};db.posRecords=[{id:'pr1',date:k,opening:80000,added:0,withdrawn:0,closing:null}];db.chargingRecords=[];}
const IMG=require('path').resolve(__dirname,'../../assets/burhan-logo.png');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abu Haseenat',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};},[JSON.stringify(db),THEME||'']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)+' @ '+String(e.stack).split('\n').slice(1,4).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160));});
await p.goto('file://'+HTML);await p.waitForTimeout(4500);
const shot=async n=>{await p.waitForTimeout(450);await p.screenshot({path:`${OUT}/${n}.png`});};
const tap=async sel=>{await p.locator(sel).last().click();await p.waitForTimeout(350);};
const snapWith=async sel=>{const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.locator(sel).last().click()]);await fc.setFiles(IMG);await p.waitForTimeout(900);};
const log=(...a)=>console.log(...a);
await p.evaluate(()=>{window.__wa=[];window.burhanOpenWhatsApp=(n,t)=>{window.__wa.push(t);};});
await p.evaluate(()=>window.BURHAN_STOCK.open());await p.waitForTimeout(1200);
log('stock btn',await p.locator('#bzStock [data-act="trip"]').count());
await tap('#bzStock [data-act="trip"]');await shot('01-home');
await tap('[data-m="newTrip"]');await p.fill('#bzmTBudget','100000');await shot('02-new');
await tap('[data-m="startTrip"]');await p.waitForTimeout(400);await shot('03-shopnew');
await p.fill('#bzmSName','Kano Shoes');await p.fill('#bzmSPhone','08011112222');await tap('[data-m="startShop"]');await shot('04-shop-empty');
await snapWith('#bzmShop [data-m="snap"]');await shot('05-item');
await p.fill('#bzmItem [data-f="cost"]','5000');await tap('#bzmItem [data-m="qty"][data-d="1"]');await tap('#bzmItem [data-m="qty"][data-d="1"]');
await p.fill('#bzmItem [data-f="name"]','Black loafers');await shot('06-item-filled');log('btn',await p.evaluate(()=>{const b=document.querySelector('#bzmItem .bzmk-ghost');const cs=getComputedStyle(b);return cs.height+' '+cs.minHeight+' '+cs.padding;}));
log('calc',JSON.stringify(await p.evaluate(()=>window.BURHAN_TRIP._test.calc())));
await snapWith('#bzmItem [data-m="saveNext"]');
await p.locator('#bzmItem [data-f="packOn"]').check({force:true});await p.waitForTimeout(300);
await p.fill('#bzmItem [data-f="packs"]','2');await p.fill('#bzmItem [data-f="per"]','6');await p.fill('#bzmItem [data-f="packPrice"]','12000');await shot('07-pack');
log('calc2',JSON.stringify(await p.evaluate(()=>window.BURHAN_TRIP._test.calc())));
await tap('#bzmItem [data-m="saveItem"]');await p.waitForTimeout(800);await shot('08-shop-2items');
await tap('#bzmShop [data-m="finishShop"]');await tap('#bzmFin [data-m="paidPart"]');await tap('#bzmFin [data-m="pw"][data-mo="Opay 2"]');await p.fill('#bzmFPaid','20000');await shot('09-finish');
await tap('#bzmFin [data-m="doFinishShop"]');await shot('10-shop-done');
const T=()=>p.evaluate(()=>{const t=window.BURHAN_TRIP._test.trips()[0];const s=t.shops[0];return {sums:window.BURHAN_TRIP._test.sums(t),total:window.BURHAN_TRIP._test.shopTotal(s),owed:window.BURHAN_TRIP._test.owed(s),items:s.items.map(i=>({q:i.qty,c:i.cost,pic:!!i.pic,sorted:i.sorted})),sup:(db.suppliers||[]).map(x=>x.name+':'+(x.phone||''))};});
log('after finish',JSON.stringify(await T()));
// trip cost
log('x',await p.evaluate(()=>[...document.querySelectorAll('.bzk-back')].map(x=>x.id+':'+x.className+':'+!!x.querySelector('.bzd-x')).join(' | ')));
await p.locator('#bzmShop .bzd-x').click({timeout:5000});await p.waitForTimeout(500);await shot('10b');log('muts',await p.evaluate(async()=>{let c=0;const o=new MutationObserver(m=>c+=m.length);o.observe(document.getElementById('bzmTrip'),{childList:true,subtree:true,attributes:true});await new Promise(r=>setTimeout(r,1000));o.disconnect();return c;}));log('nc',await p.evaluate(()=>{const b=[...document.querySelectorAll('#bzmTrip [data-m="newCost"]')];return b.map(x=>{const r=x.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return JSON.stringify(r)+' hit '+(e&&e.outerHTML.slice(0,80));}).join(' ; ');}));await p.waitForTimeout(300);
await tap('#bzmTrip [data-m="newCost"]');await p.fill('#bzmCAmt','2000');await tap('#bzmCost [data-m="saveCost"]');await shot('11-trip');
await tap('#bzmTrip [data-m="costSort"]');await shot('12-costsort');const ex0=await p.evaluate(()=>db.expenses.length);
await tap('#bzmCostSort [data-m="doCostSort"]');log('toast',await p.evaluate(()=>document.getElementById('toast')?.textContent),'form',await p.evaluate(()=>!!document.getElementById('expenseForm')),await p.evaluate(()=>window.BURHAN_financeBalance&&window.BURHAN_financeBalance('products')));log('expenses',ex0,'->',await p.evaluate(()=>db.expenses.length),await p.evaluate(()=>JSON.stringify(db.expenses[db.expenses.length-1])));
// sort item 1: restock into p1 from POS
await tap('#bzmTrip [data-m="shop"]');
const before=await p.evaluate(()=>{const x=db.products.find(z=>z.id==='p1');return {qty:x.qty,cost:x.cost,vars:(x.variants||[]).length,pf:window.BURHAN_productAvailableBalance(),pos:window.BURHAN_BANK.balance('pos')};});log('before restock',JSON.stringify(before));
await tap('#bzmShop .bzmk-tile >> nth=0');await shot('13-sort');
await tap('#bzmSort [data-m="mode"][data-mo="restock"]');await shot('14-find');
await tap('#bzmSort [data-m="pickP"][data-id="p1"]');
const vids=await p.evaluate(()=>(db.products.find(z=>z.id==='p1').variants||[]).map(v=>v.id));
if(vids.length){await p.fill(`#bzmSort [data-v="${vids[0]}"]`,'2');if(vids[1])await p.fill(`#bzmSort [data-v="${vids[1]}"]`,'1');}
await tap('#bzmSort [data-m="src"][data-mo="pos"]');await shot('15-restock');
await tap('#bzmSort [data-m="doRestock"]');await p.waitForTimeout(600);
await p.evaluate(()=>{const d=document.querySelector('.bzc-confirm, #burhanConfirm');});await shot('15b-after');
const after=await p.evaluate(()=>{const x=db.products.find(z=>z.id==='p1');return {qty:x.qty,cost:x.cost,pf:window.BURHAN_productAvailableBalance(),pos:window.BURHAN_BANK.balance('pos'),hist:db.history[0]?.type+' '+db.history[0]?.qty};});log('after restock',JSON.stringify(after));
// ---- undo the sort ----
await p.evaluate(()=>{window.burhanConfirm=async()=>true;});
await tap('#bzmShop .bzmk-tile >> nth=0');log('undo btn',await p.locator('#bzmSort [data-m="unsort"]').count());await shot('r1-view');
await tap('#bzmSort [data-m="viewItemPic"]');await p.waitForTimeout(600);log('big photo',await p.locator('#bzPhotoView img').count());if(!(await p.locator('#bzPhotoView img').count()))errs.push('no big photo');await shot('r1b-photo');await p.locator('#bzPhotoView').click();await p.waitForTimeout(300);
await tap('#bzmSort [data-m="unsort"]');await p.waitForTimeout(1500);
const undone=await p.evaluate(()=>{const x=db.products.find(z=>z.id==='p1');return {qty:x.qty,cost:x.cost,vars:(x.variants||[]).map(v=>v.qty),pf:window.BURHAN_productAvailableBalance(),pos:window.BURHAN_BANK.balance('pos'),sorted:window.BURHAN_TRIP._test.trips()[0].shops[0].items[0].sorted};});
log('after undo',JSON.stringify(undone));
if(undone.qty!==before.qty)errs.push('qty not back');if(undone.cost!==before.cost)errs.push('cost not back');if(Math.round(undone.pos)!==Math.round(before.pos))errs.push('POS money not back '+undone.pos+' vs '+before.pos);if(Math.round(undone.pf)!==Math.round(before.pf))errs.push('product money not back');if(undone.sorted)errs.push('still sorted');
await shot('r2-undone');
// ---- split item 2 (12 pieces) into 3 styles ----
await p.evaluate(()=>document.querySelectorAll('#bzmSort').forEach(x=>x.remove()));
await tap('#bzmShop .bzmk-tile >> nth=1');log('split btn',await p.locator('#bzmSort [data-m="split"]').count());
await tap('#bzmSort [data-m="split"]');await tap('#bzmSplit [data-m="splitAdd"]');
await p.fill('#bzmSplit [data-split="0"]','5');await p.fill('#bzmSplit [data-split="1"]','4');await p.fill('#bzmSplit [data-split="2"]','3');await shot('r3-split');
await tap('#bzmSplit [data-m="doSplit"]');await p.waitForTimeout(800);
const items=await p.evaluate(()=>window.BURHAN_TRIP._test.trips()[0].shops[0].items.map(i=>i.qty+'x'+i.cost+(i.pic?':pic':'')));log('items',JSON.stringify(items));
const tot=await p.evaluate(()=>window.BURHAN_TRIP._test.shopTotal(window.BURHAN_TRIP._test.trips()[0].shops[0]));log('shop total',tot);if(tot!==39000)errs.push('total changed '+tot);
if(items.length!==4)errs.push('split count');
await p.evaluate(()=>document.querySelectorAll('#bzmSort').forEach(x=>x.remove()));await shot('r4-shop');
// ---- sort one by one, skip the first ----
await tap('#bzmShop [data-m="sortAll"]');await p.waitForTimeout(500);
const id1=await p.evaluate(()=>{const ids=window.BURHAN_TRIP._test.trips()[0].shops[0].items.map(i=>i.id);return document.querySelector('#bzmSort')?ids:null;});
log('skip btn',await p.locator('#bzmSort [data-m="skipSort"]').count());
const head1=await p.locator('#bzmSort .bzmk-sorthead small').first().innerText();
await tap('#bzmSort [data-m="skipSort"]');await p.waitForTimeout(700);
const head2=await p.locator('#bzmSort .bzmk-sorthead small').first().innerText().catch(()=>'none');log('skip',head1,'->',head2);if(head1===head2||head2==='none')errs.push('skip did not move on');
await p.evaluate(()=>document.querySelectorAll('#bzmSort').forEach(x=>x.remove()));
log('still to sort',await p.evaluate(()=>window.BURHAN_TRIP._test.sums(window.BURHAN_TRIP._test.trips()[0]).itemsLeft));
// ---- pull the window down from the middle (scrolled to top closes; scrolled down does not) ----
const cdp=await ctx.newCDPSession(p);
const pull=async(x,y)=>{const tp=(type,yy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:yy}]});await tp('touchStart',y);for(let k=1;k<=10;k++){await tp('touchMove',y+k*30);await p.waitForTimeout(16);}await tp('touchEnd',0);await p.waitForTimeout(900);};
const sb=await p.locator('#bzmShop .bzk-body').boundingBox();
await p.evaluate(()=>{const b=document.querySelector('#bzmShop .bzk-body');b.scrollTop=200;});
log('scrolled',await p.evaluate(()=>document.querySelector('#bzmShop .bzk-body').scrollTop));
await pull(sb.x+sb.width/2,sb.y+sb.height/2);
const stay=await p.locator('#bzmShop:not(.closing)').count();log('open after pull while scrolled',stay);
await p.evaluate(()=>{document.querySelector('#bzmShop .bzk-body').scrollTop=0;});await p.waitForTimeout(200);
await pull(sb.x+sb.width/2,sb.y+sb.height/2);
log('shop open after pull',await p.locator('#bzmShop:not(.closing)').count());if(await p.locator('#bzmShop:not(.closing)').count())errs.push('pull down did not close');
await p.waitForTimeout(300);const tripLeft=await p.locator('.bzk-back.bzmk').count();log('trip windows left after pull',tripLeft);if(tripLeft)errs.push('pull down did not close the whole trip');
// Requests & needs: pulling down on a step closes the whole window
await p.evaluate(()=>{window.BURHAN_REQUESTS.open('need');});await p.waitForTimeout(300);
await p.evaluate(()=>{document.querySelector('#bzReq [data-q="new"]').click();});await p.waitForTimeout(300);
const rb=await p.locator('#bzReq .bzd-head').boundingBox();await pull(rb.x+rb.width/2,rb.y+rb.height/2);
const reqLeft=await p.locator('#bzReq').count();log('requests open after pull',reqLeft);if(reqLeft)errs.push('pull down did not close requests');
console.log('errors',JSON.stringify(errs.slice(0,15)));await b.close();})();
