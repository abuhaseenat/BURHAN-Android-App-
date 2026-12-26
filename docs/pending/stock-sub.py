p='www/burhan-stock.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
def line(start,new):
    global s
    L=s.split('\n');i=[k for k,l in enumerate(L) if l.startswith(start)];assert len(i)==1,start
    L[i[0]:i[0]+1]=new;s='\n'.join(L)
# sub category picker replaces the "By category" button
r("   root.addEventListener('click',onClick);}","   root.addEventListener('click',onClick);\n   root.addEventListener('change',e=>{if(e.target.id==='bzsSub'){sub=e.target.value;render();mine=true;note();}});}")
r('<button type="button" data-sort class="${byCat()?\'on\':\'\'}" aria-pressed="${byCat()}">⇅ By category</button>','')
r("""${counts[c]}</button>`).join('')}</div>""","""${counts[c]}</button>`).join('')}</div>${subPick}""")
L=s.split('\n');i=next(k for k,l in enumerate(L) if l.startswith('  const head=`<div class="bzs-head">'))
L[i:i]=["""  const subs={};all.forEach(p=>{const m=mainCat(p);if((!cat||m===cat)&&p.category&&p.category!==m)subs[p.category]=(subs[p.category]||0)+1;});""","""  if(sub&&!subs[sub])sub='';""","""  const subPick=Object.keys(subs).length?`<select id="bzsSub" aria-label="Sub category" style="width:auto;max-width:100%;justify-self:start;align-self:flex-start;margin:6px 0;padding:6px 10px;font-size:.85rem"><option value="">All sub categories</option>${Object.keys(subs).sort().map(c=>`<option value="${esc(c)}" ${sub===c?'selected':''}>${esc(c)} (${subs[c]})</option>`).join('')}</select>`:'';"""]
s='\n'.join(L)
line(" function byCat()",[])
a=s.index("  let cards=ps.map(cardHTML);");b=s.index("  const html=ps.length?cards.join(''):",a)
s=s[:a]+s[b:].replace("cards.join('')","ps.map(cardHTML).join('')",1)
line("  if(e.target.closest('[data-sort]'))",[])
# keep the place until the owner touches the screen
r("locked=false;\n try","locked=false,mine=false,hold=0;\n try")
r("function note(){if(busy||","function note(){if(!mine||busy||")
r("place.cat=cat;place.q=q;","place.cat=cat;place.sub=sub;place.q=q;")
r("busy=true;const y=place.y;","clearInterval(hold);busy=true;mine=false;const y=place.y;")
r("if(place.q)q=place.q;render();","if(place.q)q=place.q;if(place.sub)sub=place.sub;render();")
line("  let n=0;const go=",["  // something scrolls to the top a moment after saving, so keep the place until the owner touches the screen","  const until=Date.now()+4000;","  hold=setInterval(()=>{if(Date.now()>until||!busy){clearInterval(hold);busy=false;return;}if(seen()&&Math.abs(window.scrollY-y)>2)window.scrollTo({top:y,behavior:'instant'});},60);"])
r(" function watch(){"," const touched=()=>{if(busy){busy=false;clearInterval(hold);}mine=seen();if(mine)note();};\n ['touchstart','pointerdown','wheel'].forEach(k=>window.addEventListener(k,touched,{capture:true,passive:true}));\n function watch(){")
r("const now=seen();if(now&&!was)back();","const now=seen();if(!now)mine=false;if(now&&!was)back();\n  if(now&&!place.inside){place.inside=true;keep();}")
line(" document.addEventListener('click',e=>{if(e.target.closest?.('#bzStock'))note();}",[])
r(" function render(){\n"," let sub='';\n function render(){\n")
r("   if(cat&&mainCat(p)!==cat)return false;\n","   if(cat&&mainCat(p)!==cat)return false;\n   if(sub&&p.category!==sub)return false;\n")
open(p,'w',encoding='utf-8').write(s)
