# Move money: choose the date, edit or delete any move (borrow included), and a tidier screen.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
B = 'www/burhan-bank.js'
sub(B, " async function move(from,to,amount,note,flag){", """ async function move(from,to,amount,note,flag,day){
  const today=ymd(new Date());day=/^\\d{4}-\\d{2}-\\d{2}$/.test(day||'')?day:today;
  if(day>today)return toast('The date cannot be after today.');""")
sub(B, """   posRec=posToday();
   if(!posRec){""", """   posRec=(DB().posRecords||[]).find(r=>dayOf(r.date)===day)||null;
   if(!posRec&&day!==today)return toast(`There is no POS record for ${niceDay(day)}. Add that day in POS first.`),false;
   if(!posRec){""")
sub(B, "const t={id:uid(),date:new Date().toISOString(),from,", "const t={id:uid(),date:day===today?new Date().toISOString():new Date(day+'T12:00:00').toISOString(),from,")
sub(B, "const m=pf().movements.find(x=>x.refId===t.id);if(m)m.pot=other;", "const m=pf().movements.find(x=>x.refId===t.id);if(m){m.pot=other;if(day!==today){m.date=t.date;if(m.createdAt)m.createdAt=t.date;}}")
sub(B, " // change the amount of a move: only the difference is applied", """ // edit a move: take the old one out, record the new one; if that fails, put everything back
 async function editMove(id,next){
  const t=list().find(x=>String(x.id)===String(id));if(!t||!owner())return false;
  const d=DB(),snap=JSON.stringify([d.posRecords||[],list(),pf().movements]);
  const back=()=>{const [p,l,m]=JSON.parse(snap);d.posRecords=p;d.potTransfers=l;pf().movements=m;saveOk();refresh();};
  const rec=t.pos?(d.posRecords||[]).find(r=>String(r.id)===String(t.pos.id)):null;
  if(rec){const notes=String(rec.notes||'').split(' · ');undoPos(t);
   const line=(t.pos.sign||(t.pos.field==='added'?1:-1))>0?`${plain(t.amount)} moved in from ${POTS[t.from]}`:`${plain(t.amount)} moved out to ${POTS[t.to]}`;
   const i=notes.lastIndexOf(line);if(i>=0)notes.splice(i,1);rec.notes=notes.join(' · ');}
  pf().movements=pf().movements.filter(x=>x.refId!==t.id);
  d.potTransfers=list().filter(x=>x!==t);
  let made=false;
  try{made=await move(next.from,next.to,next.amount,next.note,next.flag,next.day);}catch(e){console.warn('Edit move failed',e);}
  if(!made){back();return false;}
  return made;
 }

 // change the amount of a move: only the difference is applied""")
# the sheet
sub(B, "let form={from:'personal',to:'products',title:'Move money'};", """let form={from:'personal',to:'products',title:'Move money'};
 function openEdit(id){
  const t=list().find(x=>String(x.id)===String(id));if(!t||!owner())return;
  form={from:t.from,to:t.to,title:'Edit move',edit:t.id,amt:plain(t.amount).replace(/[^0-9.,]/g,''),note:t.note||'',day:dayOf(t.date),loan:!!t.loan,payback:!!t.payback};drawMove();
 }""")
a = open(B, encoding='utf-8').read()
i = a.index(' function recentMoves(){'); j = a.index(' function openMove(preset){')
a = a[:i] + """ function recentMoves(){
  const l=moves().slice(0,12);if(!l.length)return '';
  return `<h4 class="bzq-h4">Recent moves · tap one to edit</h4>${l.map(t=>`<button type="button" class="bzk-row bzmv-row" data-bk="edit" data-id="${esc(t.id)}"><div><b>${POTS[t.from]} → ${POTS[t.to]}</b><small>${niceDay(dayOf(t.date))}${t.loan?' · Borrowed':t.payback?' · Paid back':''}${t.note?' · '+esc(t.note):''}</small></div><strong>${cash(t.amount)}</strong></button>`).join('')}`;
 }
""" + a[j:]
i = a.index(' function drawMove(keep){'); j = a.index(' function openPay(name){')
a = a[:i] + """ function drawMove(keep){
  const loan=keep?!!$('bzbLoan')?.checked:!!form.loan;
  const amt=keep?($('bzbAmt')?.value||''):(form.amt||''),note=keep?($('bzbNote')?.value||''):(form.note||'');
  const day=(keep&&$('bzbDay')?.value)||form.day||ymd(new Date());
  const owes=form.edit||form.payback?'':debtHTML();
  const body=`<p class="bzk-intro">Moving money is not income or expense. It only changes where the money is.</p>
   <div class="bza-label">From</div>${potChips('from')}
   <div class="bza-label">To</div>${potChips('to')}
   <label class="bzsu-f">Amount (₦)<input id="bzbAmt" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(amt)}"></label>
   <label class="bzsu-f">Date<input id="bzbDay" type="date" max="${ymd(new Date())}" value="${esc(day)}"></label>
   <label class="bzsu-f">Note <small>optional</small><input id="bzbNote" maxlength="120" autocomplete="off" placeholder="e.g. Borrowed for restock" value="${esc(note)}"></label>
   ${form.payback?`<small class="bzk-note">This is a pay-back to ${POTS[form.to]}. You can pay part of it.</small>`:`<label class="bzm-borrow"><input type="checkbox" id="bzbLoan" ${loan?'checked':''}><span><b>Borrowed, pay back later</b><small>BURHAN keeps count of what is still owed.</small></span></label>`}
   ${form.from==='pos'||form.to==='pos'?`<small class="bzk-note">This changes the POS record of the date above. Borrowed or paid-back money changes that day's opening float.</small>`:''}
   ${owes?`<h4 class="bzq-h4">Still owed</h4><div class="bzm-owes">${owes}</div>`:''}
   ${form.edit?'':recentMoves()}`;
  shell('bzBankMove',`<div><small>Money between businesses</small><b>${form.title}</b></div>`,body,`<div class="bzd-quick">${form.edit?`<button type="button" class="ghost danger" data-bk="editDel">Delete</button>`:''}<button type="button" class="bzt-save" data-bk="doMove">${ic('check')}${form.edit?'Save changes':'Move money'}</button></div>`);
 }
""" + a[j:]
open(B, 'w', encoding='utf-8').write(a)
sub(B, "const r=await move(form.from,form.to,$('bzbAmt')?.value,$('bzbNote')?.value,form.payback?'payback':$('bzbLoan')?.checked?'loan':'');b.disabled=false;", """const next={from:form.from,to:form.to,amount:$('bzbAmt')?.value,note:$('bzbNote')?.value,flag:form.payback?'payback':$('bzbLoan')?.checked?'loan':'',day:$('bzbDay')?.value};
   const r=form.edit?await editMove(form.edit,next):await move(next.from,next.to,next.amount,next.note,next.flag,next.day);b.disabled=false;""")
