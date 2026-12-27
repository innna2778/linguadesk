"""Verify all 20 actual offline background files and native sizing/layout contract."""
from pathlib import Path
from xml.etree import ElementTree as ET
import sys
root=Path(__file__).resolve().parents[1]
res=root/'app/src/main/res'
web=Path(sys.argv[1])/'www/release-166/assets/wallpapers'
themes=('frutiger','fluent','aero','ancient-forest','volcanic-lava','golden-autumn','lunar-surface','christmas-eve','starry-universe','holy-light-temple')
special={'aero/light':'aero-coast-day.webp','aero/dark':'aero-coast-night.webp','frutiger/dark':'frutiger-midnight-city.webp','fluent/light':'fluent-aurora-day.webp'}
files=[web/special.get(f'{t}/{m}',f'rc12/{t}-{m}.webp') for t in themes for m in ('light','dark')]
assert len(set(files))==20 and all(p.is_file() and p.stat().st_size>20000 for p in files)
a='{http://schemas.android.com/apk/res/android}'
for n in ('progress','course'):
    cfg=ET.parse(res/f'xml/{n}_widget.xml').getroot()
    assert cfg.get(a+'resizeMode')=='horizontal|vertical'
    assert int(cfg.get(a+'minResizeWidth')[:-2])<int(cfg.get(a+'minWidth')[:-2])<250
    assert int(cfg.get(a+'minResizeHeight')[:-2])<int(cfg.get(a+'minHeight')[:-2])
for n in ('progress','courses','compact'):
    layout=ET.parse(res/f'layout/widget_{n}.xml').getroot()
    assert layout.get(a+'clipToOutline')=='true'
    bg=next(e for e in layout.iter('ImageView') if e.get(a+'id')=='@+id/widget_bg_image')
    assert bg.get(a+'scaleType')=='centerCrop'
assert len([e for e in ET.parse(res/'layout/widget_courses.xml').iter('TextView') if e.get(a+'id','').startswith('@+id/course_')])==8
for file in ('widget_glass_clip.xml','widget_glass_frame.xml'):
    assert ET.parse(res/'drawable'/file).find('corners').get(a+'radius')=='22dp'
print('PASS: 20 bundled wallpapers; flexible provider minima; all layouts crop without stretching; independent 22dp frame; eight adaptive course rows')
