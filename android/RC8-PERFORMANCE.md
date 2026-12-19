# Android RC8: independent performance candidate

Baseline: android/release-candidate @ 278d9ecd4a4c2d223cb4721f29fa337f47739ddb.
No root site assets, course payloads, Drive schemas or signing keys modified.

- Drawer: fixed expanded-size panel clipped to the finger, animation-scoped variables; main grid width commits once. Side tint is maintained; live blur temporarily omitted on the moving rail only and restored on settlement. Existing phone overlay / tablet push final positions remain. Temporary main transform during desktop travel is intentional.
- Reader: vertical geometry cached and invalidated by ResizeObserver, orientation, details and image load; binary search the current section. Marker geometry updates only when invalidated; footer button/status writes only on changes. Adjacent page preloading and formula priority retained.
- Particles: existing 30fps / 1.5 DPR cap and hidden-page pause preserved; coalesced resize. Wallpaper is still a single fixed full-resolution raster. No source resolution or theme assets changed.
- Appearance: opt-in frame sampler (browser rAF, not display/GPU present FPS); P95 ms, >25ms count, WebView hardware-acceleration observation. Independent transient disable switches for glass/particles/wallpaper. All default off.
- Music: local original scores are rendered at build time with the same score, envelope, oscillators, panning and tempo. Texture seed and lowpass implementation differ slightly from browser synthesis. Eight-bar circular tails, stereo Ogg Vorbis; no network audio. One Android service/MediaPlayer, media session, audio focus, headphone disconnection pause, speech ducking, background toggle, task removal stop, no restart after process termination. Android notification/lock-screen rendering is OS-dependent. Audio playback and transitions still require device testing.
- Build prerequisites: Python 3 with NumPy, Node.js, ffmpeg (libvorbis, or Python imageio-ffmpeg fallback); same existing Gradle/JDK/SDK pipeline. CI creates the audio from source, so no audio blobs or credentials committed.
- Comparison: CI runs real-time headless Chrome on the same synthetic 36-section lesson for RC7 vs RC8, at 500 and 1100 CSS pixels; measures rAF intervals, layout and style counts/durations. Not a Samsung device benchmark; actual GPU frame presentation requires Android profiling.
