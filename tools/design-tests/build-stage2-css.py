import re,sys
src,dst=sys.argv[1],sys.argv[2]
P='html[data-bz-theme] body:not(#bz1):not(#bz2):not(#bz3)'
s=open(src).read()
s=re.sub(r'@P\[data-bz-theme="(day|night)"\]',lambda m:f'html[data-bz-theme="{m.group(1)}"] body:not(#bz1):not(#bz2):not(#bz3)',s)
s=s.replace('@P',P)
# add !important to every declaration outside @keyframes
out=[];i=0
def imp(block):
    decls=[d for d in re.split(r';(?![^(]*\))',block)]
    res=[]
    for d in decls:
        if not d.strip(): continue
        if '!important' in d or ':' not in d: res.append(d.strip()); continue
        res.append(d.strip()+'!important')
    return ';'.join(res)
res=[];depth=0;kf=False;buf='';
tokens=re.split(r'([{}])',s)
stack=[]
cur_sel=''
for t in tokens:
    if t=='{':
        stack.append(re.sub(r'/\*.*?\*/','',cur_sel,flags=re.S).strip()); res.append('{'); cur_sel=''
    elif t=='}':
        stack.pop(); res.append('}'); cur_sel=''
    else:
        if stack and not stack[-1].startswith('@') and not any(x.startswith('@keyframes') for x in stack) and 'bzx-tick ' not in stack[-1] and not (stack[-1].startswith('html.bz-motion') and 'bzc-' in stack[-1]):
            res.append(imp(t))
        else:
            res.append(t); cur_sel=t.split('\n')[-1] if '}' not in t else t
            cur_sel=t
open(dst,'w').write(''.join(res))
