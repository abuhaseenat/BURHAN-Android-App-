# The build's save check still expected the old line; keep the new helper inside the block the check loads.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
H = 'www/index.html'
helper = """// the database without photos; the photos are never copied
function burhanCompactDb(){return JSON.parse(JSON.stringify(db,(k,v)=>k==='photo'||k==='photos'||k==='photosOriginal'?undefined:v));}
"""
sub(H, helper, '')
sub(H, "async function burhanHydrateProductPhotos(){", helper + "async function burhanHydrateProductPhotos(){")
sub('scripts/check-android-startup.mjs', r"""/candidate=JSON\.stringify\(burhanStripPhotoPayloads\(JSON\.parse\(JSON\.stringify\(db\)\)\)\)/""", r"""/candidate=JSON\.stringify\(burhanCompactDb\(\)\)/""")
