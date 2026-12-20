// Starting with an empty shop (no products, no records), like the owner after the clean start.
// Usage: node empty-start-test.js <index.html> [none]   ('none' = nothing saved on the phone at all)
const {chromium}=require('playwright');
const db={products:[],categories:['Uncategorised','Foreign Shoes','Roba Shoes','Hand-made shoes','Foreign Bags','Hand-made Bags','Jewellery Set','Jewellery'],history:[],sales:[],expenses:[],debts:[],posRecords:[],chargingRecords:[],suppliers:[]};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,mode])=>{if(mode!=='none')localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};
},[JSON.stringify(db),process.argv[3]||'']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,300)+' @ '+String(e.stack).split('\n').slice(1,3).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,400));});
await p.goto('file://'+process.argv[2]);await p.waitForTimeout(5000);
console.log('toast',await p.evaluate(()=>{const t=document.getElementById('toast');return t&&t.style.display!=='none'?t.textContent:'';}));
console.log('try renderAll',await p.evaluate(()=>{try{renderAll();return 'ok';}catch(e){return e.message+' | '+String(e.stack).split('\n').slice(0,4).join(' | ');}}));
console.log('errors',JSON.stringify(errs));await b.close();})();
