const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db}=require('./seed.js');
const D=JSON.parse(JSON.stringify(db));const pad=x=>String(x).padStart(2,'0');const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const now=new Date();D.posRecords=[];D.chargingRecords=[];
for(let i=0;i<7;i++){const d=new Date(now);d.setDate(d.getDate()-i);const k=ymd(d);
 if(i!==3)D.posRecords.push({id:'p'+i,date:k,opening:50000,added:0,withdrawn:0,closing:50000+(i%3===1?-1200:2500+i*400)});
 D.chargingRecords.push({id:'c'+i,date:k,income:1500+i*300,amount:1500+i*300});}
const db2=JSON.stringify(D);
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({reducedMotion:process.env.RM||'no-preference',viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abu Haseenat',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};},[db2,THEME||'']);

const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));
await p.goto('file://'+HTML);await p.waitForTimeout(4500);
for(const id of ['posOverview','chargingOverview','productOverview']){
 await p.evaluate(id=>window.BURHAN_LUX?.go?.(id),id);await p.waitForTimeout(1500);
 const el=await p.$(`#${id} .bzr-chart`)||(id==='productOverview'?await p.$('#bz3Pr .bzr-chart'):null);console.log(id,'chart',!!el, await p.evaluate(id=>(document.querySelector(`#${id} .bz3-chartsum`)||document.querySelector('#bz3Pr .bz3-chartsum'))?.innerText.replace(/\n/g,' '),id));
 if(el){const bb=await el.boundingBox();await el.evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-300));await p.waitForTimeout(900);const bb2=await el.boundingBox();console.log(' hit',await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e?e.tagName+'.'+e.className?.baseVal+e.className+' in '+(e.closest('.bzr-chart')?'chart':'no')+' '+(e.closest('section.view')?.id):'none'},[bb2.x+bb2.width*0.8,bb2.y+bb2.height*0.6]), await p.evaluate(id=>[...document.querySelectorAll('section.view:not(.hidden)')].map(s=>s.id).join(','),id));await p.mouse.click(bb2.x+bb2.width*0.8,bb2.y+bb2.height*0.6);await p.waitForTimeout(300);
  console.log(' tip:',await p.evaluate(id=>document.querySelector(`.bzr-tip:not([hidden])`)?.innerText.replace(/\n/g,' | '),id));
  await p.waitForTimeout(1500);await p.screenshot({path:`${OUT}/${id}.png`});console.log(await p.evaluate(id=>{const sec=document.querySelector(`#${id} .bzr-chart,#bz3Pr .bzr-chart`).closest('.bz3-card');return [...sec.children].map(c=>c.className+':'+Math.round(c.getBoundingClientRect().top)+'/'+getComputedStyle(c).opacity+getComputedStyle(c).visibility+':'+getComputedStyle(c).display).join(' | ')+' HEAD '+['position','top','transform','marginTop','order'].map(k=>getComputedStyle(sec.children[0])[k]).join(',')+' CARD '+['display','flexDirection','position','transform','overflow','gridTemplateRows'].map(k=>getComputedStyle(sec)[k]).join(',')+' card top '+Math.round(sec.getBoundingClientRect().top)+' '+getComputedStyle(sec).minHeight+' pad '+getComputedStyle(sec).padding},id));
}
}
// reports tabs
for(const t of ['overview','sales','service','expenses','profit']){
 await p.evaluate(t=>{window.showTab?.('summary');window.BURHAN_REPORTS_V4.open(t);},t);await p.waitForTimeout(80);
 const n=await p.evaluate(()=>({anim:document.getAnimations().filter(a=>a.animationName?.startsWith('bzc')).length,charts:document.querySelectorAll('#bzRep .bzr-chart').length,bars:document.querySelectorAll('#bzRep .bar').length,lines:document.querySelectorAll('#bzRep .ln').length,donut:document.querySelectorAll('#bzRep .dn').length}));
 console.log('reports',t,JSON.stringify(n));
 const c=await p.$('#bzRep .bzr-chart');if(c){await c.evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-300));await p.waitForTimeout(900);const bb=await c.boundingBox();await p.mouse.click(bb.x+bb.width*0.5,bb.y+bb.height*0.5);await p.waitForTimeout(200);console.log('  tip:',await p.evaluate(()=>document.querySelector('#bzRep .bzr-tip:not([hidden])')?.innerText.replace(/\n/g,' | ')));}
 await p.screenshot({path:`${OUT}/rep-${t}.png`,fullPage:true});
}
console.log('errors',errs.slice(0,10));await b.close();})();
