# Borrowed (and paid back) POS money changes that day's opening float, so the closing gain is clear.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
B = 'www/burhan-bank.js'
sub(B, """  const field=sign>0?'added':'withdrawn';
  rec[field]=n(rec[field])+amt;""", """  // a loan or pay-back changes the opening float itself (never below zero)
  const float=(t.loan||t.payback)&&(sign>0||n(rec.opening)>=amt);
  const field=float?'opening':sign>0?'added':'withdrawn';
  rec[field]=n(rec[field])+(float?sign*amt:amt);""")
sub(B, "  t.pos={id:rec.id,field,closing:closed};", "  t.pos={id:rec.id,field,closing:closed,sign};")
sub(B, """  const amt=n(t.amount),sign=t.pos.field==='added'?1:-1;
  rec[t.pos.field]=Math.max(0,n(rec[t.pos.field])-amt);""", """  const amt=n(t.amount),sign=t.pos.sign||(t.pos.field==='added'?1:-1);
  rec[t.pos.field]=Math.max(0,n(rec[t.pos.field])-(t.pos.field==='opening'?sign*amt:amt));""")
sub(B, """  if(rec){const sign=t.pos.field==='added'?1:-1;rec[t.pos.field]=Math.max(0,n(rec[t.pos.field])+delta);""", """  if(rec){const sign=t.pos.sign||(t.pos.field==='added'?1:-1);rec[t.pos.field]=Math.max(0,n(rec[t.pos.field])+(t.pos.field==='opening'?sign*delta:delta));""")
sub(B, "so the POS gain stays right.</small>`:''}", "so the POS gain stays right. Borrowed or paid-back money changes today\\'s opening float instead.</small>`:''}")
