p='www/record-sync-processor.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
r("select('photo_path,photos').eq('business_id',businessId)","select(op.operation==='DELETE'?'*':'photo_path,photos').eq('business_id',businessId)")
r("      baseRow=row;\n","      // The cloud deletes only if this matches its own row exactly, so send that row, not the phone's rebuilt copy.\n      baseRow=prior.data||row;\n")
open(p,'w',encoding='utf-8').write(s)
