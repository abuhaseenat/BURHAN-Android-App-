const {chromium}=require('playwright');const {db:db0}=require('./seed.js');const db=JSON.parse(JSON.stringify(db0));
const old=Date.now()-90*864e5,od=new Date(old).toISOString().slice(0,10);
db.marketTrips=[{id:'t1',name:'Kano',date:od,createdAt:old,shops:[{id:'s1',name:'A',items:[{id:'i1',pic:'trip:i1',picPath:'biz/trips/t1/i1.jpg',qty:1,cost:100,sorted:{how:'del'}},{id:'i2',pic:'',picPath:'biz/trips/t1/i2.jpg',qty:1,cost:100,sorted:{how:'del'}}]}],costs:[]}];
const DATA={"files":{"sales":{"bytes":1111141,"count":36},"backups":{"bytes":119733721,"count":40},"products":{"bytes":15226175,"count":375}},"db_bytes":22124211,"db_limit":524288000,"old_photos":{"bytes":10485760,"count":275},"files_limit":1073741824,"files_total":136071037,"project_files_total":136071037};
(async()=>{const b=await chromium.launch();
for(const theme of ['night','day']){
const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{localStorage.setItem('burhan_business_build1',d);localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};},[JSON.stringify(db),theme]);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+process.argv[2]);await p.waitForTimeout(4500);
await p.evaluate(d=>{window.__rm=[];window.BURHAN_SUPABASE={rpc:async(n,a)=>n==='burhan_storage_old_photo_list'?({data:[{name:'x/products/a.jpg',bytes:5000},{name:'x/products/b.jpg',bytes:7000}],error:null}):({data:d,error:null}),storage:{from:()=>({remove:async l=>{window.__rm.push(...l);return {error:null};}})}};window.BURHAN_BACKUP_TIDY=async()=>({deleted:23,failed:0});window.burhanConfirm=async()=>true;},DATA);
await p.evaluate(()=>window.BURHAN_LUX.go('storageManager'));await p.waitForTimeout(1800);
await p.screenshot({path:`${process.argv[3]}/stg2-${theme}.png`,fullPage:true});
if(theme==='night'){
 for(const a of ['old','bk','phone','trip']){await p.click(`#bzStg [data-st="${a}"]`);await p.waitForTimeout(900);console.log(a,await p.evaluate(()=>document.querySelector('.burhan-toast,#toast,.toast')?.innerText||''));}
 console.log('removed',JSON.stringify(await p.evaluate(()=>window.__rm)),'trip',JSON.stringify(await p.evaluate(()=>db.marketTrips[0].shops[0].items.map(i=>[i.pic,i.picPath]).concat([db.marketTrips[0].cloudCleared]))));
 await p.evaluate(()=>{localStorage.setItem('burhan_storage_level',JSON.stringify({at:Date.now(),pct:92}));window.BURHAN_TOP?.toggleNotifications?.(true);});await p.waitForTimeout(800);
 console.log('bell',await p.evaluate(()=>[...document.querySelectorAll('.bzn-todo-row')].map(x=>x.innerText.replace(/\n/g,' / ')).join(' | ')));
}
console.log(theme,'errors',JSON.stringify(errs));await ctx.close();}
await b.close();})();
