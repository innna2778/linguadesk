"""Verify the ten display names agree, while the stored theme IDs stay stable."""
from pathlib import Path
import re
import sys
from html.parser import HTMLParser

EXPECTED = {
    "frutiger": "绿洲晨露",
    "fluent": "极光浮梦",
    "aero": "晴空海岸",
    "ancient-forest": "森林秘境",
    "volcanic-lava": "余烬之歌",
    "golden-autumn": "秋日暖阳",
    "lunar-surface": "月面静默",
    "christmas-eve": "雪夜星愿",
    "starry-universe": "星海巡游",
    "holy-light-temple": "圣光神殿"
}
class Buttons(HTMLParser):
    def __init__(self):
        super().__init__()
        self.key = None
        self.strong = False
        self.labels = {}
    def handle_starttag(self, tag, attrs):
        if tag == "button":
            self.key = dict(attrs).get("data-theme-choice")
        if tag == "strong" and self.key:
            self.strong = True
    def handle_data(self, data):
        if self.strong and self.key:
            self.labels[self.key] = data.strip()
    def handle_endtag(self, tag):
        if tag == "strong":
            self.strong = False
        if tag == "button":
            self.key = None

root = Path(sys.argv[1]) / "www"
parser = Buttons()
parser.feed((root / "index.html").read_text(encoding="utf-8"))
assert parser.labels == EXPECTED, parser.labels
themes = (root / "release-166/js/themes-231.js").read_text(encoding="utf-8")
for key, label in EXPECTED.items():
    assert (f'"{key}","{label}"' in themes or f"{key}:'{label}'" in themes), key
glass = (root / "release-166/js/glass-custom-rc19.js").read_text(encoding="utf-8")
assert "const names=[" + ",".join("'" + n + "'" for n in EXPECTED.values()) + "];" in glass
assert "const themes=[" + ",".join("'" + n + "'" for n in EXPECTED) + "];" in glass
assert "linguadesk-appearance-v1" in themes
assert "linguadesk-android-glass-v1" in glass
print("PASS: ten consistent theme names and unchanged preference IDs")
