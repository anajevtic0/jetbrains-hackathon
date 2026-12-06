# Air Slingshot · Promptovi za Air

U WebStormu otvori klon sa granom `game`. **Prompt 0** je pregled koda. **Promptovi 1–6** su vizuelni redizajn iz razgovora „Prompt za Air agenta“. **Prompt 7** menja raspored krovova i platformi. **Prompt 8** doteruje tajming hvatanja, vidljivost, prikaz i tempo runde. Pregledaj demo na portu 4173 posle svake etape.

Air-u možeš poslati broj prompta i putanje do ova dva dokumenta. Ako kopiraš tekst ručno, pošalji zajednički blok uz jedan numerisani prompt. Za tačne slike i delove slika koje Air treba da prati otvori [instructions.md](instructions.md).

## 0 · Pregled postojeće igre

```text
Inspect the Air Slingshot game checkout in WebStorm and follow P0 in src/game/design/instructions.md. This is a read-only survey. Read AGENTS.md and the project brief, then check the working copy of src/game rather than treating the older PLAN.md as current behavior. Open the standalone game at localhost:4173 via node src/game/demo-server.mjs if needed.

Return a concise report I can give to another designer or Air session. Include:
- The file and function map for the simulation (engine.ts), Canvas 2D scene (canvas.ts), standalone demo (demo.html, demo.ts, demo-server.mjs), public exports (index.ts), tests and IDE assets. Point to the renderer for each visual element, including drawBackdrop, drawTerrain, drawAgent and the individual passes inside drawGame.
- The real run flow from mountGame and the received AgentId through start, automatic running, tap/Space, hold-to-link, the release window, obstacles, pickups, pause/resume and finish. Identify which visual states are already exposed by getSnapshot or Game and which would require render-only transition tracking.
- The current art, HUD and responsive constraints, including the 420-unit view, camera and resize behavior, the DOM HUD in demo.html/demo.ts and how the demo serves its icons. Identify the most visible changes for a green Pixel Hacker look without changing track geometry or mechanics.
- The integration boundaries. Check where the demo picker passes gpt, claude or gemini, how onUpdate(game, paused) exposes the run and how getSnapshot carries RoundResult. Identify what is wired to Angular or the score flow today and what is still a teammate-owned integration point. Check src/protocol.ts for the separate ScoreSubmission contract.
- A suggested before-redesign capture set for comparison. If you can view the demo, capture the opening, linked/perfect, damage or low-token, and end-of-round states. If you cannot see a state, say how I can reach it and mark it unverified.

Return the report and stop. Keep all files and the current working tree intact.
```

## Zajednički blok za Air

```text
Work on the current game checkout. Read AGENTS.md, air-slingshot-projektni-zadatak.md, src/game/design/uputstvo.md and the matching P-number section in src/game/design/instructions.md before editing. Use the live src/game code as the source of current behavior. The standalone demo runs at localhost:4173 via node src/game/demo-server.mjs and soloTrack is a token-limited run designed to last about 30 seconds.

Apply only the numbered stage below. Keep edits inside src/game. For Prompts 1–6, treat engine.ts and engine.spec.ts as read-only and preserve the track layout. Prompt 7 permits changes to the existing terrain and platform data for soloTrack. Prompt 8 permits the specific input, render sizing, track data and movement changes described in that prompt, plus focused regression tests. Keep index.ts read-only. For Prompts 1–7 preserve the simulation/input and resize behavior in mountGame. In every stage preserve the fixed 1/120 s step, pointer capture and cancellation, pause/resume, cleanup, collision rules, scoring and token rules. Use Canvas 2D and derive visuals from engine state without writing back to Game or GameTrack. Preserve existing working-tree changes. Keep the work local.

Integration contract:
- Keep the existing exports and call signatures. createGame(track, agent?) and mountGame(canvas, track, onUpdate?, agent?) take the external AgentId. Use gpt (display name Codex), claude and gemini as they exist today. The demo's local radio picker is a test harness. Keep the defaults and agent stats.
- Keep mountGame's { game, start, destroy } return and onUpdate(game, paused) behavior, including the final update. Keep getSnapshot and RoundResult field names and semantics. RoundResult has trackId, score, bestCombo, durationMs, savingsPct and reason ('tokens'); duration is recorded for the result, not used as a round limit. The app and scores teammates own agent selection and result delivery. Leave src/app, src/server, src/protocol.ts, shared config and dependencies untouched. ScoreSubmission stays a separate shared type.
- Treat src/game/design/references as review material. Ship only art sized and prepared for runtime. Where external runtime asset files are needed, verify URLs and content types in the demo: demo-server.mjs currently serves only the HTML, the esbuild bundle and explicit IDE icon files. Keep new demo asset routes scoped to an explicit list. Prefer an in-bundle or game-local approach for shared visuals that works with the caller's canvas. Preserve a readable fallback while an image is loading or if it fails. Report any future host asset integration needed by the app teammate.

Run npm test -- --watch=false and the stage's manual check. If a local test dependency prevents the suite from starting, report that separately from code failures and run the available demo and engine checks. Report edited files, checks actually run and any unresolved issues. Stop after this stage.
```

