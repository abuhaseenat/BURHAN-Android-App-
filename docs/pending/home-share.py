# Run from the repo root: python3 docs/pending/home-share.py
# Home gain card: a period below zero ONLY because of the partner share is still counted,
# but shown without red, without the down badge, as "after ... brother's share".
p='www/burhan-home.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
r("paid:0,posRec:null,chRec:false});","paid:0,share:0,posRec:null,chRec:false});")
r("at(dayOf(e.date)).exp+=n(e.amount);","const d=at(dayOf(e.date));d.exp+=n(e.amount);if(e.category==='Partner share')d.share+=n(e.amount);")
r("exp:0,sales:0,paid:0};\n  for","exp:0,sales:0,paid:0,share:0};\n  for")
r("o.paid+=d.paid;}}","o.paid+=d.paid;o.share+=d.share;}}")
r("const short=v=>{","// below zero only because the partner share was paid: still counted, but not shown as a loss\n const onlyShare=o=>o.net<0&&o.net+o.share>=0;\n const short=v=>{")
r("v:k<=ymd(now)?sum(m,k,k).net:null,cur","...(k<=ymd(now)?barOf(k,k):{v:null}),cur")
r("v:sum(m,ymd(f),ymd(l)).net,cur","...barOf(ymd(f),ymd(l)),cur")
r("v:sum(m,k,k).net,cur:i===0","...barOf(k,k),cur:i===0")
r("const bars=[];\n","const bars=[];const barOf=(a,b)=>{const o=sum(m,a,b);return {v:o.net,calm:onlyShare(o)};};\n")
r("(b.v||0)<0?' neg':''}${b.v===null||!b.v?' zero':''}","(b.v||0)<0&&!b.calm?' neg':''}${b.v===null||!b.v||b.calm?' zero':''}")
r("let badge='';if(prev.net!==0||cur.net!==0){","const calm=onlyShare(cur),other=cur.exp-cur.share,after=[other?`${cash(other)} expenses`:'',cur.share?`${cash(cur.share)} brother's share`:''].filter(Boolean).join(' and ');\n   let badge='';if(!calm&&(prev.net!==0||cur.net!==0)){")
r('bzh-money ${tone(cur.net)}">','bzh-money ${calm?\'zero\':tone(cur.net)}">')
r("${cur.exp?` · after ${cash(cur.exp)} expenses`:''}","${after?` · after ${after}`:''}")
open(p,'w',encoding='utf-8').write(s)
