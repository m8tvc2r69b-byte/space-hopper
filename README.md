# Space Hopper

A personal, ad-free vertical endless jumper. Vanilla HTML/CSS/JS + canvas, no build step.
No ads, analytics, accounts or network requests; works offline as a PWA.

- Play: tilt to steer, tap to shoot. Desktop: ←/→ or A/D, click to shoot, P to pause.
- `?debug` in the URL: FPS, hitboxes, difficulty level, and keys
  `W` wormhole · `M` monster · `1` spring · `2` trampoline · `3` propeller · `4` jetpack · `G` god mode · `T` theme.
- All tuning numbers: `js/config.js`. Colours: `js/palette.js`.

## Checks
```
node tools/check-reachability.mjs 1000000 3   # path is always reachable, every mode
python3 -m http.server 8765 & node tools/smoke-test.mjs http://localhost:8765/
```

## Deploy
`node tools/stamp-version.mjs` (new service-worker cache version), commit, push to `main`.
GitHub Pages serves the repo root.
