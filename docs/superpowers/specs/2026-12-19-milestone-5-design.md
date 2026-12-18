# Milestone 5 · Known issues — design

**Intent.** The user asked to proceed without choosing a direction, so the builder chose: clear the known issues left open by milestones 2–4. They are concrete, already found by reviews, and need no design calls. Feature work waits for the user's direction.

**Goals (each with a test that fails first)**
1. Saves: resident IDs from a hand-edited save that are not slug-shaped (`[a-z0-9-]`, ≤64) are dropped, so they can never reach page markup. Names are trimmed before and after the 20-character cut.
2. Names: renaming a cat to a name another resident already has (ignoring case and outer spaces) is refused with "Another cat is already called …".
3. One list of plush toy IDs shared by the save and the simulation.
4. Thunder leaves a cat in the box where it is (the box is already a hiding place).
5. A command queued during a jump gets its full 10 s thunder grace from when it starts.
6. `leave()` releases a cat once.
7. Accelerated-day hour is saved, so a reload continues near where it was.
8. Dragging the Hour slider saves once, when the drag ends.
9. A cat that leaves frees its per-cat GPU data (skeleton bone texture); shared geometry and materials stay.
10. Switching clips in the Motion viewer no longer piles up GPU geometry or materials.
11. The offline build escapes `<!--` in inlined code, like `</script`.
12. Test fixes: the sub-path test survives a directory request; a test covers a first click that happens while paused.

**Non-goals.** Cloudy-weather behavior; download link in the dev server; new features.

**Approaches.** Fix each at the shared point every caller goes through (save loader, `rename`, `command`, stage sync), not at each call site — chosen. Patching symptoms per caller was rejected.

**Left to the builder.** Exact ID pattern length, error copy placement, how memory is measured in tests (`renderer.info.memory`).
