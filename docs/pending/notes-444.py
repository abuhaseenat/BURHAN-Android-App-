def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
sub('docs/NEXT_SESSION.md', "## Latest (29 Dec 2026, Claude chat)", """## Latest (29 Dec 2026, Claude chat)
- **APK 444 given to the owner (31 Dec)**: has every "not yet in an APK" item below. Waiting for phone check.
  Also waiting: owner's correction of the 29 and 30 Dec POS records.""")
