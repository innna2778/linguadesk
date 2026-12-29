#!/usr/bin/env python3
"""Offline static smoke checks on generated assets; no Google account access."""
from pathlib import Path
import sys, subprocess, json, re
p=Path(sys.argv[1])/"www"
js=p/"release-166/js"
for name in ("app-release234.js","drive-v2-204.js","immersion-global-fullscreen-238.js","native-bridge.js","widget-bridge.js","widget-plan.js","wallpaper-overlay.js","voice-settings-233.js"):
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

# Verify that the new theme is a local full-resolution raster asset and stays day-only.
wall=p/"release-166/assets/wallpapers/fluent-aurora-day.webp"
data=wall.read_bytes()
assert data[:4]==b"RIFF" and data[8:12]==b"WEBP"
scenes=json.loads(re.search(r"const refs=(\{.*\});", (js/"classic-scenes-232.js").read_text()).group(1))
assert scenes["fluent/light"]["url"]=="release-166/assets/wallpapers/fluent-aurora-day.webp"
assert scenes["fluent/dark"]["url"]!=scenes["fluent/light"]["url"]
assert sum(s["url"]==scenes["fluent/light"]["url"] for s in scenes.values())==1
css=(p/"release-166/css/classic-scenes-232.css").read_text()
assert ':root[data-theme="fluent"][data-mode="light"]{--classic-photo:url("../assets/wallpapers/fluent-aurora-day.webp")' in css
fixed=(p/"release-166/css/fixed-wallpaper-234.css").read_text()
assert "position: fixed;" in fixed
assert "background-image: var(--ld-wall-image);" in fixed
assert "background-size: cover;" in fixed
assert "--ld-wall-wash" not in fixed and "background-image: linear-gradient" not in fixed
assert "min-aspect-ratio" not in fixed and "auto 100%" not in fixed
assert "53%, transparent" in fixed and "backdrop-filter: blur(3px)" in fixed
assert "65%, transparent" in fixed and "68%, transparent" in fixed
assert "prefers-reduced-transparency: reduce" in fixed
print("PASS: local Aurora day portrait is bundled; theme and mode scope verified")

music=(js/"immersion-global-fullscreen-238.js").read_text()
assert "audio:o?.audio!==false" in music and "settings.audio=!!want;save()" in music and "musicRpc('musicSet'" in music
assert "if(settings.audio&&!document.hidden)void toggleAudio(true)" in music
assert "mergeSandboxProgress" in app and "sandboxOffer" in app and "reminderConfigure" in app
print("PASS: Android-only persisted music and isolated progress/reminder bridge")

# Aero day must remain a bundled fallback even without the live server.
coast=p/"release-166/assets/wallpapers/aero-coast-day.webp"
assert coast.read_bytes()[:4]==b"RIFF" and coast.read_bytes()[8:12]==b"WEBP"
assert scenes["aero/light"]["url"]=="release-166/assets/wallpapers/aero-coast-day.webp"
assert scenes["aero/dark"]["url"]!=scenes["aero/light"]["url"]
assert "wallpaper-overlay.js" in (p/"index.html").read_text()
assert "connect-src 'self'" in (p/"index.html").read_text()
print("PASS: Aero Coast day fallback, Android wallpaper bridge and unchanged CSP")

# The app-internal brand is copied directly from the native launcher asset.
html=(p/"index.html").read_text()
brand=p/"icons/linguadesk-native-brand.png"
assert brand.read_bytes()[:8]==b"\x89PNG\r\n\x1a\n"
assert html.count('src="icons/linguadesk-native-brand.png"')==2
assert 'type="image/png"' in html and 'src="icons/icon.svg?v=aero8"' not in html
assert html.index('night-effects-rc3.js')<html.index('immersion-global-fullscreen-238.js')
subprocess.run(["node","--check"],input=(js/"night-effects-rc3.js").read_bytes(),check=True)
assert "globalThis.LinguaThemeMotionRC12?.draw(paint,id,now,w,h,dark)" in music
assert "if(id==='aero'){globalThis.LinguaCoastEffects?.draw(paint,now,w,h,dark);frame=requestAnimationFrame(draw);return;}" in music
assert "else if(id==='aero')" not in music
assert "particles.forEach" not in music and "paint.arc(p.x,p.y,r,0,Math.PI*2)" not in music
assert html.index("theme-motion-rc12.js")<html.index("immersion-global-fullscreen-238.js")
night=p/"release-166/assets/wallpapers/aero-coast-night.webp"
assert night.read_bytes()[:4]==b"RIFF" and night.read_bytes()[8:12]==b"WEBP"
assert scenes["aero/dark"]["url"]=="release-166/assets/wallpapers/aero-coast-night.webp"
print("PASS: native brand, day/night coast effect routing and Aero Coast night fallback")

