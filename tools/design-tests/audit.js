// Journey audit: every view, owner and staff, layout problems + click every visible button.
const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,ROLE,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db}=require('./seed.js');
const ACC=ROLE==='staff'?{userId:'u2',email:'s@e.com',displayName:'Musa',businessId:'11111111-1111-4111-8111-111111111111',role:'staff',permissions:{'pos.read':true,'pos.write':true,'charging.read':true,'charging.write':true,'sales.create':true,'products.read':true,'sales.read':true,'expenses.read':true,'expenses.write':true,'debts.read':true}}:{userId:'u1',email:'o@e.com',displayName:'Abu Haseenat',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:Number(process.env.VW||390),height:800}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t,a])=>{localStorage.setItem('burhan_business_build1',d);localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS=a;window.open=()=>null;},[JSON.stringify(db),THEME||'night',ACC]);
const p=await ctx.newPage();const errs=[];const cons=[];
p.on('pageerror',e=>errs.push(cur+': '+e.message.slice(0,200)));
p.on('console',m=>{if(m.type()==='error'&&!/net::|Failed to load|supabase|ERR_/.test(m.text()))cons.push(cur+': '+m.text().slice(0,200));});
p.on('dialog',d=>d.dismiss().catch(()=>{}));
let cur='load';
await p.goto('file://'+HTML);await p.waitForTimeout(4500);
const views=await p.evaluate(()=>[...document.querySelectorAll('section.view')].map(s=>s.id).filter(Boolean));
const go=async id=>{await p.evaluate(id=>{document.querySelectorAll('.bzk-back,.bzd-back,.lux-record-modal,.burhan-dialog-backdrop').forEach(x=>x.remove());try{(window.BURHAN_LUX?.go||window.showTab)(id)}catch(e){};window.scrollTo(0,0);},id);await p.waitForTimeout(600);};
const layout=()=>p.evaluate(()=>{const out=[];const W=innerWidth;
 if(document.documentElement.scrollWidth>W+1)out.push('page wider than screen: '+document.documentElement.scrollWidth);
 const vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&e.offsetParent!==null;};
 for(const e of document.querySelectorAll('body *')){if(e.closest('section.view.hidden,[hidden],template'))continue;if(!vis(e))continue;const r=e.getBoundingClientRect();
  if(r.right>W+2&&!e.closest('[style*="overflow"],.bz3-scroll,.bzr-tabs,.lux-tabs,[class*="scroll"],[class*="chips"],[class*="tabs"]')){
   let a=e.parentElement,clip=false;while(a){const s=getComputedStyle(a);if(/(auto|scroll|hidden)/.test(s.overflowX)){clip=true;break;}a=a.parentElement;}
   if(!clip)out.push('off right: '+e.tagName+'.'+String(e.className).slice(0,40)+' "'+(e.innerText||'').slice(0,30)+'"');}
  if((e.tagName==='BUTTON'||e.getAttribute('role')==='button')&&r.height<28&&r.width<28)out.push('tiny tap: '+String(e.className).slice(0,30)+' "'+(e.innerText||e.getAttribute('aria-label')||'').slice(0,20)+'" '+Math.round(r.width)+'x'+Math.round(r.height));
  if(e.children.length===0&&e.innerText&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow==='hidden'&&getComputedStyle(e).textOverflow!=='ellipsis')out.push('cut text: "'+e.innerText.slice(0,40)+'"');
  if(e.children.length===0&&/undefined|NaN|\[object|null ?₦|₦ ?NaN|Invalid Date/.test(e.innerText||''))out.push('bad text: "'+e.innerText.slice(0,60)+'"');
 }
 return [...new Set(out)].slice(0,15);});
const report={};let clicks=0;
for(const id of views){
 cur=id;await go(id);
 const hidden=await p.evaluate(id=>document.getElementById(id).classList.contains('hidden'),id);
 if(hidden){await p.evaluate(id=>{const m={bzMoney:'money',bzSale:'sell',bzBiz:'biz',bzOrders:'orders'}[id];const b=document.querySelector(`[data-nav="${m}"],[data-tab="${m}"],[data-bzn="${m}"]`);b&&b.click();if(id==='bzBiz')window.BURHAN_MENU?.openBiz?.();if(id==='bzOrders')window.BURHAN_STORE?.openOrders?.('Pending');},id);await p.waitForTimeout(700);}
 const hidden2=await p.evaluate(id=>document.getElementById(id).classList.contains('hidden'),id);
 if(hidden2){report[id]=['(not reachable for '+ROLE+')'];continue;}
 report[id]=await layout();
 // click every visible button in this view (not destructive ones)
 const n=await p.evaluate(id=>{const v=document.getElementById(id);const bs=[...v.querySelectorAll('button,[role=button],a[href^="#"]')].filter(b=>b.offsetParent&&!b.disabled);bs.forEach((b,i)=>b.dataset.auditI=i);return bs.length;},id);
 console.log('view',id,n);
 for(let i=0;i<Math.min(n,45);i++){
  const txt=await p.evaluate(([id,i])=>{const v=document.getElementById(id);const bs=[...v.querySelectorAll('button,[role=button],a[href^="#"]')].filter(b=>b.offsetParent&&!b.disabled);document.querySelectorAll('[data-audit-i]').forEach(x=>delete x.dataset.auditI);const b=bs[i];if(b)b.dataset.auditI=i;if(!b||!b.offsetParent)return null;const t=(b.innerText||b.getAttribute('aria-label')||'').trim().slice(0,40);if(/delete|remove|clear|reset|restore|sign out|log ?out|wipe|erase|switch business|leave/i.test(t)||b.type==='submit')return null;return t||'(icon)';},[id,i]);
if(txt===null)continue;cur=id+' > '+txt;
  await p.evaluate(([id,i])=>{const b=document.querySelector(`#${id} [data-audit-i="${i}"]`);b&&b.click();},[id,i]);
  await p.waitForTimeout(350);
  const lay=await layout();lay.forEach(x=>report[id].push('['+txt+'] '+x));
  await p.keyboard.press('Escape').catch(()=>{});
  // if navigation moved away, come back
  await p.waitForTimeout(150);const still=await p.evaluate(id=>!document.getElementById(id).classList.contains('hidden'),id);clicks++;
  await p.evaluate(()=>{document.querySelectorAll('.bzk-back,.bzd-back,.lux-record-modal,.burhan-dialog-backdrop,.modal.show,.modal.open').forEach(x=>x.remove());});
  if(!still){await go(id);await p.evaluate(id=>{const v=document.getElementById(id);const bs=[...v.querySelectorAll('button,[role=button],a[href^="#"]')].filter(b=>b.offsetParent&&!b.disabled);bs.forEach((b,i)=>b.dataset.auditI=i);},id);}
 }
}
for(const [k,v] of Object.entries(report))if(v.length)console.log('##',k,'\n  '+[...new Set(v)].join('\n  '));
console.log('CLICKS',clicks);console.log('PAGEERRORS',JSON.stringify([...new Set(errs)],null,1));
console.log('CONSOLE',JSON.stringify([...new Set(cons)].slice(0,40),null,1));
await b.close();})();
