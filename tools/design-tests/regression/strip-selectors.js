const postcss=require('postcss');const fs=require('fs');
const [,,file,re,mode]=process.argv;const R=new RegExp(re);let s=fs.readFileSync(file,'utf8');let dropped=0,trimmed=0;const b0=s.length;
function clean(css){const root=postcss.parse(css);let ch=false;
 root.walkRules(r=>{if(r.parent?.type==='atrule'&&/keyframes/.test(r.parent.name))return;const sel=r.selectors;const keep=sel.filter(x=>!R.test(x));if(keep.length===sel.length)return;ch=true;if(!keep.length){r.remove();dropped++;}else{r.selectors=keep;trimmed++;}});
 let again=true;while(again){again=false;root.walkAtRules(at=>{if(at.nodes&&at.nodes.length===0&&!/keyframes|font-face/.test(at.name)){at.remove();ch=true;again=true;}});}
 return ch?root.toString():null;}
if(/\.html$/.test(file))s=s.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g,(all,a,css,c)=>{const o=clean(css);return o===null?all:a+o+c;});
else{const o=clean(s);if(o!==null)s=o;}
if(mode==='write')fs.writeFileSync(file,s);console.log(file,{dropped,trimmed,saved:b0-s.length});
