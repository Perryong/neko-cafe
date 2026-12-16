# Neko Café

A small browser café with autonomous cats you can watch, follow, pet, feed and play with. Residents have needs, temperaments, friendships and journals, and the household is saved in your browser.

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # deterministic simulation tests
npm run test:e2e   # desktop + mobile Playwright (uses installed Chrome)
npm run build      # static site in dist/
```

URL options: `?cats=100` (stress population, 1–100; does not load or save), `?seed=42`.

Residents: open **Residents** to admit, rename, recolor, reorder or send cats out through the flap, and to read each cat's journal (favorite spots, companions, toy and six recent moments). Progress saves to `localStorage` under `neko-cafe/save`.

Controls: tap a cat to select · tap floor to send it · tap furniture to send it up · drag to orbit · scroll/pinch to zoom · drag the ball to throw · WASD/arrows steer (Shift runs) · Space pauses.

## Benchmark notes

Measured 2026-12-17 on an Apple M5 Pro, Chrome, 1920×1080, 10 s after a 3 s warm-up:
5 cats median 10.0 ms / p95 10.3 ms; 100 cats median 10.0 ms / p95 10.4 ms (display-capped).
Not yet measured on the spec's reference device (M1 MacBook Air, 60 s run).

Milestone 2, measured 2026-12-17 on an Apple M5 Pro, Chrome 159, 1920×1080, 60 s after a 10 s warm-up:
100 cats median 8.3 ms / p95 9.0 ms; 5 cats median 8.3 ms / p95 9.0 ms (capped by the 120 Hz display).
Budget is median ≤33.3 ms / p95 ≤50 ms at 100 cats. The spec's reference M1 MacBook Air is still unmeasured.
