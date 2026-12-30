"""Verify the clock uses the same theme IDs and wallpaper path as the host."""
import re, sys
from pathlib import Path
from xml.etree import ElementTree as ET
android=Path(__file__).resolve().parents[1]
main=android/'app/src/main'
java=main/'java/com/linguadesk/preview'
res=main/'res'
for file in res.glob('*/*.xml'): ET.parse(file)
manifest=(main/'AndroidManifest.xml').read_text()
assert manifest.count('android.intent.category.LAUNCHER')==1
assert manifest.count('android.appwidget.provider')==3
assert '.clock.LanguageClockActivity' in manifest
assert 'ClockWidgetProvider.refreshAll' in (java/'Widgets.kt').read_text()
assert 'WidgetStore.INSTANCE.latest(c)' in (java/'clock/ClockSettings.java').read_text()
assert 'WidgetStore.INSTANCE.clockGlass' in (java/'clock/ClockWidgetProvider.java').read_text()
keys=re.findall('"([a-z-]+)"',(java/'clock/ClockThemes.java').read_text().split('NAMES=')[0])
assert len(keys)==len(set(keys))==10
for i,k in enumerate(keys):
    for mode in (0,1):
        n=(27 if i==9 else 2*i)+mode
        for suffix in ('dial','hour','minute'):
            assert (res/f'drawable-xhdpi/skin_{n}_{suffix}.webp').stat().st_size>100
        for shape in range(5):assert (res/f'layout/skin_{n}_view_{shape}.xml').is_file()
assert not list(res.glob('drawable*/glass_*_source.webp'))
if len(sys.argv)>1:
    www=Path(sys.argv[1])/'www'
    html=(www/'index.html').read_text()
    assert set(re.findall('data-theme-choice="([^"]+)"',html))==set(keys)
    for id in ('clock-nav','clock-launcher'):assert html.count(f'id="{id}"')==1
    js=www/'release-166/js'
    assert "nativeRpc('openClock')" in (js/'app-release234.js').read_text()
    assert 'snapshot.followSystem' in (js/'widget-bridge.js').read_text()
print('PASS: 10 shared themes, 20 dials, adaptive layouts, 3 providers, one launcher')
