# WhatsApp credit reminder with days, expected closing on the POS form, no out-of-stock alerts in the bell.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
C = 'www/burhan-credit.js'
sub(C, """${ic('whatsapp')}Statement</button><button type="button" class="bzc-save" data-toggle="${id}">""", """${ic('whatsapp')}Statement</button><button type="button" class="bzc-share" data-remind="${id}">${ic('whatsapp')}Remind</button><button type="button" class="bzc-save" data-toggle="${id}">""")
sub(C, """<div class="bzc-btns"><button type="button" class="bzc-cancel" data-toggle="${id}">Cancel</button>""", """<div class="bzc-btns"><button type="button" class="bzc-share" data-remind="${id}">${ic('whatsapp')}Remind</button><button type="button" class="bzc-cancel" data-toggle="${id}">Cancel</button>""")
sub(C, " function card(d){\n", """ // WhatsApp reminder: what is still owed and how many days it has been
 function remind(id){
  const d=debts().find(x=>String(x.id)===String(id));if(!d||bal(d)<=0)return;
  const from=day(d.date),days=from?Math.max(0,between(from,day(ymd(new Date())))):null;
  const ago=days===null?'':days===0?' (today)':` (${days} day${days===1?'':'s'} ago)`;
  let phone=String(d.phone||'').replace(/\\D/g,'');if(phone.startsWith('0'))phone='234'+phone.slice(1);
  const text=`Assalamu alaikum ${d.customer||''}. This is a reminder from BURHAN Business Store. You still owe ${cash(bal(d))} for the credit of ${nice(d.date)}${ago}. Kindly pay when you can. Thank you.`;
  window.burhanOpenWhatsApp?.(phone,window.burhanWithHub?window.burhanWithHub(text):text);
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-remind]');if(!b)return;e.preventDefault();e.stopPropagation();remind(b.dataset.remind);},true);
 function card(d){
""")
R = 'www/burhan-recform.js'
sub(R, """  if(String(cl).trim()===''){res=`<div class="bzrf-res wait">${ic('pos')}<span><b>Gain or loss shows here</b><small>Type the closing float in the evening.</small></span></div>`;}""", """  if(String(cl).trim()===''){
   const tmp={date,opening:op,added:ad,withdrawn:wd,closing:null},exp=typeof window.posExpected==='function'?window.posExpected(tmp):op+ad-wd;
   res=String($('posOpening')?.value||'').trim()?`<div class="bzrf-res wait">${ic('pos')}<span><b>Expected closing ${cash(exp)}</b><small>After float moves, expenses and money lent. Type the real closing in the evening.</small></span></div>`+(window.BURHAN_POSDAY?window.BURHAN_POSDAY.breakdownHTML(tmp):''):`<div class="bzrf-res wait">${ic('pos')}<span><b>Gain or loss shows here</b><small>Type the closing float in the evening.</small></span></div>`;}""")
sub('www/index.html', """  return products.filter(p=>typeof window.stockState==='function'&&window.stockState(p)!=='ok');
 }
 function refreshBadge(){""", """  // finished items are not alerts: some are restocked late or never
  return products.filter(p=>typeof window.stockState==='function'&&window.stockState(p)==='low');
 }
 function refreshBadge(){""")
sub('www/burhan-notify.js', "const low=(d.products||[]).filter(p=>p.productType!=='supplier'&&window.stockState(p)!=='ok');", "const low=(d.products||[]).filter(p=>p.productType!=='supplier'&&window.stockState(p)==='low');")
sub('www/burhan-notify.js', "products that are low or out of stock.", "products that are low in stock.")
sub('docs/NEXT_SESSION.md', "## Latest (29 Dec 2026, Claude chat)", """## Latest (29 Dec 2026, Claude chat)
- Saved, not yet in an APK (2 Jan): credit "Remind" on WhatsApp with days, expected closing on the POS day form,
  out-of-stock no longer in the bell or the 12:30 reminder. Asked: hide long-finished items after 90 days (not delete)?""")
