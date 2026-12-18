# Room Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the player move and turn café furniture in a paused overhead edit mode, with cats using the new layout.

**Architecture:** `layout.ts` turns a list of placements (piece id, centre, quarter turns) into obstacles, cat spots and the route graph, and swaps the live layout in place so existing callers keep working. The simulation validates and applies layouts (riding and displaced cats, re-planning). The stage wraps each movable piece's meshes in a pivot group and adds an overhead drag mode; `main.ts` owns the edit session (history, buttons, messages, keys, save).

**Tech Stack:** TypeScript, Three.js 0.187, Vite 8, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-19-room-editor-design.md

## Global Constraints
- No new runtime dependencies. Simulation stays mesh- and input-free.
- The default layout reproduces today's room exactly; all existing tests stay green, seeded runs unchanged.
- Movable: `sofa, stool, coffee-table, scratch-post, cubby, palm, litter, water`. Fixed: `window-bed, wall-shelf, counter`, cat flap, walls.
- 90° turns only. Grid and nudge step 0.25 m. Edit mode pauses time.
- Wording is our own: button "Rearrange", bar buttons "Rotate", "Undo", "Reset layout", "Cancel", "Done".

## Review Focus
- A cat mid-jump onto a perch whose piece moves: it must not land in mid-air. Test: in Task 2, jumping cat onto the stool, move the stool, finish the jump → cat ends on the new landing or the floor.
- Undo after a drop that displaced a cat: the cat stays where it was set down (no teleport back into furniture). Test: Task 2 `undo keeps displaced cats on free floor`.
- Two simulations in one process (tests): each `createSimulation` applies its own layout (default if none). Test: Task 2 `a new simulation starts from its own layout`.
- Leaving edit mode by closing other dialogs / pressing Space: Space must not unpause while editing. Test: Task 5 `space does not resume while rearranging`.
- Touch: dragging a piece must not orbit the camera. Covered by Task 5 running on the mobile project.

---

### Task 1: Layout model

**Files:** Modify `src/layout.ts`. Test: create `tests/layout.test.ts`, `tests/fixtures/default-routes.json`.

**Interfaces — Produces:**
```ts
export type PieceId = 'sofa'|'stool'|'coffee-table'|'scratch-post'|'cubby'|'palm'|'litter'|'water'
export type Turn = 0|1|2|3
export interface Placement { id: PieceId; x: number; z: number; turn: Turn }
export const PIECES: { id: PieceId; label: string }[]          // labels: 'the sofa','the stool','the coffee table','the scratching post','the box','the palm','the litter tray','the water bowl'
export const DEFAULT_LAYOUT: Placement[]                         // centres of today's footprints, turn 0
export function layoutProblem(layout: Placement[]): string | null   // pure; null when valid
export function applyLayout(layout: Placement[]): void           // swaps live obstacles, spots, PERCHES points and route graph in place
export function currentLayout(): Placement[]                     // copy
export function isLayout(v: unknown): v is Placement[]            // shape check: every piece once, finite x/z, turn 0–3
```
Geometry rule: a quarter turn maps a local offset `(dx,dz)` to `(-dz,dx)`; meshes use `rotation.y = -turn·π/2`. For turn 0 a point moves by `p + (centre − defaultCentre)` (exact for the default). Footprints: today's `OBSTACLES` boxes; litter `(4.775,5.525,3.525,4.075)` and water `(-3.37,-2.93,-1.67,-1.23)` are overlap-only (not route obstacles). Room bounds for footprints: x ∈ [-5.9, 6], z ∈ [-4.4, 4.5]. Spots that move: perch approach+landing (sofa, stool, coffee-table), `POST_SPOT` (scratch-post), `HIDE_SPOT`+`BOX_INSIDE` (cubby), `LITTER_SPOT` (litter), `WATER_SPOT` (water).

Problem messages (exact): `The stool would overlap the coffee table.` · `The stool has to stay inside the room.` · `That would block the way to the scratching post.` (targets: perch labels, `the scratching post`, `the box`, `the litter tray`, `the water bowl`, `the window`). Reachability: every target spot walkable and routable from `FLAP`.

- [ ] **Step 1:** Record `tests/fixtures/default-routes.json` from the current code: `route()` results for 12 fixed point pairs plus `isWalkable` for a 0.5 m grid. Commit nothing yet.
- [ ] **Step 2: Failing tests** in `tests/layout.test.ts`:
  - `default layout reproduces the fixed room` — after `applyLayout(DEFAULT_LAYOUT)`, routes and walkability equal the fixture exactly; `layoutProblem(DEFAULT_LAYOUT)` is null.
  - `moving the sofa moves its perch and footprint` — sofa z −1: sofa landing and approach z each −1; old sofa centre walkable, new centre not.
  - `a quarter turn rotates spots around the piece` — scratch-post turn 1 → `POST_SPOT` = (−5, 2.0) (±1e-9).
  - `problems name the piece and the reason` — the three messages above (stool onto the coffee table; stool at x 7; stool centred (−3.9, 1.3) covers the post spot).
  - `isLayout rejects bad shapes` — missing piece, duplicate, NaN, turn 4.
  - `afterEach(() => applyLayout(DEFAULT_LAYOUT))`.
- [ ] **Step 3:** `npx vitest run tests/layout.test.ts` → FAIL (exports missing).
- [ ] **Step 4:** Implement. Keep `OBSTACLES`, `PERCHES`, spot constants and `isWalkable/route/distance` exported with the same names; build `solid/corners/edges` from a layout; `layoutProblem` builds a temporary graph.
- [ ] **Step 5:** `npm test` → all pass. Commit `feat: furniture layout model`.

### Task 2: Simulation arranges and re-plans

