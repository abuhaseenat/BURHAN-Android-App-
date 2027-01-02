# Kept money can be spent (reminder stays). Reports get a Year view. Home cards show what is in the account.
def sub(path, old, new, count=1):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == count, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
H = 'www/index.html'
sub(H, "window.BURHAN_productAvailableBalance=productBalance;\n", """window.BURHAN_productAvailableBalance=productBalance;
// What can be spent: own money plus money kept for others (the owner holds it and still owes it).
window.BURHAN_spendable=function(key){const a=Number(window.BURHAN_financeBalance?.(key))||0,h=Number(window.BURHAN_fundsHeldBySource?.(key))||0;return Math.round((a+Math.max(0,h))*100)/100;};
""")
sub(H, """source==='Charging'?'charging':'pos'))||0;const oldSource""", """source==='Charging'?'charging':'pos'))||0;const kept=Math.max(0,Number(window.BURHAN_fundsHeldBySource?.(source==='Product'?'products':source==='Charging'?'charging':'pos'))||0);const oldSource""")
sub(H, "const available=current+(old&&oldSource===source?", "const available=current+kept+(old&&oldSource===source?")
sub(H, "const available=window.BURHAN_productAvailableBalance?window.BURHAN_productAvailableBalance():0;", "const available=window.BURHAN_spendable?window.BURHAN_spendable('products'):0;")
sub(H, "live=window.BURHAN_productAvailableBalance?window.BURHAN_productAvailableBalance():0,", "live=window.BURHAN_spendable?window.BURHAN_spendable('products'):0,")
sub(H, "  const balance=typeof window.BURHAN_productAvailableBalance==='function'?window.BURHAN_productAvailableBalance():0;\n", "  const balance=window.BURHAN_spendable?window.BURHAN_spendable('products'):0;\n")

sub('www/burhan-expenses.js', "return n(window.BURHAN_financeBalance(s[2]));};", "return n(window.BURHAN_spendable?window.BURHAN_spendable(s[2]):window.BURHAN_financeBalance(s[2]));};")
sub('www/burhan-product.js', "bal=typeof window.BURHAN_productAvailableBalance==='function'?n(window.BURHAN_productAvailableBalance()):0;", "bal=window.BURHAN_spendable?n(window.BURHAN_spendable('products')):0;")
sub('www/burhan-trip.js', "const bal=k=>{try{", "const bal=k=>{if(k!=='personal'&&window.BURHAN_spendable)return n(window.BURHAN_spendable(k));try{")
B = 'www/burhan-bank.js'
sub(B, "  const bal=balance(from);\n  if(bal!==null&&amount>bal){", "  const bal=spend(from);\n  if(bal!==null&&amount>bal){")
sub(B, "  const bal=balance('products');\n  if(amount>bal){", "  const bal=spend('products');\n  if(amount>bal){")
sub(B, " // ---- moves -------------------------------------------------------------------------\n", """ // money that can be used: the balance plus money kept for others
 function spend(k){const b=balance(k);return b===null||k==='personal'?b:Math.round((b+Math.max(0,n(window.BURHAN_fundsHeldBySource?.(k))))*100)/100;}
 // ---- moves -------------------------------------------------------------------------
""")
s = open(B, encoding='utf-8').read()
i = s.index('function potChips(which){'); j = s.index('</button>', i)
part = s[i:j]
assert part.count('balance(') >= 1
s = s[:i] + part.replace('=balance(', '=spend(') + s[j:]
open(B, 'w', encoding='utf-8').write(s)

# Home cards: same money as the pages
M = 'www/burhan-home.js'
sub(M, "  if(can('products.read','products.write')){\n   const tdy=", """  const held=k=>staff?0:Math.max(0,n(window.BURHAN_fundsHeldBySource?.(k)));
  if(can('products.read','products.write')){
   const tdy=""")
