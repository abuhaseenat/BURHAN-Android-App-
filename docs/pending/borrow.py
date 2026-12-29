# Borrow between businesses (e.g. POS money used to restock Product) and pay it back, all or part.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
B = 'www/burhan-bank.js'
sub(B, " // ---- moves -------------------------------------------------------------------------\n async function move(from,to,amount,note){", """ // ---- borrowing between businesses: a move marked "loan", paid back by moves marked "payback" ----
 function owed(lender,borrower){return Math.max(0,n(list().reduce((a,t)=>a+(t.loan&&t.from===lender&&t.to===borrower?n(t.amount):0)-(t.payback&&t.from===borrower&&t.to===lender?n(t.amount):0),0)));}
 function debts(){const out=[];Object.keys(POTS).forEach(l=>Object.keys(POTS).forEach(b=>{const a=l===b?0:owed(l,b);if(a>0)out.push({lender:l,borrower:b,amount:a});}));return out;}
 function debtHTML(k){
  if(!owner())return '';
  return debts().filter(x=>!k||x.lender===k||x.borrower===k).map(x=>`<button type="button" class="bzw-line" data-bkpay="${x.lender}:${x.borrower}"><span>${POTS[x.borrower]} owes ${POTS[x.lender]}<small style="display:block;opacity:.75">Tap to pay back</small></span><b>${cash(x.amount)}</b><i>›</i></button>`).join('');
 }
 function openPayBack(lender,borrower){
  const a=owed(lender,borrower);if(!owner()||!a)return;
  form={from:borrower,to:lender,title:'Pay back',payback:true,amt:String(a)};drawMove();
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-bkpay]');if(!b)return;e.preventDefault();e.stopPropagation();const [l,w]=b.dataset.bkpay.split(':');openPayBack(l,w);},true);
 function wrapPageLine(){
  const w=window.BURHAN_WORTH,f=w?.pageLine;if(typeof f!=='function'||f.__debts)return;
  const g=function(k){return (f.apply(this,arguments)||'')+debtHTML(k);};g.__debts=true;
  try{w.pageLine=g;}catch(e){}if(w.pageLine!==g)window.BURHAN_WORTH={...w,pageLine:g};
 }
 wrapPageLine();document.addEventListener('DOMContentLoaded',wrapPageLine);setTimeout(wrapPageLine,1500);

 // ---- moves -------------------------------------------------------------------------
 async function move(from,to,amount,note,flag){""")
sub(B, "  const bal=balance(from);\n  if(bal!==null&&amount>bal){", """  if(flag==='payback'&&amount>owed(to,from))return toast(`${POTS[from]} owes ${POTS[to]} only ${cash(owed(to,from))}.`);
  const bal=balance(from);
  if(bal!==null&&amount>bal){""")
sub(B, "note:String(note||'').trim().slice(0,120),...actor()};\n  const before=", "note:String(note||'').trim().slice(0,120),...actor()};\n  if(flag==='loan'||flag==='payback')t[flag]=true;\n  const before=")
sub(B, "const amt=keep?($('bzbAmt')?.value||''):'',note=", "const loan=keep&&$('bzbLoan')?.checked;\n  const amt=keep?($('bzbAmt')?.value||''):(form.amt||''),note=")
sub(B, "   ${form.from==='pos'||form.to==='pos'?`<small class=\"bzk-note\">POS: it is written", """   ${form.payback?`<small class="bzk-note">Paying back money borrowed from ${POTS[form.to]}. You can pay part of it.</small>`:`<label class="bza-switch"><span><b>Borrowed, pay back later</b><small>BURHAN keeps count of what is still owed.</small></span><input type="checkbox" id="bzbLoan" ${loan?'checked':''}><i></i></label>${debtHTML()}`}
   ${form.from==='pos'||form.to==='pos'?`<small class="bzk-note">POS: it is written""")
sub(B, "  if(a==='pot'){form[b.dataset.which]=b.dataset.pot;", "  if(a==='pot'){form.payback=false;form.amt='';form[b.dataset.which]=b.dataset.pot;")
sub(B, "const r=await move(form.from,form.to,$('bzbAmt')?.value,$('bzbNote')?.value);", "const r=await move(form.from,form.to,$('bzbAmt')?.value,$('bzbNote')?.value,form.payback?'payback':$('bzbLoan')?.checked?'loan':'');")
sub(B, "window.BURHAN_BANK={fixMove,", "window.BURHAN_BANK={owed,debts,openPayBack,fixMove,")
sub('docs/NEXT_SESSION.md', "- Saved, not yet in an APK: saving is faster", "- Saved, not yet in an APK: borrow between businesses in Move money (\"Borrowed, pay back later\", owes line, pay back).\n  Owner has ₦11,500 POS money used to restock Product, **not recorded yet**: record it after the new APK. Ask which\n  day the money left POS (Move money writes into today's POS record).\n- Saved, not yet in an APK: saving is faster")
