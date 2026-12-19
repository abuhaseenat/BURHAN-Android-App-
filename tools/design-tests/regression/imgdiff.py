import sys,os
from PIL import Image,ImageChops
a,b=sys.argv[1],sys.argv[2]
for f in sorted(os.listdir(a)):
    if not f.endswith('.png') or not os.path.exists(os.path.join(b,f)):continue
    A=Image.open(os.path.join(a,f)).convert('RGB');B=Image.open(os.path.join(b,f)).convert('RGB')
    if A.size!=B.size:print(f,'SIZE',A.size,B.size);continue
    d=ImageChops.difference(A,B).convert('L').point(lambda v:255 if v>40 else 0)
    n=sum(1 for v in d.getdata() if v);print(f,n)
