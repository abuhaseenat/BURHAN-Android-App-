// node contrast.js <html> <theme>  -> lists low-contrast text per view
const {chromium}=require('playwright');const {db}=require('./seed.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{localStorage.setItem('burhan_business_build1',d);localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'o@e.com',displayName:'Abu',businessId:'1',role:'staff',permissions:{'pos.write':true,'charging.write':true,'sales.write':true,'products.read':true}};},[JSON.stringify(db),process.argv[3]]);
const p=await ctx.newPage();await p.goto('file://'+process.argv[2]);await p.waitForTimeout(4500);
const res=await p.evaluate(async()=>{const sleep=t=>new Promise(r=>setTimeout(r,t));
const parse=s=>{const m=(s||'').match(/rgba?\(([^)]+)\)/);if(!m)return null;const v=m[1].split(',').map(Number);return [v[0],v[1],v[2],v[3]===undefined?1:v[3]]};
const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const blend=(top,bot)=>[0,1,2].map(i=>top[i]*top[3]+bot[i]*(1-top[3])).concat(1);
function bgOf(el){const stack=[];let e=el;while(e&&e!==document.documentElement){const cs=getComputedStyle(e);let c=parse(cs.backgroundColor);if(cs.backgroundImage!=='none'&&!/url/.test(cs.backgroundImage)){const g=cs.backgroundImage.match(/rgba?\([^)]+\)/g);if(g&&g.length&&cs.webkitBackgroundClip!=='text'&&cs.backgroundClip!=='text'){let cols=g.map(parse);const op=cols.filter(x=>x[3]>=.9);if(op.length)cols=op;c=cols[Math.floor(cols.length/2)];}}
 if(c&&c[3]>0)stack.push(c);if(c&&c[3]>=.95)break;e=e.parentElement;}
 let base=parse(getComputedStyle(document.body).backgroundColor)||[255,255,255,1];base[3]=1;for(let i=stack.length-1;i>=0;i--)base=blend(stack[i],base);return base;}
const out={};const ids=[...document.querySelectorAll('section.view')].map(s=>s.id);
const check=(tag)=>{document.querySelectorAll('body *').forEach(el=>{if(![...el.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim()))return;const r=el.getBoundingClientRect();if(!r.width||!r.height)return;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity===0)return;
 let fg=parse(cs.color);let bg=bgOf(el);if(fg&&fg[3]===0&&(cs.webkitBackgroundClip==='text'||cs.backgroundClip==='text')){const g=(cs.backgroundImage.match(/rgba?\([^)]+\)/g)||[]).map(parse);if(g.length){fg=g[Math.floor(g.length/2)];bg=bgOf(el.parentElement);}}if(!fg)return;const f=blend(fg,bg);const L1=lum(f),L2=lum(bg);const cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
 if(cr<3){const k=tag+' | '+(el.className||el.tagName).toString().slice(0,40)+' | "'+el.textContent.trim().slice(0,28)+'" cr='+cr.toFixed(2)+' fg='+cs.color+' bg='+bg.map(Math.round).slice(0,3);out[k]=1;}});};
for(const id of ids){try{showTab(id)}catch(e){};document.querySelectorAll('section.view').forEach(s=>s.classList.toggle('hidden',s.id!==id));await sleep(300);check(id);
 const sec=document.getElementById(id);for(const bn of [...sec.querySelectorAll('button')].filter(bn=>/tab/i.test(bn.parentElement.className+'')&&bn.offsetParent)){bn.click();await sleep(300);check(id+':'+bn.textContent.trim());}}
if(window.BURHAN_PRODUCT_WIZARD&&window.BURHAN_HOME){try{BURHAN_HOME.product('add');await sleep(500);const st=BURHAN_PRODUCT_WIZARD.state();const w=st.slot[st.cur];if(w){Object.assign(w,{name:'Check',hasVar:true,sizes:['41','42'],colors:['Black'],cost:'100',price:'90',online:true,dirty:true});w.q[JSON.stringify(['black','41'])]=2;for(const s of [1,2,3,4]){w.step=s;BURHAN_PRODUCT_WIZARD.render();await sleep(200);check('wizard:'+s);}}}catch(e){out['wizard error '+e.message]=1;}}
return Object.keys(out);});
console.log(res.length+' low-contrast texts');console.log(res.slice(0,120).join('\n'));await b.close();})();
