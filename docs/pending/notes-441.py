def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
sub('docs/NEXT_SESSION.md', "## Latest (29 Dec 2026, Claude chat)", """## Latest (29 Dec 2026, Claude chat)
- **APK 441 given to the owner** (has every "not yet in an APK" item below). Waiting for the owner to check it on the phone.
- Borrowed or paid-back POS money changes that day's opening float.""")