sub(B, "done(`${cash(r.amount)} moved`,", "done(`${cash(r.amount)} ${form.edit?'saved':'moved'}`,")
sub(B, "if(a==='undo'){close(el);return openFix('move',b.dataset.id);}", """if(a==='edit')return openEdit(b.dataset.id);
  if(a==='editDel'){if(await undoMove(form.edit)){close(el);window.BURHAN_HOME?.refresh?.();}return;}""")
sub(B, "if(kind==='move'){const t=list()", "if(kind==='move')return openEdit(id);\n  if(kind==='move'){const t=list()")
sub(B, "window.BURHAN_BANK={owed,", "window.BURHAN_BANK={editMove,openEdit,owed,")
P = "html[data-bz-theme] body:not(#bz1):not(#bz2):not(#bz3) "
css = """
/* Move money sheet */
P#bzBankMove .bzm-borrow{display:flex!important;align-items:center!important;gap:12px!important;margin:4px 0 8px!important;padding:13px 14px!important;border:1px solid var(--bz-line)!important;border-radius:14px!important}
P#bzBankMove .bzm-borrow input{flex:0 0 auto!important;width:24px!important;height:24px!important;min-height:0!important;margin:0!important;padding:0!important;accent-color:var(--bz-action)!important}
P#bzBankMove .bzm-borrow span{flex:1!important;min-width:0!important}
P#bzBankMove .bzm-borrow b{display:block!important;font-size:14.5px!important;color:var(--bz-text)!important}
P#bzBankMove .bzm-borrow small{display:block!important;font-size:12.5px!important;color:var(--bz-muted)!important}
P#bzBankMove #bzbDay{width:100%!important}
P#bzBankMove .bzm-owes button{display:flex!important;width:100%!important;align-items:center!important;gap:10px!important;margin:0 0 6px!important;padding:12px 14px!important;background:var(--bz-action-soft)!important;border:0!important;border-radius:14px!important;text-align:left!important}
P#bzBankMove .bzm-owes button>span{flex:1!important;width:auto!important;height:auto!important;display:block!important;background:none!important;color:var(--bz-text)!important;font-weight:800!important;text-align:left!important}
P#bzBankMove .bzm-owes button b{display:inline!important;flex:0 0 auto!important;color:var(--bz-text)!important}
""".replace('P#', P + '#')
open('www/burhan-stage2.css', 'a', encoding='utf-8').write(css)
T = 'tools/design-tests/movefix-test.js'
sub(T, "const sheet=!!document.getElementById('bzBankFix');", "const sheet=!!document.getElementById('bzBankMove');")
sub(T, """document.getElementById('bzbFixAmt').value='7000';document.querySelector('#bzBankFix [data-bk="fixSave"]').click();await new Promise(r=>setTimeout(r,300));""", """document.getElementById('bzbAmt').value='7000';document.querySelector('#bzBankMove [data-bk="doMove"]').click();await new Promise(r=>setTimeout(r,2000));""")
sub(T, """B.openFix('move',t.id);await new Promise(r=>setTimeout(r,200));document.querySelector('#bzBankFix [data-bk="fixUndo"]').click();""", """B.openFix('move',B.moves()[0].id);await new Promise(r=>setTimeout(r,200));document.querySelector('#bzBankMove [data-bk="editDel"]').click();""")
sub('docs/NEXT_SESSION.md', "## Latest (29 Dec 2026, Claude chat)", """## Latest (29 Dec 2026, Claude chat)
- Saved, **not yet in an APK**: Move money redesigned (pick the date; tap any move to edit or delete, borrow included).
- Open: the POS day form can show one day's opening and notes under another date after changing the date picker.
  Owner's 29 and 30 Dec POS records still need correcting (29: open 86,683, close 72,220; then fix 30's opening).""")
