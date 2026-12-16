# Neko Cafe game specification

Design draft · 17 December 2026 · Browser-based 3D cat sandbox

## Player experience

Open a sunlit café and watch five cats already going about their day. Tap the cat perched by the window to follow her. Drop a toy on the rug and watch her turn her ears, judge the distance, jump down and bat it away. On a later visit, recognize her by her coat, her preference for that windowsill, and the companion who sleeps beside her.

The audience is someone who enjoys observing animals and occasionally steering the scene. Success means the room is interesting to watch hands-off and that an intervention produces a readable response. There is no win condition. A single local player can stay as long as they like.

## Scope and approach

The full target covers autonomous cats, direct interaction, persistent identities and relationships, a reactive room, and a motion viewer. The upstream README documents five initial cats, a selectable population of 1–100, and a separate mode for studying individual movements. Use these as functional reference points. Develop original café architecture, cat designs, names, animation, sound and interface. [Nekomu README](https://github.com/espresso3389/nekomu/blob/main/README.md)

Two approaches were considered. Building the entire population and social model first would expose scaling problems early but delay evaluating how one cat actually feels to watch. The proposed approach delivers a small playable room first, with a 100-cat stress scene during that milestone so population costs inform the design early. The user has requested specifications and has yet to select a release boundary.

| Milestone | Playable outcome | Exit test |
| --- | --- | --- |
| 1 · The room | Five distinct cats, one furnished room, autonomous walking, resting, grooming, safe jumps, cat selection, follow camera, petting, treats and a ball. | Complete a hands-off observation and the interaction sequence below on desktop and touch. |
| 2 · The residents | Population from 1–100, customizable cats, persistent needs, friendships, personal journals, shared toys and social play. | Remove and readmit a cat, reload, and verify identity, relationships and favorites. Pass the population benchmark. |
| 3 · The living world | Weather, lighting, richer object interactions, expanded animation, motion viewer and offline distribution. | Demonstrate weather-specific behavior, frame stepping and a disconnected launch. |

## Room and controls

A cutaway café has a walkable central rug, two routes around a communal table, a window bench, a stepped climbing wall, enclosed beds, a scratching post and a cat flap. The camera opens wide enough to see all five starting cats. Provide a view reset from every camera angle. Design the furnishings around sightlines from cat height as well as the overview.

| Intent | Mouse and keyboard | Touch |
| --- | --- | --- |
| Select and follow | Click a cat or choose its name in the roster. Click the selected cat again or press V to follow. | Tap the cat or roster entry. Use Follow or Overview. |
| Move and jump | Click a reachable destination, or steer with WASD/arrows. Shift runs. J jumps or dismounts. | Tap floor or perch to travel. Run and Jump are available for the selected cat. |
| Look around | Drag to orbit, scroll to zoom. | Drag to orbit and pinch to zoom. |
| Interact | Choose Pet, Call, Treat or Toy from the selected cat’s action menu. | Use the same labeled actions. A drag begun on a toy handle manipulates that toy. |
| Control time | Pause/resume, normal, half and quarter speed. | Same controls. Camera and menus remain usable while paused. |

Keep the scene central. Show the selected cat’s name, current action and camera mode together. The roster opens on demand and contains customization and the journal. Distinguish tapping from dragging before issuing a destination. Show action availability when a second cat, a reachable target or a free paw is required. All essential controls have keyboard-accessible buttons, visible focus and text labels. Offer mute and reduced camera motion.

## Cat behavior and movement

Each resident has a stable ID, display name, coat seed, collar, paw preference, and temperament. Track hunger, fatigue, desire for contact and curiosity. Needs drift in simulation time. Eating reduces hunger, sleep restores energy, friendly contact satisfies social need, and exploring or playing satisfies curiosity. Temperament changes priorities. A tired playful cat can still choose sleep.

On each decision, filter to reachable, available activities, then rank them by need, temperament, affinity and recent repetition. Commit to a choice long enough to finish its animation. A player command supersedes routine activity at a safe transition. Finish an airborne jump before changing destination. If a route becomes blocked, retry another route or return to idle and release any claimed perch or toy.

Use stylized short-haired cats with patterned coat materials and articulated ears, eyelids, paws and tails. In close-up, sell petting through a cheek lean, narrowing eyes and ear movement. Share a rig across residents and vary coat, proportions and posture.

Walk and run with distinct footfalls, head movement and tail balance. A jump has a crouch, push-off, flight, forepaw contact and hind-paw recovery. Reserve a landing place before takeoff. Cats slow, yield or sidestep when paths intersect. A narrow perch holds one cat. A wide bed may hold two compatible residents. Occupied furniture must never strand a waiting cat.

## Interaction rules

- **Care.** Petting produces a visible lean, blink or head turn. Calling redirects an available cat toward a reachable meeting point. A treat dish attracts hungry cats, who approach an open feeding spot, eat, then leave.
- **Play.** A ball rolls, slows and can be batted again. Add a moving lure and carryable soft toys in milestone 2. One cat can hold a toy at a time, with a coordinated tug interaction for two. A cat may sleep with a favorite toy and seek it out on waking.
- **Social life.** Familiar pairs may groom, chase or share a bed. Less compatible cats may stare, swat and disengage. Update affinity after a completed encounter. Clear both cats’ interaction state if either leaves.
- **Room activity.** Add scratching, box entry, varied sleep poses, stretch sequences and objects cats can knock from shelves. An explicit tidy action restores loose props and releases their claims.
- **Environment.** Support local time, a manual time slider and an accelerated day. Clear, cloudy, rainy and stormy presets affect the window, light and sound. Clear daylight attracts sunbathing, raindrops invite tracking, and thunder can prompt hiding. Lights-out changes movement and visibility. Each preset must produce observable behavior with audio muted.
- **Journal.** Keep six recent moments per resident and a separate durable record of preferred places and companions. Two completed rests in one spot or two friendly encounters with one companion establish a journal favorite.

### Extended behaviors for milestone 3

Food and water dishes have distinct eating and lapping motions. For a moving lure, animate the preferred paw reaching, testing, then swiping. A carried plush can tear during a tug, leaving two pieces with separate ownership. Persist the identity of a favorite piece across visits. Furniture scratching leaves temporary marks; breakable, rolling and spillable objects each have a distinct outcome. Offer quiet activity settings that increase voluntary rest while preserving movement speed. Include self-grooming, kneading, stretching, dozing in a box, visiting the litter tray, and watching movement at the window.

These requirements cover the main activity families. The reference also documents bespoke encounters, fine fur effects and a companion research site. Those are outside the proposed release acceptance criteria. [Reference activity guide](https://github.com/espresso3389/nekomu/blob/main/README.md)

## Roster and saves

Open with five residents on a fresh profile. For the full release, admit, rename, customize, reorder and send residents out through the flap. Preview changes before Save. Maintain at least one active resident. Leaving removes a cat from the room while retaining its profile, journal, affinities and favorite toy. If the followed cat leaves, select the next active roster entry and return to overview.

Use a versioned local save per browser origin. Store the active roster and order, resident IDs and appearance seeds, temperament, needs, affinities by ID, favorites, journal and player settings. Save after confirmed edits and completed memorable events. Reload into safe resting positions. Advance needs only while the room is running. Recover invalid records where possible and clearly report when storage is unavailable so the player knows progress is temporary.

## Motion viewer

Open a separate observation scene with repeatable walk, turn, crossing, jump-up, jump-down and grooming clips. Allow pause, slow playback, single-frame forward/back and a scrubber. Optional overlays show paw contacts and shoulder/hip paths, plus hind-leg joints for a single cat. Entering suspends the café simulation. Returning restores its selected cat, camera and previous pause state. Use authored motion examples and record any demonstration footage from the new project.

## Technical design and verification

Proposed stack is TypeScript, Three.js and a static browser build. Keep simulation state independent of meshes and input devices. Use a fixed simulation step and seeded scenarios for behavioral tests. Represent floors and perches as connected navigation surfaces, with explicit jump links and capacity. Share meshes and materials across residents, reduce distant animation detail, and use spatial queries for nearby cats. Ship a hosted static build and, at milestone 3, a self-contained HTML build with embedded assets for offline desktop use.

| Check | Acceptance criterion |
| --- | --- |
| First visit | Five identifiable cats appear. In a seeded three-minute hands-off run the group walks, rests, grooms and uses a perch. |
| Intervention | Select a cat, follow it, direct it around the table, send it onto a free perch, pet it and offer food. Each command has visible feedback and the cat returns to autonomy. |
| Contention | Direct two cats to the same single perch. One lands, the other waits or chooses another destination, and both can accept later commands. |
| Social memory | Complete two friendly encounters, read the resulting favorite entry, send a resident out, readmit and reload. The same two IDs retain their history. |
| Time and controls | Pause for 30 seconds, orbit and open the roster. Positions, needs and journal stay fixed. Resume without a jump in simulation time. Repeat selection and play using touch controls. |
| Scale | Proposed budgets are 60 FPS with five cats and 30 FPS with 100 on a 1080p M1 MacBook Air in Chrome. Measure median and 95th-percentile frame time for 60 seconds after warm-up. Target median ≤16.7/33.3 ms respectively and p95 ≤25/50 ms. Record device/browser and observed results. |
| Observation and offline | Step a jump backward and forward to the same pose, then return to the same resident. Open the packaged HTML with networking disabled and complete a care action. |

Implementation choices left to the builder include rig authoring tools, exact need weights, navigation resolution and save encoding. The milestone split, performance targets, English control labels and offline package are proposals for review.
