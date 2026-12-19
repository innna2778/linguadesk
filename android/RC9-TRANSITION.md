# RC9 drawer layout handoff
Based on signed RC8 a732969b8e502a3fe82fcd3f9c7444aba52694bd.
User reported much higher real-device frame rate, but an abrupt width commit.
During desktop drawer settle, the last 90 ms fade in a fixed theme-colored
veil. The grid commits once at peak coverage; a 180 ms composited vertical
reveal exposes the new layout from top to bottom. Only opacity/translate3d of
the veil change, using Web Animations compositor playback where available.
The veil starts at the target content edge and cannot overlap the settled rail. No raster screenshots, blur, continuous width change or extra
layout pass. The nine palettes use the existing light/dark glass surface.
Phone overlay stays RC8, cancellation/rapid reversal clean up immediately,
prefers-reduced-motion bypasses, diagnostic toggle can disable the effect.
CI re-runs RC8 and RC9 side by side in Chrome, and tests one commit, coverage,
nine palettes, interruptibility and all RC8 gesture/reader regressions.
Native audio, Drive, lessons, wallpapers and all root web files unchanged.