sub(M, "cash(productBalance()),'Available balance',tdy,", "cash(productBalance()+held('products')),'Available balance',tdy,")
sub(M, "let amt=cash(balance('pos')),", "let amt=cash(balance('pos')+held('pos')),")
sub(M, "let amt=cash(balance('charging')),", "let amt=cash(balance('charging')+held('charging')),")

# Reports: Day, Week, Month, Year
R = 'www/burhan-reports.js'
sub(R, "else{from=ymd(new Date(d.getFullYear(),d.getMonth(),1));", "else if(p==='yearly'){from=d.getFullYear()+'-01-01';to=d.getFullYear()+'-12-31';}else{from=ymd(new Date(d.getFullYear(),d.getMonth(),1));")
sub(R, "else{d.setDate(1);d.setMonth(d.getMonth()+k);}return ymd(d);}", "else if(p==='yearly'){d.setDate(1);d.setFullYear(d.getFullYear()+k);}else{d.setDate(1);d.setMonth(d.getMonth()+k);}return ymd(d);}")
sub(R, "return win('monthly',t).from===w.from?", "if(p==='yearly')return w.from.slice(0,4)===t.slice(0,4)?'This year':w.from.slice(0,4);return win('monthly',t).from===w.from?")
sub(R, "monthly:'last month'};", "monthly:'last month',yearly:'last year'};")
s = open(R, encoding='utf-8').read()
s = s.replace('P(d,d)', 'Q(d)').replace('days.map(nice)', 'days.map(tipName)').replace('days.map(dayLabel)', 'days.map(dayLabel)')
s = s.replace('<b>${nice(d)}</b>', '<b>${tipName(d)}</b>').replace('on:d===today()', 'on:isNow(d)')
open(R, 'w', encoding='utf-8').write(s)
sub(R, " // days drawn in the daily charts:", """ // in the Year view each chart point is a month ('YYYY-MM'), otherwise a day
 const Q=d=>d.length===7?P(d+'-01',win('monthly',d+'-01').to):P(d,d);
 const tipName=d=>d.length===7?`${FULL[Number(d.slice(5))-1]} ${d.slice(0,4)}`:nice(d);
 const isNow=d=>d===today().slice(0,d.length);
 // days drawn in the daily charts:""")
sub(R, "function chartDays(w){const out=[];", "function chartDays(w){if(period==='yearly'){const y=w.from.slice(0,4),last=y===today().slice(0,4)?Number(today().slice(5,7)):12;return Array.from({length:last},(_,i)=>y+'-'+pad(i+1));}const out=[];")
sub(R, "const dayLabel=k=>{const d=D(k);", "const dayLabel=k=>{if(k.length===7)return MON[Number(k.slice(5))-1][0];const d=D(k);")
sub(R, "const histLabel=ww=>", "const histLabel=ww=>period==='yearly'?ww.from.slice(0,4):")
sub(R, "period==='weekly'?'weeks':'months';", "period==='weekly'?'weeks':period==='yearly'?'years':'months';")
sub(R, "['monthly','Month']]", "['monthly','Month'],['yearly','Year']]")
s = open(R, encoding='utf-8').read()
for a, b in [("'Daily sales'", "period==='yearly'?'Sales by month':'Daily sales'"), ("'Spending each day'", "period==='yearly'?'Spending each month':'Spending each day'"), ("'Profit each day'", "period==='yearly'?'Profit each month':'Profit each day'")]:
    assert s.count(a) == 1, a
    s = s.replace(a, b)
open(R, 'w', encoding='utf-8').write(s)
open('www/burhan-stage2.css', 'a', encoding='utf-8').write("""
/* Reports: four periods */
html[data-bz-theme] body:not(#bz1):not(#bz2):not(#bz3) .bzr-periods{grid-template-columns:repeat(4,1fr)!important}
""")
sub('docs/NEXT_SESSION.md', "## Latest (29 Dec 2026, Claude chat)", """## Latest (29 Dec 2026, Claude chat)
- Saved, **not yet in an APK** (1 Jan 2027): kept money can be spent (reminder stays), Reports has a Year view,
  Home cards include the kept money. Owner does not want a separate monthly report card.""")
