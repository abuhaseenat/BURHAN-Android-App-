// Cleanup helper: finds (check) or removes (write) the exact extent of listed top-level function declarations
// in index.html inline scripts. Usage: node tools/design-tests/find-dead-functions.js www/index.html '[["name",line],...]' check|write
// Only list a declaration after proving it never runs (tracer run over the simulator tests) and nothing keeps a reference to it.
const acorn=require(process.env.ACORN||'/opt/node-tools/node_modules/acorn');const fs=require('fs');
const [,,FILE,LIST,MODE]=process.argv;const s=fs.readFileSync(FILE,'utf8');
const want=JSON.parse(LIST);// [[name,line],...]
const re=/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;let m;const cuts=[];
const lineOf=i=>s.slice(0,i).split('\n').length;
while((m=re.exec(s))){const code=m[1],base=m.index+m[0].indexOf('>')+1;let ast;
 try{ast=acorn.parse(code,{ecmaVersion:'latest',sourceType:'script',allowReturnOutsideFunction:true});}catch(e){continue;}
 for(const n of ast.body){if(n.type!=='FunctionDeclaration')continue;const st=base+n.start,ln=lineOf(st);
  const w=want.find(([nm,l])=>nm===n.id.name&&l===ln);if(w)cuts.push({name:w[0],line:ln,start:st,end:base+n.end,len:n.end-n.start});}}
console.error(JSON.stringify(cuts.map(c=>[c.name,c.line,c.len])));
if(cuts.length!==want.length){console.error('MISSING',want.filter(w=>!cuts.find(c=>c.name===w[0]&&c.line===w[1])));process.exit(1);}
if(MODE==='write'){let out=s;cuts.sort((a,b)=>b.start-a.start).forEach(c=>{out=out.slice(0,c.start)+out.slice(c.end);});fs.writeFileSync(FILE,out);console.error('removed',cuts.reduce((a,c)=>a+c.len,0),'bytes');}
