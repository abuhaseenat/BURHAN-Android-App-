p='www/index.html';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
r("product.photo='';product.photoRevision=new Date().toISOString();}else if(","product.photo='';}else if(")
r("try{if(!photosUnchanged&&photoStorageNeeded)await","if(!photosUnchanged&&!photoStorageNeeded)product.photoRevision=new Date().toISOString();try{if(!photosUnchanged&&photoStorageNeeded)await")
open(p,'w',encoding='utf-8').write(s)
