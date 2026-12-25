def edit(p,a,b):
    s=open(p,encoding='utf-8').read();assert s.count(a)==1,a
    open(p,'w',encoding='utf-8').write(s.replace(a,b))
s='www/burhan-stock.js'
edit(s," window.BURHAN_STOCK={open,render};\n",""" window.BURHAN_STOCK={open,render};
 // Continue where the owner stopped: the place in the list, the filters, and Stock itself after the app lock.
 const KEY='burhan_stock_place';let place={y:0,cat:'',q:'',inside:false},was=false,busy=false,locked=false;
 try{Object.assign(place,JSON.parse(localStorage.getItem(KEY))||{});}catch(e){}
 const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(place));}catch(e){}};
 const seen=()=>!!$('bzStock')?.offsetParent;
 const isLocked=()=>document.body.classList.contains('burhan-lock-active')||!!document.getElementById('burhanAndroidLock');
 function note(){if(busy||isLocked()||!seen()||getComputedStyle(document.body).position==='fixed')return;place.y=window.scrollY;place.cat=cat;place.q=q;place.inside=true;keep();}
 function back(){
  busy=true;const y=place.y;if(place.cat)cat=place.cat;if(place.q)q=place.q;render();
  const box=$('bzsSearch');if(box&&q)box.value=q;
  let n=0;const go=()=>{window.scrollTo(0,y);if(++n<5&&Math.abs(window.scrollY-y)>2)setTimeout(go,150);else busy=false;};setTimeout(go,120);
 }
 function watch(){
  if(isLocked()){locked=true;return;}
  if(locked){locked=false;was=false;if(place.inside){busy=true;open();setTimeout(back,250);was=true;}return;}
  const now=seen();if(now&&!was)back();
  if(!now&&was&&place.inside){place.inside=false;keep();}
  was=now;
 }
 let t=0;window.addEventListener('scroll',()=>{if(t)return;t=setTimeout(()=>{t=0;note();},120);},{passive:true});
 document.addEventListener('click',e=>{if(e.target.closest?.('#bzStock'))note();},true);
 setInterval(watch,250);
""")
# after saving an edit, return to the stock list
edit('www/burhan-product.js',"if(ok){slot[slotName]=null;if(slotName==='edit')cur='new';store();shown={};}","if(ok){slot[slotName]=null;if(slotName==='edit')cur='new';store();shown={};if(slotName==='edit')setTimeout(()=>window.BURHAN_STOCK?.open?.(),60);}")
# "By category": every product, grouped under its category name; remembered.
edit(s,'<div class="bzs-chips" role="tablist"><button type="button" data-cat=""','<div class="bzs-chips" role="tablist"><button type="button" data-sort class="${byCat()?\'on\':\'\'}" aria-pressed="${byCat()}">⇅ By category</button><button type="button" data-cat=""')
edit(s,"  const c=e.target.closest('[data-cat]');if(c){","  if(e.target.closest('[data-sort]')){try{localStorage.setItem('burhan_stock_sort',byCat()?'':'cat');}catch(err){}render();return;}\n  const c=e.target.closest('[data-cat]');if(c){")
edit(s,"  const html=ps.length?ps.map(cardHTML).join(''):","""  let cards=ps.map(cardHTML);
  if(byCat()){
   const groups=new Map();ps.forEach(p=>{const c=mainCat(p);if(!groups.has(c))groups.set(c,[]);groups.get(c).push(p);});
   cards=[...groups.keys()].sort((a,b)=>String(a).localeCompare(String(b))).map(c=>`<h3 class="bzs-group" style="grid-column:1/-1;margin:10px 2px 0;font-size:1rem">${esc(c)} · ${groups.get(c).length}</h3>`+groups.get(c).map(cardHTML).join(''));
  }
  const html=ps.length?cards.join(''):""")
edit(s," function list(){\n"," function byCat(){try{return localStorage.getItem('burhan_stock_sort')==='cat';}catch(e){return false;}}\n function list(){\n")
