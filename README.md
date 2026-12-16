# Neko Café

A small browser café with five autonomous cats you can watch, follow, pet, feed and play with.

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # deterministic simulation tests
npm run test:e2e   # desktop + mobile Playwright (uses installed Chrome)
npm run build      # static site in dist/
```

URL options: `?cats=100` (stress population, 1–100), `?seed=42`.

Controls: tap a cat to select · tap floor to send it · tap furniture to send it up · drag to orbit · scroll/pinch to zoom · drag the ball to throw · WASD/arrows steer (Shift runs) · Space pauses.

## Benchmark notes (Milestone 1)

Measured 2026-12-17 on an Apple M5 Pro, Chrome, 1920×1080, 10 s after a 3 s warm-up:
5 cats median 10.0 ms / p95 10.3 ms; 100 cats median 10.0 ms / p95 10.4 ms (display-capped).
Not yet measured on the spec's reference device (M1 MacBook Air, 60 s run).
