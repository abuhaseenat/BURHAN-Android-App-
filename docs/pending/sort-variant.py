# Sorting into a product you have: add a new colour / size there too.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
F = 'www/burhan-trip.js'
sub(F, "sum=vars?vars.reduce((a,v)=>a+Math.round(n(st.q[v.id])),0):n(i.qty);", "sum=vars?vars.reduce((a,v)=>a+Math.round(n(st.q[v.id])),0)+newSum(st):n(i.qty);")
sub(F, """placeholder="0"></label>`).join('')}</div>`:`<p class="bzmk-sub">""", """placeholder="0"></label>`).join('')}</div>
     ${(st.nv||[]).map((r,k)=>`<div class="bzmk-vars">${[['color','New colour','Red'],['size','New size','42'],['qty','How many','0']].map(([f,t,ph])=>`<label><span>${t}</span><input ${f==='color'?'':'inputmode="numeric" '}autocomplete="off" data-nv="${k}" data-k="${f}" value="${esc(r[f]||'')}" placeholder="${ph}"></label>`).join('')}</div>`).join('')}
     <div class="bzmk-acts"><button type="button" data-m="addVar">+ New colour or size</button></div>`:`<p class="bzmk-sub">""")
sub(F, " async function doRestock(btn){", """ const newSum=st=>(st?.nv||[]).reduce((a,r)=>a+Math.round(n(r.qty)),0);
 async function doRestock(btn){""")
sub(F, """  if(vars){const parts=vars.map(v=>[v,Math.round(n(sortSt.q[v.id]))]).filter(([,q])=>q>0);const sum=""", """  const fresh=[];
  if(vars){const parts=vars.map(v=>[v,Math.round(n(sortSt.q[v.id]))]).filter(([,q])=>q>0);
   for(const r of sortSt.nv||[]){const color=String(r.color||'').trim(),size=String(r.size||'').trim(),q=Math.round(n(r.qty));if(!(q>0))continue;
    if(!color&&!size)return toast('Type the new colour or size.');
    const same=v=>low(v.color||'')===low(color)&&low(v.size||'')===low(size);
    const old=vars.find(same)||fresh.find(same);
    const v=old||{id:window.uid?window.uid():Date.now().toString(36)+Math.random().toString(36).slice(2,7),color,size,qty:0};
    if(!old)fresh.push(v);
    const at=parts.find(x=>x[0]===v);if(at)at[1]+=q;else parts.push([v,q]);}
   const sum=""")
sub(F, """  if(vars)vars.forEach(v=>{const q=Math.round(n(sortSt.q[v.id]));if(q>0){v.qty=n(v.qty)+q;varAdds[v.id]=q;}});""", """  if(vars){p.variants.push(...fresh);vars.forEach(v=>{let q=Math.round(n(sortSt.q[v.id]));(sortSt.nv||[]).forEach(r=>{if(low(v.color||'')===low(String(r.color||'').trim())&&low(v.size||'')===low(String(r.size||'').trim()))q+=Math.max(0,Math.round(n(r.qty)));});if(q>0){v.qty=n(v.qty)+q;varAdds[v.id]=q;}});}""")
sub(F, "if(a==='pickP'){sortSt.pid=b.dataset.id||'';sortSt.q={};", "if(a==='addVar'){(sortSt.nv=sortSt.nv||[]).push({color:'',size:'',qty:''});return drawSort();}\n  if(a==='pickP'){sortSt.pid=b.dataset.id||'';sortSt.q={};sortSt.nv=[];")
sub(F, "   if(f.dataset.v!==undefined){sortSt.q[f.dataset.v]=f.value;", """   if(f.dataset.nv!==undefined){sortSt.nv[+f.dataset.nv][f.dataset.k]=f.value;}
   if(f.dataset.v!==undefined||f.dataset.nv!==undefined){if(f.dataset.v!==undefined)sortSt.q[f.dataset.v]=f.value;""")
sub(F, "const sum=(p?.variants||[]).reduce((a,v)=>a+Math.round(n(sortSt.q[v.id])),0);const h=", "const sum=(p?.variants||[]).reduce((a,v)=>a+Math.round(n(sortSt.q[v.id])),0)+newSum(sortSt);const h=")
sub('docs/NEXT_SESSION.md', "- Saved, not yet in an APK: POS/Charging form", "- Saved, not yet in an APK: market-trip \"Add to a product I have\" can add a new colour/size.\n- Saved, not yet in an APK: POS/Charging form")
