// Find CSS selectors that can never match: a class or id they need is not written anywhere in the app's HTML/JS.
const postcss=require('postcss');const fs=require('fs');const path=require('path');
const W=require('path').resolve(__dirname,'../../../www');const mode=process.argv[2]||'report';
const files=fs.readdirSync(W).filter(f=>/\.(js|html)$/.test(f)&&!/bundle/.test(f));
let src='';const htmlNoCss=s=>s.replace(/<style[^>]*>[\s\S]*?<\/style>/g,'');
for(const f of files){const t=fs.readFileSync(path.join(W,f),'utf8');src+=f.endsWith('.html')?htmlNoCss(t):t;src+='\n';}
// dynamic prefixes: 'abc-'+x , `abc-${x}`, "abc-"+
const dyn=new Set();for(const m of src.matchAll(/([A-Za-z][\w-]*-)(?:['"`]\s*\+|\$\{)/g))dyn.add(m[1]);
const known=new Map();const seen=tok=>{if(known.has(tok))return known.get(tok);let ok=src.includes(tok);if(!ok){for(const d of dyn)if(tok.startsWith(d)){ok=true;break;}}known.set(tok,ok);return ok;};
function deadSel(sel){if(/:not\(|:has\(|:is\(|:where\(/.test(sel)){/* only look outside functional pseudos */sel=sel.replace(/:(not|has|is|where)\((?:[^()]|\([^()]*\))*\)/g,'');}
 const toks=[...sel.matchAll(/([.#])(-?[_a-zA-Z][\w-]*)/g)].map(m=>m[2]);
 for(const t of toks){if(/^bz\d$/.test(t))continue;if(!seen(t))return t;}return null;}
let total=0,drop=0;const out={};const deadTok={};
for(const f of [...fs.readdirSync(W).filter(f=>/\.css$/.test(f)).map(f=>path.join(W,f)),path.join(W,'index.html')]){
 let s=fs.readFileSync(f,'utf8');const b0=s.length;let d=0,tr=0;
 const clean=css=>{const root=postcss.parse(css);let ch=false;root.walkRules(r=>{if(r.parent?.type==='atrule'&&/keyframes/.test(r.parent.name))return;const keep=r.selectors.filter(x=>{const t=deadSel(x);if(t){deadTok[t]=(deadTok[t]||0)+1;return false;}return true;});if(keep.length===r.selectors.length)return;ch=true;if(!keep.length){r.remove();d++;}else{r.selectors=keep;tr++;}});
  let again=true;while(again){again=false;root.walkAtRules(at=>{if(at.nodes&&at.nodes.length===0&&!/keyframes|font-face/.test(at.name)){at.remove();ch=true;again=true;}});}return ch?root.toString():null;};
 if(f.endsWith('.html'))s=s.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g,(all,a,css,c)=>{const o=clean(css);return o===null?all:a+o+c;});else{const o=clean(s);if(o!==null)s=o;}
 out[path.basename(f)]={dropped:d,trimmed:tr,saved:b0-s.length};if(mode==='write')fs.writeFileSync(f,s);}
console.log(out);console.log(Object.entries(deadTok).sort((a,b)=>b[1]-a[1]).slice(0,60).map(x=>x.join(':')).join(' '));
