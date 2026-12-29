# Product page: show all money in it now (yours + kept for others). After the app lock, reopen the same Product tab.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old, s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))

W = 'www/burhan-worth.js'
sub(W, """  return `<button type="button" class="bzw-line" data-worth="${k}"><span>Total with money lent""",
"""  const all=k==='products'&&r.held>0?`<button type="button" class="bzw-line" data-worth="${k}"><span>All money in it now<small style="display:block;opacity:.75">${cash(r.inHand)} yours + ${cash(r.held)} kept for others</small></span><b>${cash(r.inHand+r.held)}</b><i>›</i></button>`:'';
  return all+`<button type="button" class="bzw-line" data-worth="${k}"><span>Total with money lent""")

S = 'www/android-shell.js'
sub(S, """  let returnRoute = 'home';
  let backgroundAt = 0;""", """  let returnRoute = 'home';
  let returnProductTab = null;
  let backgroundAt = 0;""")
sub(S, """        if(route&&route!=='websiteCloud')returnRoute=route;
      }else{""", """        if(route&&route!=='websiteCloud')returnRoute=route;
        returnProductTab=returnRoute==='productOverview'?window.BURHAN_PRODUCT_WORKSPACE_V4?.activeTab||null:null;
      }else{
        returnProductTab=null;""")
sub(S, """      currentRoute=restoredRoute;
      history.length=0;
      const leaving""", """      currentRoute=restoredRoute;
      history.length=0;
      if(restoredRoute==='productOverview'&&returnProductTab&&returnProductTab!=='overview'){
        try{window.BURHAN_PRODUCT_WORKSPACE_V4?.activate?.(returnProductTab);}catch(error){console.warn('BURHAN saved tab could not be opened:',error);}
      }
      returnProductTab=null;
      const leaving""")
# Lock only after 20 minutes away (was 1 minute), at the owner's request.
sub(S, "Date.now()-backgroundAt>60000)lockIfSignedIn(true)", "Date.now()-backgroundAt>1200000)lockIfSignedIn(true)")
sub('docs/NEXT_SESSION.md', "## Where we are (29 Dec 2026)", """## Latest (29 Dec 2026, Claude chat)
- **Sync fixed in the cloud** (website-order sale merge, migration 20261229090000). Owner confirmed all 26 changes uploaded.
- Saved, **not yet in an APK**: "All money in it now" on Product page; same Product tab after unlock; lock after 20 minutes (was 1).
- Left: one refused record must not hold back unrelated uploads (`record-sync-processor.js`, the `break` after a failed batch);
  slow return to Sort after adding a product (cause not found); short freeze after sale/edit (measure first).

## Where we are (29 Dec 2026)""")
