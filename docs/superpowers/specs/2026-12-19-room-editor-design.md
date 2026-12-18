# Room editor — design

Tracking issue: https://github.com/Perryong/neko-cafe/issues/1 (first of two picks; the two-cat play-fight mode follows as its own design).

## Intent

Let the player rearrange the café's furniture so the cats use the room differently. The point is behaviour, not decoration: moving a piece should visibly change where cats walk, nap, scratch, drink and hide. A sofa dragged into the window light becomes a sunny nap spot. A post moved to the far wall changes the routes cats take to scratch.

The feature is inspired by the reference app's furniture arranging. Everything we build stays original (names, room, art, labels, look).

## Goals

1. **Edit mode in the 3D room.** A Room editor button (and a key) enters edit mode. Time pauses and the camera eases to an overhead view of the floor. Leaving edit mode returns the camera to where it was and restores the previous pause state.
2. **Move and rotate.** Drag a movable piece across the floor. It follows the pointer and snaps to a grid. R (and a Rotate button for touch) turns the selected piece 90° clockwise. Keyboard arrows nudge the selected piece one grid step.
3. **Movable pieces:** sofa, stool, coffee table, scratching post, box (cubby), litter tray, water bowl, palm plant. **Fixed:** window bench and wall shelf (they belong to the window and wall), counter, cat flap, walls.
4. **Cats follow the layout.** Every spot tied to a piece moves and turns with it: perch approach and landing points (sofa, stool, coffee table), the scratching spot, the box opening and inside, the litter and water spots. Obstacles and the walking-route graph are rebuilt from the new layout. Sunbathing still keys off the window light on the floor, so a perch placed in the light becomes a sunny spot.
5. **Valid layouts only.** A drop is refused, and the piece springs back with a one-line message saying why, if the piece would:
   - overlap another piece, a fixed piece or a wall, or leave the room;
   - make the water bowl, the litter tray, the box opening, the scratching spot, the window-watching spot or any perch approach unreachable from the cat flap (the flap is fixed and can never be covered, so it is the starting point);
   - leave any cat standing on the floor in a pocket it can't walk out of to the flap.
6. **Cats and things in the way** *(builder's call)*:
   - A cat sitting on a moved piece (sofa, stool, coffee table) or inside the box rides along with it, keeping its seat.
   - A cat standing on the floor where a piece lands is set down on the nearest free floor beside it. The same goes for the ball, plush toys, the treat dish and fallen shelf objects; toy home spots that end up under furniture move to the nearest free floor too. Undo and Reset follow the same rule.
   - On Done, every cat drops its current walk, goal or queued command and chooses afresh on the new layout; cats mid-jump finish the jump first. Seats on pieces that moved stay booked for the cats riding them.
7. **Undo, Reset layout, Done.** Undo reverses one move or rotation (as many steps as were made in this session). Reset layout restores the default layout. Done leaves edit mode and keeps the layout. Cancel leaves and discards this session's edits.
8. **Saved.** The layout saves with the café and survives reload. Old saves without a layout load the default layout without counting as a repair. A saved layout that fails validation is replaced by the default and reported as a repair, like other bad save data.
9. **Works on desktop and touch.** Drag with mouse or finger; Rotate, Undo, Reset, Cancel and Done are buttons.

## Non-goals

Room sizes, floor styles, furniture colours, adding or removing pieces (tunnels etc.), moving fixed pieces, free rotation (only 90° steps), editing while time runs.

## Anti-goals

- Cats stuck inside furniture or unable to reach food, water, litter, the flap or a perch after an edit.
- A layout that loads into a broken room after a reload.
- The default room changing for players who never open the editor: the default layout must reproduce today's room exactly (positions, routes and existing tests).
- Copying the reference app's room, furniture or wording.

## Constraints

- No new runtime dependencies. TypeScript + Three.js as today.
- The simulation stays independent of meshes and input; layout is plain data the simulation reads.
- Seeded runs on the default layout stay deterministic; existing tests stay green.
- The offline single file and GitHub Pages build keep working.

## Approaches considered

1. **Edit mode in the 3D room — chosen by the user.** Pause, overhead camera, drag on the floor with grid snap, R rotates. Feels part of the café and reuses the existing pointer picking and ball-drag code.
2. **Separate 2D floor-plan screen.** A flat top-down drawing you edit, then apply. Cheaper and easy to test, but detached from the cats. Not chosen.
3. **Live editing while time runs.** Rejected: cats could end up inside moving furniture.

## Decided with the user

- Purpose: rearranging changes how cats use the room (behaviour first).
- Edit mode inside the 3D room, time paused, overhead view.
- Movable/fixed split, spring-back with a reason for bad drops, saved layout with Undo and Reset.
- Room size, floors and colours wait.

## Builder's calls (after the builder check)

- Reachability is checked from the cat flap rather than the room's centre, because a piece can cover the centre; floor cats must also be able to reach the flap.
- Cats on or in a moved piece ride along instead of blocking the move; floor cats and items under a dropped piece are set down beside it instead of refusing the drop. This replaces the earlier "refuse a drop that covers a cat" rule, which would have blocked moving the box whenever a cat was inside.
- On Done, cats re-plan from scratch.
- Water bowl and litter tray get a footprint used only for overlap checks, so the default room's routes stay exactly as they are.
- The layout becomes per-simulation data; the default layout reproduces today's constants.

## Left to the builder

Grid step size; exact overhead camera framing; drag feel and highlight of the selected piece; how the layout is represented (piece id + position + rotation is the expected shape) and how room meshes are split into per-piece groups; how reachability is checked; message wording; keyboard shortcut letter for the editor; how the sun patch interacts with moved perches beyond "it still keys off the window light".