## 1 · Vizuelna osnova

```text
Implement Prompt 1 and follow image instructions P1 in src/game/design/instructions.md. Use src/game/design/references/gameplay-target.png as the visual target. Use only the bottom green strip of src/game/design/references/original-concept-board.png to cross-check the direction.

In src/game/canvas.ts and, if useful, one game-local visual theme module, set up a cohesive 16-bit Pixel Hacker presentation. Start with dark teal sky (#071318), industrial structures (#142C32), lime walkable edges and timing (#83F52B), cyan Air (#33E9FF), pink-red hazards (#FF416C) and amber tokens (#FFC857). Keep each cue legible by shape as well as color. Use stepped highlights, hard pixel edges and limited accent lighting. Apply a first palette pass to the existing world renderer so the stage produces a visible change. Deep background detail, sprites and HUD are separate stages.

Preserve drawGame(canvas, game), its 420-unit view, horizontal camera placement, vertical follow and DPR resize. Keep world and screen transforms isolated. Snap render positions or use nearest-neighbor sampling only where useful for pixel art, without rounding the source game positions. Preserve Canvas state across drawing passes. Keep shared theme values on the rendering side.

Check the paused first frame and the first few seconds on desktop and a narrow viewport. The terrain, player, hazard and node are easy to distinguish and the camera still tracks the same world positions.
```

## 2 · Grad i parallax

```text
Implement Prompt 2 and follow image instructions P2 in src/game/design/instructions.md. Open src/game/design/references/background-distant-city.png for the remote skyline, haze and wireframe hills. Use the buildings above the playable edge in src/game/design/references/background-city.png for the nearer architecture and sparse window lights.

Rework drawBackdrop(ctx, width, ground, camera) in canvas.ts. Build four independently scrolling depth layers for sky/haze, far skyline, industrial midground and near silhouettes. Anchor the composition to the existing view and respect the transition into the vertically translated world pass. Build cached, repeatable layers or tile strips with clean horizontal joins and deterministic detail. Keep contrast low behind the robot and IDE nodes. Place tiny lamps, antennas, pipes and optional terminal details where they won't resemble pickups or anchors. Animate only a few accents using read-only presentation time. Avoid per-frame art generation and layouts that pop at segment boundaries.

Check the opening frame, a longer run across tile seams and a high launch in both viewport widths. Verify that the playable floor stays visually separate from the city, the parallax fills the view, and nodes remain easy to find.
```

## 3 · Teren, prepreke i predmeti

