p='docs/NEXT_SESSION.md'
s=open(p,encoding='utf-8').read()
old=s[s.index('- Online order: extra whole-order'):s.index('## Left to do')]
new='''- Online order: extra whole-order discount box unlocked. The database change is applied (26 Dec) and
  tested with a rolled-back order. Item 1 below is done.

'''
open(p,'w',encoding='utf-8').write(s.replace(old,new))
