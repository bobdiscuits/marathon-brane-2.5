# Building Marathon Brane 2.5

Open any HTML file in a modern browser. All three contain the same snapshot and run offline. Switch using the top control to carry a Trace between layouts. The three entry points differ only in the initial layout.

- Pulse uses the original force layout. Surprise me samples up to 22 record pairs and prefers a longer route.
- Atlas groups the records by topic and game. Compare passages puts the two source texts beside one another.
- Orbit sorts the archive onto rings. Rotate the dial to change the angle. Rings do not represent a timeline.

## Live physics

Try **Trace connection** and pull Durandal by its dot or its label. Move slowly and pause before letting go, then try a fast flick. All 5,346 edges are active springs. A pulled node gets a flexible rest point, so it can rebound and settle in a new position. Its neighbors move according to the forces acting on them.

- Tap empty space for a pressure wave. Drag empty space to pan. Click or tap a node to read it. Escape cancels a drag. A pinch cancels a pending single-finger drag and zooms instead.
- Shift-drag to pin a node. Shift-click toggles the pin. You can also pin from the reader. Ordinary dragging releases a pin unless **Pin after every drag** is on.
- **Physics** adjusts spring strength, damping, idle motion and pinning. Higher damping removes momentum sooner. **Defaults** resets the controls. **Release pins** frees fixed nodes in this view.
- The pause button freezes the physical positions for reading and manual arrangement. The Trace player has separate controls. The solver pauses while a record is open or a tab is hidden. With system reduced motion enabled, the simulation starts paused. Resume with the play button.
- Pulse responds elastically across the whole constellation. Atlas dissipates energy faster to keep the subject islands readable. Orbit adds radial springs and a sideways acceleration to favor motion around the rings. Locations and forces are navigation aids only.

**Reset layout** clears that view’s momentum and pins and restores its exact starting positions. It rests there until the next interaction. Your Trace, zoom, pan and Orbit dial stay where they are. Fit map separately resets the camera. Switching views preserves each arrangement in memory until you reload the page. Node positions, pins, the camera and your route stay in memory. Layout changes leave the archive and saved appearance alone.

Select a node or press / for search. The line beneath a hop shows the file that supplied the graph edge. That line can be a directory entry or editorial reference. Select the record title itself for the original Mirror passage. The narration in each starter is editorial. Link paths do not establish the truth of a theory.

## Appearance

The six palettes and three view presets for each map are in work/appearance.js. The appearance panel and reader share the same CSS colors. The two renderers consume the same node inks and light settings. Atlas relief uses the smoothed density of the original node layout. Pulse trails use the solver velocities. In Orbit, the screen projection and its inverse share the same inclination, roll and dial rotation. The sweep and optional rotation follow the physics clock. Rotation stops over a node, during a drag or Trace, and when motion is paused. Reduced motion disables both effects.

Settings use the marathon-brane.appearance.v1 prefix in local storage, with separate keys per mode and for Atlas day and night. If storage is unavailable, settings last for the tab session. Shared links specify the map, palette, view and any overrides. Inputs are limited to recognized settings, clamped ranges, known enum values, booleans and six-digit hex colors. Opening a shared look previews it until the recipient saves or edits it.

## Rebuild from this frozen snapshot

Clone the repository or extract its ZIP. From the directory containing this file, run

```sh
python3 work/assemble.py
```

This writes the three HTML files under outputs and the single GitHub Pages entry point at docs/index.html. The published site uses the main branch and /docs folder. Commit the regenerated index along with source changes. No network or package manager is required. The kit includes the frozen projected engine input, graph, coordinates and untouched source text. The original vault and private edition code are not required to reassemble the studies. Changing the corpus requires a fresh index, updated IDs, new geometry and a new provenance pass. This is not an automated publication pipeline.

### Optional regeneration

With Rust 1.90 and the wasm32-unknown-unknown target installed, rebuild the geometry and animation helpers from the root of this kit.

```sh
rustc -O work/layout.rs -o work/layout
work/layout < work/edges > work/xy
rustc -O work/alternates.rs -o work/alternates
work/alternates
rustc --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=z -C strip=symbols work/motion.rs -o work/motion.wasm
sh work/rust-build.sh
python3 work/assemble.py
```

Brane's unmodified engine.wasm came from preview/Brane.html at [2075cfb](https://github.com/bobdiscuits/brane-engine/tree/2075cfbe63d45816789769d6a52688f2f71c3707). See the included engine source archive, license and notices. Rust handles indexing, search, pathfinding, the three offline layouts, easing and the physics simulation. The separate physics.wasm module receives only graph geometry and link endpoints. It advances the bodies in fixed 1/120 s steps using semi-implicit Euler integration, collision pairs from a spatial grid, mass based on connectivity, and damped springs. The 120 Hz solver rate is independent of rendering speed.

JavaScript manages pointer sampling, camera projection, live Trace labels and CSS. WebGL 2 renders the moving edges and particles when supported. If that is unavailable, slow or lost, an alternate Canvas 2D renderer uses the same particle coordinates. Motion is never inferred from the text.

### Verification and attribution

Use the source audit with the original local website and vault to recheck the archive. Browser QA additionally requires Node and Playwright with its Chromium runtime. After building, run `node work/solver-qa.cjs` for the solver tests, `node work/qa.cjs` for archive and application checks, `node work/reader-qa.cjs` for article rendering, navigation and custom traces, and `node work/physics-qa.cjs` for mouse, touch, layout and reset checks. Run `node work/appearance-qa.cjs` for palette contrast, view geometry, projection and drag, lighting, motion, preferences, share links and responsive controls. The optional `node work/renderer-qa.cjs` opens the offline copy with Chromium’s software WebGL driver, simulates losing the graphics context and checks that the fallback keeps the map and Trace intact. Run `node work/benchmark.cjs all` for a short local timing sample. Use the `retina` flag to simulate a high-density screen. Browser timing is machine-dependent. The tests create screenshots in work and never publish anything.

The Marathon Brane by Bob Discuits, captured via marathon.karnemir.com. Analysis CC BY 4.0. Game text © Bungie, Inc. Preserve attribution and review permissions and third-party notices before distribution. The gameplay records come from the June 22, 2026 snapshot.