```text
Implement Prompt 3 and follow image instructions P3 in src/game/design/instructions.md. Use the playable roof in src/game/design/references/background-city.png for stepped industrial edging, dark metal, pipes and supports. Use src/game/design/references/obstacles-pickups.png for the silhouettes and casings, then match hazard and pickup colors to src/game/design/references/gameplay-target.png and existing item cues.

Work in drawTerrain and the platform, obstacle and pickup passes in drawGame. Clip or place terrain textures below the visible surface defined by getGroundY and track.terrain. Carry the narrow lime lip across flats and slopes. Render platform caps at platform.y across platform.x to platform.x + platform.width, with decorative depth below. Keep decorations away from shapes that imply extra footholds. Preserve culling and handle tracks with absent optional terrain/platforms.

Give spikes, bugs and barriers unmistakable pink-red warning shapes. Size them from the existing obstacle x/width and getObstacleBounds(track, obstacle, game.elapsedSeconds). Keep the bug lift and Clean Build removal timing from engine state, including removedObstacles. Animate only the art within those bounds. Style all six kinds already in itemStyles: cache, shield, stash, context, breakpoint and build. Anchor the art at the live game.pickups positions, preserve the Web Magnet cue based on magnetSeconds and MAGNET_RANGE, and keep the token cache amber. The asset sheet contains extra icons and obstacle variants. Use its shapes only for mechanics that already exist.

Check feet contact on a slope and platform, a normal hit and a shielded hit, a moving bug, a removed obstacle and a pickup pulled by WebStorm. Compare the visible silhouettes and collectible positions against the current simulation geometry.
```

## 4 · Agenti i animacije

```text
Implement Prompt 4 and follow image instructions P4 in src/game/design/instructions.md. Use the terminal-headed robot below the active node in src/game/design/references/gameplay-target.png for Codex's proportions, light shell, dark screen and green expression. Design separate pixel-art frames for the existing agents: silver/dark teal Codex (gpt), warm cream/orange Claude, and angular blue/violet Gemini. Keep legible silhouettes at the size each will actually occupy on the canvas.

Replace the primitive art in drawAgent with sprite frames or authored pixel frames. Treat game.position as the feet anchor. Respect the existing PLAYER_WIDTH/PLAYER_HEIGHT footprint and use consistent pivots. Select poses from game.agent, grounded, linkedNode, verticalSpeed, launch state and existing damage feedback. Cover ready/idle, run, jump, fall, swing, launch, land and hit. A brief landing accent can come from an observed airborne-to-grounded transition. Keep any frame history local to rendering and scoped to the run. Use the real node direction or swing angle for the swinging arm and lean. Preserve the shield and turbo cues. Give stage 5 a way to use the drawn hand position while keeping it separate from the engine's collision/attachment position.

Use the demo picker to start separate runs with all three IDs. Check that feet line up with slopes, that the correct robot follows the selected ID after a restart, and that pose changes reflect the actual grounded, airborne, linked and hit states.
```

## 5 · Air veza i IDE čvorovi

```text
Implement Prompt 5 and follow image instructions P5 in src/game/design/instructions.md. Use src/game/design/references/ide-nodes.png for the beveled dark housings and small rim lights. Use src/game/design/references/gameplay-target.png for the local timing highlight, cyan Air tether and clear linked-node emphasis.

In drawGame, restyle the IDE node and Air-link passes. Keep existing SVGs in src/game/icons and the initials fallback through iconPaths/getIcon. Use the actual idePowers names and power labels: IntelliJ IDEA / Smart Boost, PyCharm / Token Recharge, CLion / Memory Guard, WebStorm / Web Magnet. Make distant, next and linked states distinct via snapshot.nextNode and snapshot.linkedNode. Label a node 'ready' or 'in range' only if an authoritative eligibility state is available. The current snapshot exposes next/linked, so a distinct next-target treatment is enough and avoids duplicating advanceNodes.

Draw the tether only when linked, from the real node center to the visual hand from stage 4 (or the existing body-center endpoint if unavailable). Keep the timing arc centered on that same node using game.swingRadius and the existing angle expression based on RELEASE_ANGLE and getReleaseWindow(game). Use snapshot.perfectRelease for 'PUSTI' and snapshot.perfectActive for the confirmed 'PERFECT' feedback. The dotted line in the concept is a visual motif. Render it only as part of the real release window and omit any predicted route between nodes.

Connect restrained bursts, afterimages and power effects to observed state changes, feedback and timers. Keep swingChain and combo distinct. Drive every visual with the existing simulation and preserve timing across pause/resume. Place labels clear of the agent and adjacent nodes, and keep particles dim enough that labels stay readable.

Check a miss, link, early release, perfect release and chained link using Space and touch. Check the cues for each IDE power. The arc must agree with the actual perfect window and the tether must disappear immediately on unlink.
```

## 6 · Demo HUD i završna provera

