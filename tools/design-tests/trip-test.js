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
log('items',JSON.stringify((await T()).items));
// sort item 2: new product
await tap('#bzmShop .bzmk-tile >> nth=1');await tap('#bzmSort [data-m="mode"][data-mo="new"]');await shot('16-new');
await tap('#bzmSort [data-m="goNew"]');await p.waitForTimeout(1200);await shot('17-addproduct');
log('wizard',JSON.stringify(await p.evaluate(()=>{const w=window.BURHAN_PRODUCT_WIZARD.state().slot.new;return w&&{name:w.name,cost:w.cost,qty:w.qty,price:w.price,sup:w.supplier,photos:w.photos.length,trip:!!w.trip};})));
// fill name and save through the wizard
await p.evaluate(()=>{const w=window.BURHAN_PRODUCT_WIZARD.state().slot.new;w.name='Kids sandals';window.BURHAN_PRODUCT_WIZARD.render();});
for(let k=0;k<3;k++){await p.locator('#bzAdd .bzx-main').click();await p.waitForTimeout(400);}
await shot('18-step4');
const pf0=await p.evaluate(()=>window.BURHAN_productAvailableBalance());
await p.locator('#bzAdd .bzx-main').click();await p.waitForTimeout(2500);await shot('19-saved');
log('new product',JSON.stringify(await p.evaluate(()=>{const x=db.products.find(z=>z.name==='Kids sandals');return x&&{qty:x.qty,cost:x.cost,price:x.price,sup:x.supplierName,photo:!!(x.photo||x.photos?.length)};})),'pf',pf0,'->',await p.evaluate(()=>window.BURHAN_productAvailableBalance()));
log('items',JSON.stringify((await T()).items));
// pay balance
await p.waitForTimeout(500);log('sheets',await p.evaluate(()=>[...document.querySelectorAll('.bzk-back')].map(x=>x.id).join(',')));
if(await p.locator('#bzmShop [data-m="payBal"]').count()){await tap('#bzmShop [data-m="payBal"]');await shot('20-pay');await tap('#bzmPay [data-m="doPay"]');await p.waitForTimeout(800);}
log('after pay',JSON.stringify((await T()).sums));await shot('21-shop-final');
await p.locator('#bzmShop .bzd-x').click();await p.waitForTimeout(300);
await tap('#bzmTrip [data-m="finishTrip"]');await shot('22-trip-done');
await tap('#bzmTrip [data-m="share"]');log('wa',JSON.stringify(await p.evaluate(()=>window.__wa[0])));
await p.evaluate(()=>{document.querySelectorAll('.bzk-back').forEach(x=>x.remove());window.BURHAN_TRIP.open();});await shot('23-home-list');
console.log('errors',JSON.stringify(errs.slice(0,15)));await b.close();})();