nav=(js/"nav-rail.js").read_text()
reader=(js/"dual-reader-234.js").read_text()
assert "updateProgress(g.start+dx/g.travel)" in nav and "setPointerCapture" in nav
assert "p.inert=!active" in reader and "Math.abs(i-index)===1" in reader
assert "paintTurn(turn.to?distance" in reader and "img.decode" in reader
assert "touchEnd(e)" not in reader
subprocess.run(["node","--check"],input=nav.encode(),check=True)
subprocess.run(["node","--input-type=module","--check"],input=reader.encode(),check=True)
assert "function measure()" in reader and "geometryObserver" in reader
assert "function commit()" in nav and "sidebar.style.setProperty" in nav
perf=(p/"release-166/css/performance-rc8.css").read_text()
assert "clip-path:inset" in perf and "data-ld-perf-blur" in perf
assert 'id="ld-perf-on"' in html and 'id="immersion-background"' in html
print("PASS: drawer, reader, diagnostics and native music bridge")

assert "ld-layout-veil" in perf and "coverVeil" in nav and "revealVeil" in nav
assert "ld-perf-transition" in html
print("PASS: theme veil, diagnostic bypass and single-commit transition wiring")

voice=(js/"voice-settings-233.js").read_text()
assert "nativeRpc('ttsSpeak'" in voice and "nativeRpc('ttsStop'" in voice
assert "nativeRpc('ttsVoices'" in voice and 'id="voice-native-settings"' in html
print("PASS: Android system TTS bridge and settings overlay")
# Verify the generated Android entry, not just the source web app.
term=(js/"term-speech-243.js").read_text()
assert "vocabSpeechButton(l.lang,v.term)" in app
assert "vocabSpeechButton(l.lang,v.term)" in (js/"chemistry-235.js").read_text()
assert "vocabSpeechButton(card.lang,card.front,{review:true})" in app
assert "canSay:(text,lang)=>!!termSpeech(lang,text)" in app
assert "api.canSay(term,r.lang)" in (js/"lookup-l2.js").read_text()
assert "lang:'en',technical:true" in term and "['ro','de','en'].includes(l)" in voice
print("PASS: science term playback in course, FSRS review and native lookup with English TTS")


oasis=(js/"oasis-night-rc11.js").read_text()
subprocess.run(["node","--check"],input=oasis.encode(),check=True)
assert "LinguaOasisNightEffects?.draw" in music and "if(id==='frutiger'&&dark" in music
assert html.index('oasis-night-rc11.js')<html.index('immersion-global-fullscreen-238.js')
assert "nativeRpc('piperSpeak'" in voice and "nativeRpc('piperWarm'" in voice
assert "new Worker" not in voice and "piper-worker-233" not in voice
assert 'id="voice-model-install"' in html and 'id="voice-model-remove"' in html
assert "prewarmPiper(l.lang)" in app
assert (p/"third-party/sherpa-onnx-LICENSE.txt").is_file()
print("PASS: RC11 native model manager, real-time Piper bridge, no browser inference, Oasis night sprite route")

# Android system mode: native resolved value, no persistence of the resolved mode.
theme=(js/"themes-231.js").read_text()
subprocess.run(["node","--check"],input=theme.encode(),check=True)
assert "nativeSystemMode||(media?.matches" in theme and "setSystemMode:(mode)" in theme
assert "if(selected.mode==='system')apply()" in theme
print("PASS: native Android theme mode receiver")
