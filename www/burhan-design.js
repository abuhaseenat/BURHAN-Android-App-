/* BURHAN Design Layer v1 (Stage 1)
 * One clean layer on top of the existing app. It changes appearance only:
 *  - Night / Day / Auto theme (saved in localStorage 'burhan_theme_mode').
 *  - Re-maps every colour used by the existing stylesheets to the BURHAN palette.
 *  - Replaces the 3D picture icons and menu symbols with the BURHAN icon set.
 *  - Display fixes: readable dates, "−₦3,000" for negative money.
 * No business data, calculation or function is changed.
 */
(function(){
 'use strict';
 if(window.BURHAN_DESIGN)return;
 const KEY='burhan_theme_mode';
 const root=document.documentElement;

 /* ---------- Palette ---------- */
 const PAL={
  night:{bg:'#0B1622',bar:'#0E1C29',card:'#122233',card2:'#172A3D',card3:'#1E3449',line:[255,255,255,.08],lineStrong:[255,255,255,.14],
   text:'#EEF3F7',text2:'#C7D3DD',muted:'#8EA2B5',action:'#C27A22',actionInk:'#FFFFFF',gold:'#F2C25B',goldDeep:'#E0A93A',gain:'#3BCB8B',loss:'#F26D6D',info:'#5DB8E3',purple:'#B48CF2',shadow:[0,0,0,1]},
  day:{bg:'#F2F4F7',bar:'#FFFFFF',card:'#FFFFFF',card2:'#F5F7FA',card3:'#E8EDF2',line:[14,33,51,.10],lineStrong:[14,33,51,.18],
   text:'#0E2133',text2:'#2C4256',muted:'#5D7286',action:'#BC671B',actionInk:'#FFFFFF',gold:'#A9680C',goldDeep:'#8F5807',gain:'#178A55',loss:'#CF3E3E',info:'#1B71A5',purple:'#7A4FCF',shadow:[14,33,51,.35]}
 };

 /* ---------- Theme mode ---------- */
 function mode(){const m=localStorage.getItem(KEY);return m==='day'||m==='night'||m==='auto'?m:'night';}
 function resolved(m){m=m||mode();if(m!=='auto')return m;const h=new Date().getHours();return h>=6&&h<18?'day':'night';}
 let current=null;
 function apply(force){
  const t=resolved();
  if(t===current&&!force)return;
  current=t;
  root.setAttribute('data-bz-theme',t);
  root.setAttribute('data-bz-mode',mode());
  root.style.colorScheme=t==='day'?'light':'dark';
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',PAL[t].bar);
  remapAll();
  refreshMenuSwitch();
 }
 function setMode(m){localStorage.setItem(KEY,m);apply(true);}
 setInterval(()=>{if(mode()==='auto')apply(false);},60000);

 /* ---------- Colour helpers ---------- */
 const NAMED={white:[255,255,255,1],black:[0,0,0,1],transparent:[0,0,0,0]};
 function hex(h){h=h.replace('#','');if(h.length===3||h.length===4)h=h.split('').map(c=>c+c).join('');const n=parseInt(h.slice(0,6),16);return [n>>16&255,n>>8&255,n&255,h.length===8?parseInt(h.slice(6),16)/255:1];}
 function hexToArr(h){return hex(h);}
 function hsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;}return [h,s,l];}
 function css(a){const al=Math.round(a[3]*1000)/1000;return al>=1?`rgb(${a[0]}, ${a[1]}, ${a[2]})`:`rgba(${a[0]}, ${a[1]}, ${a[2]}, ${al})`;}
 function withAlpha(c,a){const x=Array.isArray(c)?c.slice():hexToArr(c);x[3]=Math.max(0,Math.min(1,a));return css(x);}
 function tone(c,alpha){const x=Array.isArray(c)?c.slice(0,3):hexToArr(c).slice(0,3);return css([...x,alpha]);}

 /* Classify one colour by the property it is used for, then return the palette colour. */
 function mapColor(arr,prop,ctx){
  const [r,g,b,a]=arr;if(a===0)return null;
  const P=PAL[current];const [h,s,l]=hsl(r,g,b);
  const isBg=/background|^--.*(bg|panel|surface)/.test(prop),isBorder=/border|outline/.test(prop),isText=prop==='color'||/^--.*(text|muted)/.test(prop)||prop==='fill'||prop==='-webkit-text-fill-color';
  const day=current==='day';
  // pure black shadows / overlays
  if(r<12&&g<12&&b<12){if(/shadow/.test(prop))return day?tone(P.shadow,Math.min(.18,a*.35)):null;if(isBg&&a<1)return day?tone([14,33,51],a*.45):null;}
  // white overlays (glass) used as subtle surfaces / lines
  if(l>.82&&a<.5&&s<.6){if(!day)return null;return tone([14,33,51],Math.min(.12,a*1.1));}
  const warm=(h<60||h>=330),teal=h>=160&&h<200,blue=h>=200&&h<250,green=h>=95&&h<160,purple=h>=250&&h<330,red=h>=330||h<14,orange=h>=14&&h<34,gold=h>=34&&h<60;
  // dark colours = surfaces
  if(l<.30){
   if(s>.35&&(warm||green||purple||red)&&l>.12){ // dark tinted accent tiles
    const acc=red?P.loss:orange?P.action:gold?P.gold:green?P.gain:P.purple;
    if(isText||isBorder){ if(isBorder)return tone(acc,day?.45:.5); return day?(ctx&&ctx.accentBg?null:css(hexToArr(acc))):(ctx&&ctx.accentBg?null:css(hexToArr(acc))); }
    return day?tone(acc,.12):tone(acc,.16);
   }
   if(isText){ if(!day&&(blue||teal)&&s>.15&&!(ctx&&ctx.accentBg))return P.text; return null; } // navy 'light-theme' text becomes light at night; dark text on gold buttons keeps its contrast
   if(isBorder)return css([...(P.line.slice(0,3)),P.line[3]*(a<1?1:1.2)]);
   const lvl=l<.085?'bg':l<.15?'card':l<.21?'card2':'card3';
   if(day){const m={bg:P.bg,card:P.card,card2:P.card,card3:P.card3};return a<1?withAlpha(m[lvl],Math.max(a,.9)):m[lvl];}
   return a<1?withAlpha(P[lvl],a):P[lvl];
  }
  // light colours
  if(l>.70){
   if(isBg){
    if(day||a<.5||(ctx&&ctx.knob))return null;
    if(s>.5&&(gold||orange)&&l<.86)return null; // bright gold/orange fills (buttons) stay
    if(l>.86){ if(s>.35){const acc=red?P.loss:orange?P.action:gold?P.gold:green?P.gain:teal||blue?P.info:P.purple;return tone(acc,.16);} return P.card2; }
    return null; }
   if(isBorder){ if(s>.5&&(gold||orange))return tone(P.action,a); return css([...(P.lineStrong.slice(0,3)),P.lineStrong[3]]);}
   if(ctx&&ctx.accentBg)return null; // text on a coloured button stays as designed
   if(s>.55&&!blue&&!teal){ // light accent text
    if(gold||orange)return P.gold; if(green)return P.gain; if(red)return P.loss; if(purple)return P.purple;
   }
   if(teal&&s>.55)return P.info;
   return l>.9?P.text:l>.8?P.text2:P.muted;
  }
  // mid tones
  if(teal&&s>.4){ if(isBorder)return css([...(P.lineStrong.slice(0,3)),Math.min(.3,P.lineStrong[3]*(a+.4))]); if(isBg)return tone(P.info,day?.14:Math.min(.9,a)); return P.info;}
  if((blue||teal)&&s<=.55){ if(isBorder)return css([...(P.line.slice(0,3)),P.line[3]*1.4]); if(isBg)return day?P.card3:P.card3; return P.muted;}
  if(gold){ if(isBg)return tone(P.action,a); if(isBorder)return tone(P.action,Math.min(1,a)); return P.gold;}
  if(orange){ if(isBg||isBorder)return tone(P.action,a); return P.action;}
  if(green)return isBorder?tone(P.gain,a*.6):isBg&&a<1?tone(P.gain,a):P.gain;
  if(red)return isBorder?tone(P.loss,a*.6):isBg&&a<1?tone(P.loss,a):P.loss;
  if(purple)return isBorder?tone(P.purple,a*.6):P.purple;
  if(blue)return isBorder?tone(P.info,a*.6):P.info;
  return null;
 }

 const COLOR_RE=/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(white|black)\b/g;
 function parse(tok){
  if(tok[0]==='#')return hex(tok);
  if(NAMED[tok])return NAMED[tok].slice();
  const n=tok.match(/[\d.]+%?/g)||[];if(n.length<3)return null;
  const v=n.map(x=>x.endsWith('%')?parseFloat(x)/100*(n.indexOf(x)===3?1:255):parseFloat(x));
  return [v[0],v[1],v[2],v[3]===undefined?1:v[3]];
 }
 function keepAlpha(m,a){if(a>=1||!m)return m;if(m[0]==='#')return withAlpha(m,a);const c=parse(m);if(c&&c[3]>=1){c[3]=a;return css(c);}return m;}
 function neutralShadow(val){
  // Coloured glows become soft neutral shadows; inset accent bars keep their (mapped) colour.
  return splitTop(val).map(part=>{if(/inset/.test(part))return part.replace(COLOR_RE,tok=>{const c=parse(tok);if(!c)return tok;return keepAlpha(mapColor(c,'border-color',{}),c[3])||tok;});
   const c=(part.match(COLOR_RE)||[]).map(parse).filter(Boolean)[0];if(!c)return part;
   const a=current==='day'?Math.min(.08,c[3]*.25):Math.min(.32,c[3]*.6);
   return part.replace(COLOR_RE,()=>current==='day'?`rgba(14, 33, 51, ${a.toFixed(3)})`:`rgba(0, 0, 0, ${a.toFixed(3)})`);}).join(', ');
 }
 function splitTop(v){const out=[];let d=0,cur='';for(const ch of v){if(ch==='(')d++;if(ch===')')d--;if(ch===','&&d===0){out.push(cur.trim());cur='';}else cur+=ch;}if(cur.trim())out.push(cur.trim());return out;}
 function mapValue(val,prop,ctx){
  if(!val||!/#|rgb|white|black/.test(val))return val;
  if(/url\(/.test(val))return val;
  if(prop==='box-shadow')return neutralShadow(val);
  let changed=false;
  const out=val.replace(COLOR_RE,tok=>{const c=parse(tok);if(!c)return tok;const m=keepAlpha(mapColor(c,prop,ctx),c[3]);if(!m)return tok;changed=true;return m;});
  if(!changed)return val;
  // Day: flatten surface gradients to clean white cards. Night keeps the depth (navy fades) for a richer look.
  if(/gradient\(/.test(out)&&/background/.test(prop)){
   const cols=(out.match(COLOR_RE)||[]).map(parse).filter(Boolean);
   if(current==='day'&&cols.length&&cols.every(c=>hsl(c[0],c[1],c[2])[2]<.3||current==='day'&&hsl(c[0],c[1],c[2])[2]>.85)&&!/radial/.test(val)){const flat=css(cols[Math.floor(cols.length/2)]);return prop==='background-image'?'linear-gradient('+flat+','+flat+')':flat;}
   const orig=(val.match(COLOR_RE)||[]).map(parse).filter(Boolean).filter(c=>c[3]>.5);
   if(orig.length>1&&orig.every(c=>{const [h,s2,l2]=hsl(c[0],c[1],c[2]);return s2>.5&&l2>.35&&l2<.78&&(h<60||h>=345);}))return current==='day'?'linear-gradient(180deg, #D4802C 0%, #BC671B 100%)':'linear-gradient(100deg, #9C5B17 0%, #C27D25 50%, #85501A 100%)';
  }
  return out;
 }

 /* ---------- Stylesheet remapping (reversible) ---------- */
 const ORIG=new WeakMap();
 const PROPS=/^(color|background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|text-shadow|fill|stroke|caret-color|accent-color|-webkit-text-fill-color|--.+)$/;
 function ruleAccent(o){const bg=[o['background-color'],o['background-image'],o['background']].filter(Boolean).map(x=>x[0]).join(' ');if(!bg)return false;const cols=(bg.match(COLOR_RE)||[]).map(parse).filter(Boolean);return cols.some(c=>{const [h,s,l]=hsl(c[0],c[1],c[2]);return s>.45&&l>.32&&l<.75&&c[3]>.6&&!(h>=160&&h<250);});}
 function remapStyle(st,store,sel){
  let o=store.get(st);
  if(!o){o={};for(let i=0;i<st.length;i++){const p=st[i];if(PROPS.test(p)){const v=st.getPropertyValue(p);if(/#|rgb|white|black/.test(v))o[p]=[v,st.getPropertyPriority(p)];}}store.set(st,o);}
  const ctx={accentBg:ruleAccent(o),knob:/::?(before|after)|knob|thumb/i.test(sel||'')};
  for(const p in o){const [v,pr]=o[p];let nv=current==='night-original'?v:mapValue(v,p,ctx);
   if(p==='text-shadow'&&!/^none$/.test(v))nv='none';
   if(nv!==st.getPropertyValue(p))st.setProperty(p,nv,pr);}
 }
 function walkRules(rules){for(const r of rules){if(r.style&&r.selectorText!==undefined){if(!/\bbz-keep\b/.test(r.selectorText))remapStyle(r.style,ORIG,r.selectorText);}else if(r.cssRules&&!(r instanceof CSSImportRule))walkRules(r.cssRules);}}
 function remapSheets(){for(const sh of document.styleSheets){const n=sh.ownerNode;if(n&&(n.id==='burhan-design-css'||n.dataset&&n.dataset.bzSkip!==undefined))continue;let rules;try{rules=sh.cssRules}catch(e){continue}if(rules)walkRules(rules);}}
 const INLINE=new WeakMap();
 function remapInline(scope){(scope.querySelectorAll?scope.querySelectorAll('[style]'):[]).forEach(el=>{if(el.closest('svg')&&el.tagName!=='svg')return;remapStyle(el.style,INLINE);});if(scope.getAttribute&&scope.getAttribute('style'))remapStyle(scope.style,INLINE);}
 function remapAll(){if(!current)return;remapSheets();remapInline(document.body||document.documentElement);}

 /* ---------- Icons ---------- */
 const LABEL_ICON=[[/^dashboard|^home$/i,'dashboard'],[/^pos/i,'pos'],[/^charging/i,'charging'],[/^product|shoe/i,'products'],[/^lending|money lent/i,'lending'],[/^more$/i,'more'],[/^inventory|view stock/i,'inventory'],[/^reports?/i,'reports'],[/^expenses?/i,'expenses'],[/^credit/i,'credit'],[/^history/i,'history'],[/^new sale|record sale/i,'sale'],[/^add product/i,'inventory']];
 function iconFor(text){text=(text||'').trim();for(const [re,k] of LABEL_ICON)if(re.test(text))return k;return null;}
 function swapIcons(scope){
  if(!window.BURHAN_ICONS)return;
  const root=scope.querySelectorAll?scope:document;const SEL='img[src^="data:image/webp"],img[src^="data:image/png"]';
  const imgs=[...root.querySelectorAll(SEL)];if(root.matches&&root.matches(SEL))imgs.push(root);
  imgs.forEach(img=>{
   if(img.classList.contains('brand-logo')||img.closest('.product-photo,.photo-wrap,.burhan-photo-slot,[class*=photo],[class*=logo],.bos-brand-mark,.receipt,[id*=receipt i]'))return;
   const w=img.naturalWidth||img.width;if(img.dataset.bzIcon)return;
   const host=img.closest('button,a,[role=button],article,.b2-finance-card,.b2-quick-action,.burhan-icon-tile,.lux-nav-icon')||img.parentElement;
   let label=host?(host.innerText||host.getAttribute('aria-label')||''):'';
   if(img.closest('.lux-nav-icon'))label=(img.closest('button')||host).innerText;
   const key=iconFor(label.split('\n').map(s=>s.trim()).filter(Boolean)[0]||label);
   if(!key)return;
   const nav=!!img.closest('#burhanLuxuryNav');
   img.dataset.bzIcon=key;img.src=window.BURHAN_ICONS.uri(key,{tile:!nav});img.removeAttribute('srcset');img.classList.add('bz-icon');
  });
  // page header icons (POS, Charging, Product, Credit pages)
  (scope.querySelectorAll?scope:document).querySelectorAll('.lux-module-icon').forEach(box=>{
   if(box.dataset.bzIcon)return;const head=box.closest('.lux-module-head')||box.parentElement;const t=(head&&head.querySelector('h1,h2,h3')?.textContent||'').trim();
   const key=iconFor(t);if(!key)return;box.dataset.bzIcon=key;box.innerHTML=window.BURHAN_ICONS.svg(key,{tile:false});box.classList.add('bz-module-icon');
  });
  // text-symbol icons in the side menu
  (scope.querySelectorAll?scope:document).querySelectorAll('.burhan-menu-entry-icon').forEach(sp=>{
   if(sp.dataset.bzIcon)return;const t=(sp.closest('.burhan-menu-entry')?.querySelector('b')?.textContent||'').toLowerCase();
   const key=/receipt/.test(t)?'receipt':/staff/.test(t)?'staff':/account|user/.test(t)?'user':/backup/.test(t)?'backup':/storage/.test(t)?'storage':/website|cloud/.test(t)?'cloud':/appearance|theme/.test(t)?'sun':null;
   if(!key)return;sp.dataset.bzIcon=key;sp.innerHTML=`<img class="bz-icon" alt="" src="${window.BURHAN_ICONS.uri(key)}">`;
  });
 }

 /* ---------- Display text fixes ---------- */
 const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 function niceDate(y,m,d){return `${+d} ${MON[+m-1]} ${y}`;}
 function niceTime(H,M){H=+H;const ap=H>=12?'PM':'AM';const h=H%12||12;return `${h}:${M} ${ap}`;}
 function fixText(t){
  let s=t;
  // ISO timestamps: 2026-12-13T11:20:33.205Z -> 13 Dec 2026, 12:20 PM (local)
  s=s.replace(/\b(20\d\d)-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:?\d\d)?\b/g,(m,y,mo,d,H,Mi,z)=>{if(z){const dt=new Date(m);if(!isNaN(dt))return `${niceDate(dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),dt.getDate())}, ${niceTime(dt.getHours(),String(dt.getMinutes()).padStart(2,'0'))}`;}return `${niceDate(y,mo,d)}, ${niceTime(H,Mi)}`;});
  // US style: 12/13/2026, 9:23:33 PM -> 13 Dec 2026, 9:23 PM
  s=s.replace(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)(?:,\s*(\d{1,2}):(\d\d)(?::\d\d)?\s*([AP]M))?/g,(m,mo,d,y,H,Mi,ap)=>niceDate(y,String(mo).padStart(2,'0'),d)+(H?`, ${H}:${Mi} ${ap}`:''));
  // Plain ISO dates: 2026-11-26 -> 26 Nov 2026
  s=s.replace(/\b(20\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b(?!T)/g,(m,y,mo,d)=>niceDate(y,mo,d));
  // Money: ₦-3,000 / N-3,000 -> −₦3,000
  s=s.replace(/(^|[^\w])[₦N]\s?-(\d)/g,'$1−₦$2');
  return s;
 }
 const SKIP_TEXT='SCRIPT,STYLE,TEXTAREA,INPUT,OPTION,SELECT,CODE,PRE';
 function fixTexts(scope){
  const w=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentElement;if(!p||p.closest(SKIP_TEXT)||p.isContentEditable||p.closest('[data-bz-raw],.receipt-raw'))return NodeFilter.FILTER_REJECT;return /\d/.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
  const list=[];while(w.nextNode())list.push(w.currentNode);
  list.forEach(n=>{const v=fixText(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v;});
 }
 // Wrap money() so newly rendered negatives read "−₦3,000".
 function wrapMoney(){
  if(typeof window.money!=='function'||window.money.__bz)return;
  const orig=window.money;const f=function(n){const v=Number(n||0);if(v<0)return '−'+orig(Math.abs(v));return orig(n);};f.__bz=true;f.__orig=orig;window.money=f;
 }

 /* ---------- Menu: Appearance switch ---------- */
 function refreshMenuSwitch(){document.querySelectorAll('.bz-theme-switch button').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode()));}
 function addMenuSwitch(){
  const grid=document.getElementById('burhanTopMenuGrid');if(!grid||grid.querySelector('.bz-theme-block'))return;
  const I=window.BURHAN_ICONS;const ic=k=>I?`<img class="bz-icon" alt="" src="${I.uri(k,{tile:false})}">`:'';
  const block=document.createElement('div');block.className='bz-theme-block';
  block.innerHTML=`<div class="burhan-menu-section">APPEARANCE</div><div class="bz-theme-switch" role="radiogroup" aria-label="App colour mode">
   <button type="button" data-mode="day" role="radio">${ic('sun')}<span>Day</span></button>
   <button type="button" data-mode="night" role="radio">${ic('moon')}<span>Night</span></button>
   <button type="button" data-mode="auto" role="radio">${ic('auto')}<span>Auto</span></button></div>
   <p class="bz-theme-note">Auto uses Day from 6 am to 6 pm.</p>`;
  block.addEventListener('click',e=>{const b=e.target.closest('button[data-mode]');if(!b)return;e.preventDefault();e.stopPropagation();setMode(b.dataset.mode);});
  grid.insertBefore(block,grid.firstChild);
  refreshMenuSwitch();
 }

 /* ---------- Keep the design stylesheet last ---------- */
 function keepLast(){const l=document.getElementById('burhan-design-css');if(l&&l.parentNode&&document.body&&document.body.lastElementChild!==l){const after=[...document.querySelectorAll('style,link[rel=stylesheet]')].pop();if(after!==l)document.body.appendChild(l);}}

 /* ---------- Observe re-renders ---------- */
 let pending=null,pendingNodes=new Set(),sheetDirty=false;
 function flush(){
  pending=null;wrapMoney();
  if(sheetDirty){sheetDirty=false;keepLast();remapSheets();}
  pendingNodes.forEach(n=>{if(!n.isConnected)return;if(n.nodeType===1){remapInline(n);swapIcons(n);fixTexts(n);}else if(n.nodeType===3&&n.parentElement){fixTexts(n.parentElement);}});
  pendingNodes.clear();addMenuSwitch();
 }
 const mo=new MutationObserver(muts=>{
  for(const m of muts){
   if(m.type==='childList'){m.addedNodes.forEach(n=>{if(n.nodeName==='STYLE'||n.nodeName==='LINK')sheetDirty=true;else pendingNodes.add(n);});}
   else if(m.type==='characterData'){pendingNodes.add(m.target);}
   else if(m.type==='attributes'){if(m.attributeName==='src'&&m.target.dataset&&m.target.dataset.bzIcon&&!/^data:image\/svg/.test(m.target.src)){delete m.target.dataset.bzIcon;}pendingNodes.add(m.target);}
  }
  if(!pending)pending=requestAnimationFrame(flush);
 });

 function start(){
  apply(true);wrapMoney();swapIcons(document);fixTexts(document.body);addMenuSwitch();keepLast();
  mo.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['style','src']});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&mode()==='auto')apply(false);});
 }
 window.BURHAN_DESIGN={setMode,mode,resolved:()=>current,refresh:()=>{remapAll();swapIcons(document);fixTexts(document.body);},fixText};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
