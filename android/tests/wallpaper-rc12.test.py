from pathlib import Path
from PIL import Image
import sys,json,re,hashlib
p=Path(sys.argv[1])/'www'/'release-166'
classic=json.loads(re.search(r'const refs=(\{.*\});',(p/'js/classic-scenes-232.js').read_text()).group(1))
assert len(classic)==6
paths={}
for k,v in classic.items():
    assert v['url'].startswith('release-166/assets/wallpapers/')
    paths[k]=p.parent/v['url']
css=(p/'css/wallpaper-rc12.css').read_text()
for k,mode,relative in re.findall(r':root\[data-theme="([^"]+)"\]\[data-mode="([^"]+)"\]\{--concept-art:url\("(.*?)"\)',css):
    paths[k+'/'+mode]=(p/'css'/relative).resolve()
assert len(paths)==18 and len(set(paths.values()))==18
for k,fn in sorted(paths.items()):
    with Image.open(fn) as im:
        im.load();w,h=im.size
        assert im.format=='WEBP' and min(w,h)>=720 and max(w,h)>=1280,(k,w,h)
        print(k,w,h,hashlib.sha256(fn.read_bytes()).hexdigest())
assert hashlib.sha256(paths['ancient-forest/light'].read_bytes()).hexdigest()=='1dcb591e8e5e7233b4f5780cc117ce264a21b478509d012b4c2d7392fea84a18'
assert hashlib.sha256(paths['ancient-forest/dark'].read_bytes()).hexdigest()=='64fe22ea55fee1676f460d7877cfcf28e6bfc91bcbc89f6620f2465e0a600313'
print('PASS: all 18 distinct portrait scenes present, local, fully decodable and HD')
