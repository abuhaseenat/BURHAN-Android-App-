const {chromium}=require('playwright');const {db}=require('./seed.js');
const [,,HTML,THEME,SHOT]=process.argv;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{localStorage.setItem('burhan_business_build1',d);localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'o@e.com',displayName:'Abu',businessId:'1',role:'owner',permissions:{}};},[JSON.stringify(db),THEME]);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+HTML);await p.waitForTimeout(4500);
const steps=[['home','#burhanTopHeader button:first-of-type, [aria-label*="menu" i]'],['home','[aria-label*="notif" i], #burhanTopHeader button:last-of-type'],
 ['posOverview','text=Add Daily POS Record'],['chargingOverview','text=Add Charging Record'],['creditOverview','text=Give Credit'],['moneyLent','text=Record a Loan'],['moneyLent','text=Record Repayment'],['expenses','text=New Expense'],['sales','text=New Sale'],['productOverview','text=Manage Product Funds'],['stock','.product-card >> text=Edit'],['stock','.product-card >> text=Restock'],['stock','.product-card >> text=History'],['stock','.product-card >> text=Adjust'],['home','text=Today\'s business performance']];
const all=[];let n=0;
for(const [view,sel] of steps){await p.goto('file://'+HTML);await p.waitForTimeout(3500);await p.evaluate(v=>{try{showTab(v)}catch(e){}},view);await p.waitForTimeout(400);
 const loc=p.locator(sel).first();if(!await loc.count()){all.push('MISSING '+sel);continue}
 try{await loc.click({timeout:2000});}catch(e){all.push('noclick '+sel);continue}
 await p.waitForTimeout(600);if(SHOT)await p.screenshot({path:`${SHOT}/m${n++}.png`});
 const r=await p.evaluate(()=>{const parse=s=>{const m=(s||'').match(/rgba?\(([^)]+)\)/);if(!m)return null;const v=m[1].split(',').map(Number);return [v[0],v[1],v[2],v[3]===undefined?1:v[3]]};
 const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const blend=(t,bo)=>[0,1,2].map(i=>t[i]*t[3]+bo[i]*(1-t[3])).concat(1);
 function bgOf(el){const st=[];let e=el;while(e&&e!==document.documentElement){const cs=getComputedStyle(e);let c=parse(cs.backgroundColor);if(cs.backgroundImage!=='none'&&!/url/.test(cs.backgroundImage)){const g=cs.backgroundImage.match(/rgba?\([^)]+\)/g);if(g)c=parse(g[Math.floor(g.length/2)]);}if(c&&c[3]>0)st.push(c);if(c&&c[3]>=.95)break;e=e.parentElement;}let base=parse(getComputedStyle(document.body).backgroundColor);base[3]=1;for(let i=st.length-1;i>=0;i--)base=blend(st[i],base);return base;}
 const out=[];const fixed=[...document.querySelectorAll('body *')].filter(e=>{const cs=getComputedStyle(e);return (cs.position==='fixed')&&e.offsetWidth>200&&e.offsetHeight>150&&cs.display!=='none'&&cs.visibility!=='hidden'&&!/burhanLuxuryNav|burhanTopHeader/.test(e.id)});
 fixed.forEach(root=>root.querySelectorAll('*').forEach(el=>{if(![...el.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim()))return;const rr=el.getBoundingClientRect();if(!rr.width||rr.bottom<0||rr.top>844)return;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity===0)return;const fg=parse(cs.color);const bg=bgOf(el);const L1=lum(blend(fg,bg)),L2=lum(bg);const cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);if(cr<3)out.push((root.id||root.className).toString().slice(0,25)+' | '+(el.className||el.tagName).toString().slice(0,30)+' "'+el.textContent.trim().slice(0,25)+'" '+cr.toFixed(2)+' fg='+cs.color+' bg='+bg.slice(0,3).map(Math.round))}));
 return {roots:fixed.map(f=>f.id||f.className.toString().slice(0,30)),out};});
 all.push('## '+sel+' roots='+r.roots.join(',')+'\n'+[...new Set(r.out)].slice(0,15).join('\n'));
 await p.keyboard.press('Escape');await p.evaluate(()=>{document.querySelectorAll('[class*="close"],[aria-label*="close" i]').forEach(x=>{if(x.offsetParent)try{x.click()}catch(e){}})});await p.waitForTimeout(300);}
console.log(all.join('\n'));console.log('ERR',errs);await b.close();})();
