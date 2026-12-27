"""Android mode selector, persisted preference and actual packaged assets."""
import hashlib, json, sys, zipfile
from pathlib import Path
root=Path(sys.argv[1])/"www"
page=(root/"index.html").read_text()
js=(root/"release-166/js/immersion-global-fullscreen-238.js").read_text()
assert 'id="immersion-edition"' in page and '<option value="extended">' in page and '<option value="classic">' in page
assert "edition:o?.edition==='classic'?'classic':'extended'" in js
assert "edition:settings.edition" in js and "edition.addEventListener('change'" in js
assert "settings.edition=edition.value==='classic'?'classic':'extended';save();gainUpdate()" in js
assert "background:settings.background,speaking,force" in js
assert "theme:theme(),edition:settings.edition" in js
assert "holy-light-temple" in js and "共用秋日暖阳配乐" not in js
if len(sys.argv)>2:
    with zipfile.ZipFile(sys.argv[2]) as z:
        keys={"frutiger","fluent","aero","ancient-forest","volcanic-lava","golden-autumn","lunar-surface","christmas-eve","starry-universe","holy-light-temple"}
        data=json.loads(z.read("assets/music/extended/manifest.json"))
        assert {x["key"] for x in data}==keys
        for m in data:
            assert 180<=m["duration"]<=300 and m["peak_dbfs"] <= -1
            key=m["key"]
            for path in ("assets/music/"+key+".ogg","assets/music/extended/"+key+".mp3"):
                info=z.getinfo(path)
                assert info.compress_type==zipfile.ZIP_STORED and info.file_size>10000, path
            assert z.getinfo("assets/music/extended/"+key+".mp3").file_size==m["size"]
        holy=next(m for m in data if m["key"]=="holy-light-temple")
        for path, checksum in [("assets/music/holy-light-temple.ogg",holy["classic_sha256"]),("assets/music/extended/holy-light-temple.mp3",holy["sha256"])]:
            assert hashlib.sha256(z.read(path)).hexdigest()==checksum
            assert z.read(path)!=z.read(path.replace("holy-light-temple","golden-autumn"))
        assert z.testzip() is None
print("PASS RC24: persisted music edition and bundled assets (when APK provided)")
