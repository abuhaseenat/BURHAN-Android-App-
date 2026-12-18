const {chromium}=require('playwright');const {db}=require('./seed.js');
const d=JSON.parse(JSON.stringify(db));d.moneyLent=d.moneyLent||{};d.moneyLent.borrowers=(d.moneyLent.borrowers||[]).concat([{id:'bh1',name:'Musa',creditLots:['pos','charging','products'].map((k,i)=>({id:'l'+i,sourceKey:k,remaining:5000+i*1000,fundsHeldId:'fh'+i}))}]);
(async()=>{const b=await chromium.launch();const out=[];
for(const theme of ['night','day']){const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{localStorage.setItem('burhan_business_build1',d);localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'o@e.com',displayName:'Abu',businessId:'1',role:'owner',permissions:{}};},[JSON.stringify(d),theme]);
const p=await ctx.newPage();await p.goto('file://'+process.argv[2]);await p.waitForTimeout(4000);
for(const v of ['posOverview','chargingOverview','productOverview']){await p.evaluate(v=>{showTab(v);if(v==='productOverview'){const b=[...document.querySelectorAll('#productOverview button')].find(x=>/Manage Product Funds/.test(x.textContent));if(b)b.click();}window.BURHAN_refreshFundsHeldIndicators&&BURHAN_refreshFundsHeldIndicators()},v);await p.waitForTimeout(700);
 const r=await p.evaluate(()=>[...document.querySelectorAll('.burhan-funds-held-indicator')].filter(e=>e.offsetParent).map(e=>{const cs=getComputedStyle(e);return e.textContent.slice(0,45)+' | color '+cs.color+' | bg '+cs.backgroundImage.slice(0,70)+' '+cs.backgroundColor+' | op '+cs.opacity+' parentOp '+getComputedStyle(e.parentElement).opacity}));
 out.push(theme+' '+v+': '+(r.join(' || ')||'NONE'));const el=p.locator('.burhan-funds-held-indicator:visible').first();if(await el.count())await el.screenshot({path:`../held_${theme}_${v}.png`});}
// icon revert test: toggle theme via menu several times
const res=await p.evaluate(async()=>{const s=t=>new Promise(r=>setTimeout(r,t));for(const m of ['day','night','auto','night']){BURHAN_DESIGN.setMode(m);await s(300);}showTab('home');await s(500);return [...document.querySelectorAll('#burhanLuxuryNav img, .b2-finance-card img')].map(i=>i.src.slice(0,20)).join(',')});
out.push(theme+' icons after switches: '+res);await ctx.close();}
console.log(out.join('\n'));await b.close();})();