**Files:** Modify `src/simulation.ts`. Test: create `tests/arrange.test.ts`.

**Interfaces — Consumes:** Task 1. **Produces:**
```ts
Population: { residents; active; torn?; layout?: Placement[] }   // createSimulation applies layout ?? DEFAULT_LAYOUT
sim.layout(): Placement[]
sim.arrange(layout: Placement[]): string | null   // null = applied; otherwise reason, nothing changed
sim.replan(): void                                 // every cat drops walk/goal/queued command; mid-jump cats finish the jump first
```
Arrange order: `layoutProblem` → reject. Simulate on the candidate: cats sitting on a moved perch and boxed cats ride along (keep seats); floor cats, ball, plushes, treat dish, fallen props and toy homes that are not walkable are set on the nearest walkable point (spiral search, 0.1 m steps, ≤3 m); then every floor cat must route to `FLAP`, else `That would shut <Name> in.` and nothing changes. A cat mid-jump onto a moved perch has its jump end retargeted to the new landing. Bumps `sim.version`.

- [ ] **Step 1: Failing tests** (`afterEach(() => applyLayout(DEFAULT_LAYOUT))`):
  - `a moved scratching post gets used where it is` — post to (2, −0.5); with the room-objects need cycling (seed 6), some cat is `scratching` within 0.6 m of the new `POST_SPOT` within 600 s.
  - `a cat napping on the sofa rides along` — perch a cat on the sofa, arrange sofa z −0.5 → cat at the new landing, still `perching`/resting, reservation intact (a second `perch` command onto the sofa still respects capacity 2).
  - `a boxed cat rides along with the box`.
  - `a cat under a dropped piece is set down beside it` — stool dropped on a floor cat and the ball → both walkable afterwards, each within 1.5 m of where they were.
  - `shutting a cat in is refused` — cat at (−5.5, 4.1); stool at (−4.0, 4.05) → `That would shut Miso in.`; layout unchanged.
  - `undo keeps displaced cats on free floor`, `a cat mid-jump lands on the moved perch`, `a new simulation starts from its own layout`, `replan clears plans`.
- [ ] **Step 2:** `npx vitest run tests/arrange.test.ts` → FAIL.
- [ ] **Step 3:** Implement. **Step 4:** `npm test` → all pass. Commit `feat: cats follow a rearranged room`.

### Task 3: Saved layout

**Files:** Modify `src/save.ts`, `src/main.ts`. Test: `tests/save.test.ts`.
**Interfaces:** `World` gains `layout: Placement[]`. Load: missing → `DEFAULT_LAYOUT` (no repair); `!isLayout || layoutProblem` → default, `recovered`.
- [ ] **Step 1: Failing tests:** `a moved layout round-trips`, `an old save gets the default layout without a repair`, `an impossible layout falls back to the default`.
- [ ] **Step 2:** FAIL → implement (main passes `loaded.data.world.layout` into the population and persists `sim.layout()`) → `npm test` PASS. Commit `feat: save the room layout`.

### Task 4: Furniture meshes follow the layout

**Files:** Modify `src/room.ts` (a `piece` tag per movable section joins the instancing key; meshes get `userData.piece`), `src/world-view.ts` (bowl → `water`, tray → `litter`, positioned at today's spots), `src/stage.ts`.
**Interfaces:** stage wraps tagged meshes in pivots (`outer.position = centre`, `outer.rotation.y = -turn·π/2`, `inner.position = -defaultCentre`) and re-syncs when `sim.layout()` changes; `stage.pieceAt(id): {x,z}` (world centre of the piece's bounding box) for tests.
- [ ] **Step 1: Failing e2e** `tests/editor.e2e.ts` → `furniture meshes follow the layout`: `neko.sim.arrange(...)` moving the sofa by z −1 → `stage.pieceAt('sofa').z` decreases by 1 (±0.05); perch click on the moved sofa still targets the new landing.
- [ ] **Step 2:** FAIL → implement → PASS; full Playwright green (default room renders identically: existing tests). Commit `feat: furniture meshes follow the layout`.

### Task 5: Rearrange mode

**Files:** Modify `src/stage.ts`, `src/main.ts`, `src/style.css`, `src/icons.ts` (lucide `sofa`, `rotate-cw`, `undo-2`), `README.md`. Test: `tests/editor.e2e.ts`.
**Interfaces:** `stage.edit(on: boolean, hooks?: { grab(id): void; drag(id, x, z): void; drop(id, x, z): void })` — on: camera eases to overhead (polar ≈ 0, zoom fits the room), orbit off, drag on the floor plane moves the piece mesh by the pointer delta snapped to 0.25 m, selected piece outlined; off: restores camera, target, zoom, polar limits. Main: `#rearrange` header button and `E`; edit bar with Rotate, Undo, Reset layout, Cancel, Done and an `aria-live` message line. Keys while editing: `R` rotate, arrows nudge 0.25 m, Ctrl/Cmd+Z undo, `Esc` cancel, `Enter` done; café shortcuts (Space, steering, V, J) off. Session: original layout, history stack; every change goes through `sim.arrange`; a refused change springs back and shows the reason. Done/Cancel call `sim.replan()`, restore the pause state, persist.
- [ ] **Step 1: Failing e2e tests:** `rearrange pauses and shows the overhead bar` · `dragging the sofa moves it on the grid` · `a bad drop springs back with a reason` · `rotate, undo and reset` · `cancel restores the room; done keeps it across a reload` · `space does not resume while rearranging`.
- [ ] **Step 2:** FAIL → implement → PASS on desktop and mobile; `npm test` green; README "Rearrange" section. Commit `feat: rearrange the café furniture`.
