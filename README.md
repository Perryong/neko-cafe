# Neko Café

**Play it:** https://perryong.github.io/neko-cafe/

A small browser café with autonomous cats you can watch, follow, pet, feed and play with. Residents have needs, temperaments, friendships and journals, and the household is saved in your browser.

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # deterministic simulation tests
npm run test:e2e   # desktop + mobile Playwright (uses installed Chrome)
npm run build      # static site in dist/, plus dist/neko-cafe.html
npm run build:offline  # only the single-file build
```

**Offline copy:** use **Download offline copy** on the site, or build it: `dist/neko-cafe.html` is the whole café in one file (about 0.94 MB: code, styles and fonts inlined). Open it in Chrome or Edge straight from disk — no server or network needed. Saves are kept per file location in that browser. Third-party licenses are in `THIRD_PARTY_NOTICES.md` and in a comment at the top of the file.

**Hosting:** every push to `main` runs the tests and publishes `dist/` to GitHub Pages (`.github/workflows/pages.yml`).

URL options: `?cats=100` (stress population, 1–100; does not load or save), `?seed=42`.

Residents: open **Residents** to admit, rename, recolor, reorder or send cats out through the flap, and to read each cat's journal (favorite spots, companions, toy and six recent moments). Progress saves to `localStorage` under `neko-cafe/save`.

Room: open **Room** to choose local time, a manual hour or an accelerated day (one hour every 15 s), the weather (clear, cloudy, rainy, stormy), the lights and **Quiet cats**. Cats sunbathe in the window light, watch the rain, hide from thunder, scratch the post, sit in the box, and sometimes knock things off the shelf. **Mute** silences the synthesized rain and thunder; sound only starts after you interact with the page.

Rearrange: press **Rearrange** (or `E`) to move the furniture. Time pauses and the view looks down on the room. Drag the sofa, stool, coffee table, scratching post, box, litter tray, water bowl or palm; it snaps to a 25 cm grid. Select a piece and press **Rotate** (`R`) to turn it, or nudge it with the arrow keys. A spot that would overlap something, leave the room or cut cats off from food, water, the litter tray, a perch or the cat flap springs back with the reason. **Undo** (Ctrl/⌘+Z), **Reset layout**, **Cancel** (Esc) and **Done** (Enter). Cats on a piece you move ride along; cats in the way step aside. The layout is saved with your café.

Motion viewer: **Motion viewer** plays scripted clips (walk, turn, crossing, jump up, jump down, grooming) on a grid. Step frame by frame with the buttons or ←/→, scrub, change speed, and overlay paw contacts, shoulder and hip paths, and hind-leg joints with hock angles. Esc returns to the café exactly as you left it.

Controls: tap a cat to select · tap floor to send it · tap furniture to send it up · drag to orbit · scroll/pinch to zoom · drag the ball to throw · WASD/arrows steer (Shift runs) · Space pauses.

## Benchmark notes

Measured 2026-12-17 on an Apple M5 Pro, Chrome, 1920×1080, 10 s after a 3 s warm-up:
5 cats median 10.0 ms / p95 10.3 ms; 100 cats median 10.0 ms / p95 10.4 ms (display-capped).
Not yet measured on the spec's reference device (M1 MacBook Air, 60 s run).

Milestone 2, measured 2026-12-17 on an Apple M5 Pro, Chrome 159, 1920×1080, 60 s after a 10 s warm-up:
100 cats median 8.3 ms / p95 9.0 ms; 5 cats median 8.3 ms / p95 9.0 ms (capped by the 120 Hz display).
Budget is median ≤33.3 ms / p95 ≤50 ms at 100 cats. The spec's reference M1 MacBook Air is still unmeasured.