```text
Implement Prompt 6 and follow image instructions P6 in src/game/design/instructions.md. Use the upper HUD row in src/game/design/references/gameplay-target.png for hierarchy, number spacing and compact angled frames. The reference shows sample numbers and a pause icon. Use only live values and the demo's existing interaction model.

Restyle the HTML HUD in src/game/demo.html and update the presentation in demo.ts only where required. Keep the playfield dominant and give Tokeni, Poeni and Combo a compact responsive row; show elapsed duration only in the result. Keep the accessible progress element and token rate, style a segmented meter and make low tokens readable without obscuring the stage. Keep power badges clear of the player and the next IDE. Preserve existing DOM IDs and hooks, Serbian labels, focus behavior, live-region semantics and the Igraj/Nastavi/Igraj ponovo flow. Keep the local picker and result panel wired as they are now. Do not add a new pause action or a production screen from the mockup.

In the canvas effects pass, polish hit, pickup, shield, landing and release cues. Use a brief visual transform only if adding shake, with a reduced-motion path and no shift in gameplay coordinates, inputs or HUD. Keep the numbers grounded in getSnapshot and keep the original RoundResult payload readable after the round. Update HUD elements only when required by display state.

Run the existing tests and npm run build. Open the demo on desktop and at 390 px. Verify starting, pausing by blur, resuming, restarting, all three agents, token-depletion ending, and the reported score, best combo, duration and savings. Check that DOM overlays do not intercept touch during a run, the four IDE assets load or fall back cleanly, and repeated replays do not leave duplicate input listeners. Capture the opening, linked/perfect and finished states for review. Confirm the diff stays in src/game and that the simulation, public exports and shared result contract are untouched.
```

## 7 · Kockasti krovovi, viseće platforme i provalije

```text
Implement Prompt 7 on top of the completed Pixel Hacker redesign. Follow P7 in src/game/design/instructions.md. Match the lower half of src/game/design/references/gameplay-target.png for the lime-edged rectangular rooftop blocks, the raised landings and the dark spaces between buildings. Use src/game/design/references/background-city.png for the tile grid, metal panels, vents and cables.

In canvas.ts, build on drawTerrain and drawPlatform. Make the walking surfaces read as wide, level sections of square industrial tiles with short stepped changes in height. Use a thin lime lip only on landable tops. Give roofs square end caps and dark front faces with a few grilles, pipes and amber lights. Carry the same visual language into the elevated platforms. Keep decorative beams and cables away from the silhouette of a landable edge. Every bright top should agree with the actual surface under the agent's feet.

Expand the level using the existing terrain and soloTrack.platforms data in engine.ts. Add groups of short and medium rectangular roofs at different heights instead of repeating a single long platform at each spot. Show the first obvious upper route soon after the opening IDE encounter. Alternate solid rooftop runs with visible breaks between upper roofs. A robot can jump or use Air across a break, or fall through the open space onto a clearly visible lower route and keep running. Use separate platform spans and a lower continuous terrain section so the existing landing logic handles the drop. Keep visual gaps clear of any walkable top at the same height. Mark landing lips clearly and leave the lower route visible on narrow screens.

Use the current node, obstacle and pickup layout as a constraint. Check heights where node and pickup Y values are calculated from stageGround. Leave enough clearance for the current jump and swing approach for gpt, claude and gemini. Preserve the existing controls, physics, platform collision rule, track ID, scoring, token rules, selected agent and result contract. Runs end when tokens are depleted; duration is recorded for the result only. Keep the art, HUD and Air cues from Prompts 1–6.

Run the existing tests. In the demo at localhost:4173, verify that all three agents can reach an early upper route, cross a visible break using the current jump or Air, and keep running after stepping off an upper roof and landing on the lower route. Check the view at desktop width and 390 px. Show one screenshot where a blocky lower roof, floating platforms and a gap are visible together. Report the track sections you changed and stop after Prompt 7.
```

## 8 · Tajming hvatanja, svetlo, 16:9 i sporiji tempo

