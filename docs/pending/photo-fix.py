p='www/index.html';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
# Compare with the pictures actually stored, not with product.photos (the save form sets that first).
r(""" const unchanged=Array.isArray(product.photoKeys)&&product.photoKeys.length===photos.length&&
   JSON.stringify(Array.isArray(product.photos)?product.photos:[])===JSON.stringify(photos);
 const database=await burhanOpenPhotoDb(),keys=[],originalKeys=[];
""",""" const database=await burhanOpenPhotoDb(),keys=[],originalKeys=[];
 let unchanged=Array.isArray(product.photoKeys)&&product.photoKeys.length===photos.length;
 for(let i=0;unchanged&&i<photos.length;i++)unchanged=(await burhanPhotoDbRead(database,String(product.id)+':'+i))===photos[i];
""")
# Removing every picture must be uploaded too.
r("product.photos=[];product.photosOriginal=[];product.photo='';}else if(","product.photos=[];product.photosOriginal=[];product.photo='';product.photoRevision=new Date().toISOString();}else if(")
open(p,'w',encoding='utf-8').write(s)
