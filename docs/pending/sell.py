def edit(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a)
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

edit('www/burhan-home.js', [
 ("const barOf=(a,b)=>{const o=sum(m,a,b);return {v:o.net,calm:onlyShare(o)};};",
  "const barOf=(a,b)=>{const o=sum(m,a,b);if(kind!=='week'&&kind!=='month')return {v:o.net+o.share};return {v:o.net,calm:onlyShare(o)};};"),
 ("const calm=onlyShare(cur),other=", "const sent=period==='today'?cur.share:0;if(period==='today'){cur.net+=cur.share;prev.net+=prev.share;cur.exp-=cur.share;cur.share=0;}\n   const calm=onlyShare(cur),other="),
 ("${after?` · after ${after}`:''}</small>", "${after?` · after ${after}`:''}</small>${sent?`<small>Brother's share sent: ${cash(sent)}</small>`:''}"),
])
edit('www/burhan-sale.js', [
 ('''placeholder="080…" autocomplete="off"${web?' readonly':''}></label></div></div>''',
  '''placeholder="080…" autocomplete="off"${web?' readonly':''}></label></div>${!web&&window.BURHAN_ANDROID_PICK_CONTACT?`<button type="button" class="bzx-addmore" data-a="contact">${ic('user')}Choose from phone book</button>`:''}</div>'''),
 ("  if(a==='nodep')", "  if(a==='contact')return pickContact();\n  if(a==='nodep')"),
 (" function items(){", """ async function pickContact(){
  try{
   const c=await window.BURHAN_ANDROID_PICK_CONTACT();if(!c?.phone)return;
   let num=String(c.phone).replace(/[^0-9+]/g,'');num=num.replace(/^\\+?234/,'0');
   const ph=$('bzxPhone'),nm=$('bzxCust');
   if(ph){ph.value=num;setField('salePhone',num);}
   if(nm&&c.name){nm.value=c.name;nm.dispatchEvent(new Event('input',{bubbles:true}));setField('saleCustomer',c.name);}
  }catch(e){console.warn(e);window.toast?.('Could not open your phone book.');}
 }
 function items(){"""),
])
edit('www/android-shell.js', [
 ("const WhatsAppReceipt = registerPlugin('WhatsAppReceipt');",
  "const WhatsAppReceipt = registerPlugin('WhatsAppReceipt');\nconst ContactPicker = registerPlugin('ContactPicker');\nif (Capacitor.isNativePlatform()) window.BURHAN_ANDROID_PICK_CONTACT = () => ContactPicker.pick();"),
])
edit('package.json', [('"@capacitor/clipboard": "8.0.1"', '"@capacitor/clipboard": "8.0.1",\n    "burhan-contact-picker": "file:native/contact-picker"')])
edit('tools/design-tests/homeshare-test.js', [
 ("||!a.text.includes(\"brother's share\"))", "||!a.text.startsWith('₦0')||!a.text.includes('share sent'))"),
])
