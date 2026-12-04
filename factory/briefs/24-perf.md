# 24-perf: Quiet when idle, instant when switching floors

The owner's report: switching Level 1 / Level 2 / Both floors has a slight lag, and the Mac's fan spins up while the app is open. The cause is in `src/scene/Scene.tsx`: the `<Canvas>` uses the default `frameloop="always"`, so it renders at the display's refresh rate (up to 120 Hz) even when nothing moves, through shadows, N8AO at high quality, SMAA and 4x MSAA, with about 25 `useFrame` hooks running every frame.

- **Render on demand:** `frameloop="demand"` and `invalidate()` from everything that moves (camera easing, pin drops, hover lift, pulses, the pipe, floor transitions, labels). Animations keep invalidating until they settle; then the GPU goes quiet. Stop completely when the tab is hidden (`document.hidden`).
- **Cheaper frames:** cap the devicePixelRatio sensibly; shadows `autoUpdate = false` with an update when geometry or floors change; keep AO and SMAA, but consider running them only when the scene is still (or a lighter setting while moving) if it doesn't change how stills look.
- **No lag on floor switches:** find what happens on click (remounts, geometry rebuilt, shader compiles, texture uploads) with the Performance API. Build both floors once and keep them, pre-compile (`gl.compile`), and move any heavy work out of the click.
- **The look must not change.** Compare before and after screenshots of the same views; they should match.
- Stay in `src/scene/` plus the Canvas setup; lanes 25 and 26 are redesigning the panels in parallel.

Measure before and after, in Chrome with the GPU, locally (`npm run dev`, `http://localhost:5191/?standin`, then load the sample office) and on the demo site: frames rendered per second while idle for 10 s (target near 0), the longest main-thread task during a floor switch (target under 50 ms), fps during an orbit (60+), and the time from click to the floor being settled.

Done when:
- The numbers above, before and after, are in `app/proof/24-REPORT.md`, with matching screenshots, and the gate passes.