```text
Implement only Prompt 8 on top of the completed Pixel Hacker and rooftop work. Follow P8 in src/game/design/instructions.md. Use src/game/design/references/gameplay-target.png for linked-scene contrast and src/game/design/references/obstacles-pickups.png for readable item silhouettes. Preserve the current roofs, platform routes, public exports, AgentId, onUpdate and RoundResult. Work inside src/game and retain existing working-tree changes.

1. Make a fresh press catch the next IDE. In engine.ts, change the held-to-auto-catch path in setHold and advanceNodes so a jump press still jumps and a separate press in the air is required to catch. Give the first node a forgiving window and keep later windows learnable at the tuned running speed. Aim for roughly 250–350 ms on the intended first approach and allow about 80–100 ms of early grace for a new airborne press if needed. Expire a missed press and clear any pending press on release, pause, cancel or restart. Holding from the jump or holding far too early must never catch automatically later. Use one engine eligibility check for both attachment and the ready cue in canvas.ts. On the next eligible node show a distinct rim or short 'ZAKAČI SE' cue. Once linked, hold to swing and release on the existing green timing arc. Avoid losing a quick valid press between animation frames. Support touch, click and Space with the same timing and update the demo's Serbian control hint.

2. Light the entire playable frame during the link. In drawGame, use snapshot.linkedNode and the existing per-run visual history to lift the scene to full readable contrast while linked. After every unlink, ease from bright to a modest dark-teal tint over about 1.5 seconds. A new link restores the brightness. Use run time so pause and replay behave consistently. Keep spikes, pickups, roof edges and the next-node cue visible at the darkest point. Keep HUD text crisp and use a smooth transition without a white flash or strobe. Preserve existing power and hit cues.

3. Give every screen the same 1280x720 logical canvas. Set the game's drawing buffer in mountGame and the demo canvas attributes to 1280x720. In drawGame use a fixed 16:9 camera viewport and one uniform world-to-canvas transform. Keep the current 420-unit world viewport height as the source for this transform and keep physics, hitboxes and track coordinates in their existing units. In demo.html use aspect-ratio: 16 / 9 and object-fit: contain in a responsive wrapper. Remove the 2:1 and narrow-screen ratio overrides and stop resizing the buffer from CSS or DPR. Resize and rotation should fit the whole frame without crop or stretching and without changing the visible distance ahead or the input window. Preserve the mount and cleanup behavior for callers that supply their own canvas. Keep the HUD controls readable on a 390 px phone and a tablet.

4. Clear spikes from IDE swing lanes in the level data. In soloTrack.obstacles, examine both primary hazards with an implicit spike kind and explicit spike groups. Relocate or remove spikes directly below nodes or within the usable attached swing arc, accounting for player width and height. Keep obstacles elsewhere on the roofs, preserve ascending x order and use the same obstacle data for rendering and collision. Test missed and successful links through the cleared space. Keep the normal collision, shield and Clean Build rules.

5. Slow the run, tighten gravity and reduce the largest boosts. Tune soloTrack.speed down from 440 and increase GRAVITY moderately from 1150. Start near 375 world units/s and 1300 world units/s², then playtest all three agents. Inspect releaseSwing and the existing Smart Boost multiplier in step together. Reduce the strong forward launch (currently about 1.95–2.14x before Smart Boost) and soften Smart Boost (currently +30%) so the combined peak stays controllable. Keep an obvious reward for a correctly timed release and use the real boost value in all feedback. Adjust launch height or individual platform positions only where needed to keep the P7 upper routes, pits and first IDE approach playable. Give each pickup a readable silhouette and keep its short label visible near approach where space allows. Use itemStyles and idePowers for accurate identities, prioritize the nearest relevant label on mobile and keep the power name or useful effect legible after activation.

Add focused regression tests for a fresh in-window press, an expired early hold, two links with release between them and the spike-free swing lanes. Update existing tests that intentionally relied on the old auto-catch or exact old tuning while retaining their coverage of powers, scoring, tokens, platforms and token-depletion completion. Run the suite and try the opening and at least one upper route with Codex, Claude and Gemini. Verify touch and Space, bright linked state, gradual darkening after normal and automatic release, clean replay and 16:9 fit on phone and tablet. Report the final speed, gravity, boost and catch timing values plus the demo checks. Stop after Prompt 8.
```
