# Speed: stop copying photos on every save, skip the hidden old stock list, load stock cards in batches.
# Headline: show the money that should be in the account (own + kept for others).
def sub(path, old, new, count=1):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == count, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
H = 'www/index.html'
sub(H, """  const compact=burhanStripPhotoPayloads(JSON.parse(JSON.stringify(db)));""", """  const compact=burhanCompactDb();""", 2)
sub(H, """candidate=JSON.stringify(burhanStripPhotoPayloads(JSON.parse(JSON.stringify(db))));""", """candidate=JSON.stringify(burhanCompactDb());""")
sub(H, """function burhanStripPhotoPayloads(value){""", """// the database without photos; the photos are never copied
function burhanCompactDb(){return JSON.parse(JSON.stringify(db,(k,v)=>k==='photo'||k==='photos'||k==='photosOriginal'?undefined:v));}
function burhanStripPhotoPayloads(value){""")
sub(H, """document.getElementById("stockList").innerHTML=ps.length""", """const list=document.getElementById("stockList");if(list.closest('.bzs-on')){list.textContent='';return;}list.innerHTML=ps.length""")

S = 'www/burhan-stock.js'
sub(S, """  const html=ps.length?ps.map(cardHTML).join(''):'<div class="bzs-empty">No products found. Try another name, colour, size or category.</div>';
  if(box.__h===html&&box.childElementCount)return;box.__h=html;box.innerHTML=html;
 }""", """  // only a batch of cards is drawn; more appear as the list is scrolled
  const key=[cat,sub,qq,fs].join('|');if(key!==listKey){listKey=key;limit=24;}
  const more=ps.length>limit?`<button type="button" class="bzs-ghost bzs-more" style="grid-column:1/-1;justify-content:center">Show more (${ps.length-limit})</button>`:'';
  const html=ps.length?ps.slice(0,limit).map(cardHTML).join('')+more:'<div class="bzs-empty">No products found. Try another name, colour, size or category.</div>';
  if(box.__h===html&&box.childElementCount)return;box.__h=html;box.innerHTML=html;
  const b=box.querySelector('.bzs-more');if(!b)return;
  const grow=()=>{if(!b.isConnected)return;limit+=24;list();};
  b.addEventListener('click',e=>{e.stopPropagation();grow();});
  if(window.IntersectionObserver){const o=new IntersectionObserver(en=>{if(en.some(x=>x.isIntersecting)){o.disconnect();grow();}},{rootMargin:'900px 0px'});o.observe(b);}
 }
 let limit=24,listKey='';""")
sub(S, "place.y=window.scrollY;", "place.y=window.scrollY;place.n=limit;")
sub(S, "const box=$('bzsSearch');if(box&&q)box.value=q;", "const box=$('bzsSearch');if(box&&q)box.value=q;\n  if(place.n>limit){limit=place.n;list();}")

W = 'www/burhan-worth.js'
s = open(W, encoding='utf-8').read()
i = s.index("  const all=k==='products'&&r.held>0?"); j = s.index('\n', i)
s = s[:i] + s[j+1:]
s = s.replace('return all+`', 'return `')
open(W, 'w', encoding='utf-8').write(s)

R = 'www/burhan-records.js'
sub(R, """ function tabBtn(sec,key){""", """ // The big figure is what should be in the account: own money plus money kept for others.
 function headline(key,own,text){
  const a=staff()||typeof window.BURHAN_fundsHeldBySource!=='function'?0:Math.max(0,n(window.BURHAN_fundsHeldBySource(key)));
  return `<strong class="bz3-big">${cash(own+a)}</strong>
    <small class="bz3-sub">${a?`Should be in your account now · ${cash(own)} yours + ${cash(a)} kept for others`:text}</small>`;
 }
 function tabBtn(sec,key){""")
sub(R, """<strong class="bz3-big">${cash(balance('pos'))}</strong>
    <small class="bz3-sub">Started this month with ${cash(first?first.opening:0)}</small>""", """${headline('pos',n(balance('pos')),`Started this month with ${cash(first?first.opening:0)}`)}""")
sub(R, """<strong class="bz3-big">${cash(balance('charging'))}</strong>
    <small class="bz3-sub">Money in the charging business now</small>""", """${headline('charging',n(balance('charging')),'Money in the charging business now')}""")
sub(R, """<strong class="bz3-big">${cash(bal)}</strong>
    <small class="bz3-sub">Money in the product business now</small>""", """${headline('products',bal,'Money in the product business now')}""")
open('www/burhan-stage2.css', 'a', encoding='utf-8').write("""
/* small lines on the dark balance card must be readable */
html[data-bz-theme] body:not(#bz1):not(#bz2):not(#bz3) .bz3-hero .bzw-line small{color:rgba(255,255,255,.78)!important;text-align:left!important}
""")
sub('docs/NEXT_SESSION.md', "## Latest (29 Dec 2026, Claude chat)", """## Latest (29 Dec 2026, Claude chat)
- Saved, **not yet in an APK**: faster saves (photos no longer copied), hidden old stock list skipped, stock cards in
  batches of 24, big balance = own money + money kept for others. Owner's videos showed ~40 s stall after adding a
  product from a market trip: not reproduced, needs checking on the phone after the next APK.""")
