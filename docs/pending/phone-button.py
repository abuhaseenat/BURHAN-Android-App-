p='www/burhan-sale.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
r('<label>Phone<input id="bzxPhone"','<label>Phone<span style="display:flex;gap:6px;align-items:center"><input id="bzxPhone" style="flex:1;min-width:0;padding-left:10px!important;padding-right:6px!important"')
r("""${web?' readonly':''}></label></div>${!web&&window.BURHAN_ANDROID_PICK_CONTACT?`<button type="button" class="bzx-addmore" data-a="contact">${ic('user')}Choose from phone book</button>`:''}</div>""",
  """${web?' readonly':''}>${!web&&window.BURHAN_ANDROID_PICK_CONTACT?`<button type="button" data-a="contact" aria-label="Choose from phone book" style="flex:0 0 40px;height:44px;padding:0;display:grid;place-items:center;border-radius:12px;border:1px solid var(--bz-line2);background:transparent;color:var(--bz-gold)">${ic('user')}</button>`:''}</span></label></div></div>""")
r('<div class="bzx-two"><label>Name<input id="bzxCust"','<div class="bzx-two" style="grid-template-columns:minmax(0,2fr) minmax(0,3fr)!important"><label>Name<input id="bzxCust"')
open(p,'w',encoding='utf-8').write(s)
