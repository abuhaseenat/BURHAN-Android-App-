# The old activity list is hidden (replaced by burhan-activity.js) but was rebuilt on every save.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))

sub('www/index.html', """  const el=$('generalActivity');if(!el)return;
  let events=[];""", """  const el=$('generalActivity');if(!el||el.closest('.bza-old'))return;
  let events=[];""")
sub('docs/NEXT_SESSION.md', "- Left: slow", "- Saved, not yet in an APK: saving is faster (hidden old activity list no longer rebuilt).\n- Ask before building the APK. Still to check on the phone: slow")
