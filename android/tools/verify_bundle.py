#!/usr/bin/env python3
"""Offline static smoke checks on generated assets; no Google account access."""
from pathlib import Path
import sys, subprocess
p=Path(sys.argv[1])/"www"
js=p/"release-166/js"
for name in ("app-release234.js","drive-v2-204.js","immersion-global-fullscreen-238.js","native-bridge.js","widget-bridge.js","widget-plan.js"):
    subprocess.run(["node","--input-type=module","--check"],input=(js/name).read_bytes(),check=True)
app=(js/"app-release234.js").read_text()
drive=(js/"drive-v2-204.js").read_text()
assert "if(false&&'serviceWorker'" in app
assert "window.LinguaAndroidOpen" in app
assert "await replaceLocal(merged)" in app
assert "await drive.pushData(next" not in app
assert "await drive.copyDataBackup(" not in app
assert "nativeRpc('driveGet'" in drive
assert "&&path.startsWith" not in drive
assert "options.method||'GET'" in drive
assert "initTokenClient" not in drive
assert "Content-Security-Policy" in (p/"index.html").read_text()
print("PASS: generated Android bundle parses; native read-only path and widget bridge present")
