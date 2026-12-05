# Race Maze Maker: project notes for Claude Code

## What this is
A single-page web tool that generates **multiplayer race mazes** for printing as large posters.
There are two race types (`st.race`):
- **`center`** (default 24 x 24 in; also any paper preset, which can be a rectangle, with the maze centred on
  the page and sized by the shorter side): 1 to 8 players start at the same time from evenly spaced
  openings around the edge. Each player has their own route to a star in the center, and all
  routes are close to the same length. Whoever reaches the center first wins.
- **`lanes`**, "side by side" (default 36 x 24 in): a rectangular poster. Players start along one
  short end and each races to their own numbered star on the opposite end. Wide posters run left
  to right (player 1 at the top); tall posters run top to bottom (player 1 on the left).

The tool was built in a claude.ai chat and handed off here for further development.

**Audience:** the printed mazes are for kids, so legibility and clear start markers matter more
than visual cleverness.

## Hard requirements (do not break)
- **Corridor width is a physical measurement.** The default is 15 mm, the narrowest clearance a
  finger or pencil must pass through. Each layout scales its cells so its *narrowest*
  gap equals `corridor`. Pitch is `p = corridor + wall`.
- **Exports print at exact size.** The PDF MediaBox and the SVG width and height are the poster size in real
  units (`M.W` x `M.H` mm). Never scale to fit.
- **Routes must not share corridors.** Each player's route lives in its own territory.
- **Routes are near-equal in length**, within the user's fairness target (default 2%).
  Length is measured geometrically (mm along cell centres), not in cell counts.
- **Same maze number + same settings = same maze.** All randomness goes through the seeded
  `mulberry` RNG. Never call `Math.random()` inside generation.

## Files
- `index.html`: the whole app (HTML, CSS, JS). It opens directly in a browser with no build step.
  It loads d3 7.8.5 from cdnjs (organic layout only) and Atkinson Hyperlegible from
  Google Fonts.
- `scripts/smoke-test.mjs`: Node smoke test. It extracts the engine from `index.html` (everything in the
  `<script>` before the `/* ---------- UI` marker) and runs it across layouts, outlines,
  player counts and styles. `npm test` runs the test; `npm run samples` also writes PDFs to `out/`.
  **Keep that marker**, or update the test, until the engine is split into its own module.

## Architecture (inside index.html)
The pipeline is: layout → graph → territories → trees → start selection → display list → SVG/PDF.
`makeModel` dispatches to `makeCenterModel` or `makeLaneModel`; the two share layouts, `prepare`,
`growTerritories`, `regionTree`, `scanWindow`, `pickRoutes`, `assemble` and the drawing/output code.

1. **Layouts** produce cell polygons:
   - `squarePolys`, `hexPolys`, `triPolys` and `organicPolys` (Voronoi via d3 with Lloyd relaxation),
     each filling a box of half-width `Hx` and half-height `Hy` (`cellPolys` picks one).
   - Each one is clipped to a square, circle, or hexagon outline (or, for lanes, a rectangle) by `shapeTest`.
   - Vertices come from **integer lattices** so that shared edges match exactly when hashed.
     Keep that property in any new layout.
   - `ringLayout` (concentric/theta maze) builds the graph directly with arcs. Rings double
     their cell count when cells get wider than about 2p.
2. **Graph** (`fromPolys`) has this shape:
   - `{nodes:[{x,y}], edges:[{a,b,segs,len}], goalEdges:[{a,segs,len}], boundary:[{a,segs,len,mx,my,nx,ny,ok}]}`
   - Cells whose centroid is within `goal * p` of the centre merge into the finish area (`goalR` 0: none, for lanes).
   - `segs` is the wall geometry, a list of `['M',x,y] | ['L',x,y] | ['Q',cx,cy,x,y] | ['A',cx,cy,r,a0,a1]` in mm.
   - An edge is passable only if `len >= 0.85p`.
   - Boundary openings get a probe check (`ok`) so a mis-hashed interior edge is never chosen as a start.
3. **`attempt()`** is the core algorithm. `makeModel` runs it 25 times and keeps the best result.
   - **Doors:** pick one door into the finish area per player, aimed at that player's start direction.
   - **Territories:** grow all territories at once from their doors. The smallest territory always grows next,
     so the territories interlock and stay roughly equal in size.
   - **Trees:** build `TREES` (12) random spanning trees inside each territory. The "path character" slider sets `q`:
     0 means always extend the newest cell (depth-first, long winding routes), and 1 means a random
     active cell (Prim-like, many short dead ends).
   - **Start candidates:** every OK boundary opening within `sectorFor(P)` of a start direction is a
     candidate, recorded as (territory, tree, side, distance).
   - **Assignment:** for each way of matching territories to sides (all rotations and reflections;
     a full permutation search is too slow at 8 players), a sliding window over the candidates
     sorted by distance finds the longest set of routes, one per territory, within the tolerance.
     `better()` ranks results: passing the tolerance first, then longest average route, then smallest spread.
4. **Side by side (`laneAttempt`)**, run `ATTEMPTS` times by `makeLaneModel`:
   - Coordinates: `u` runs from the start end to the finish end, `v` across the lanes. Each cell gets
     `t` = its `v` position in lane widths (lane k is `k..k+1`).
   - Start/finish openings are OK boundary openings on the start/finish edge facing along `u` (|n_u| > 0.7).
   - **Territories:** lane k may claim cells with `t` in `k-ov..k+1+ov`, so neighbours interlock in the
     overlap, but each lane keeps a private core (at least 2 pitches wide) that runs end to end, so every
     territory always reaches both ends. Growth starts from a finish-edge seed and uses `growTerritories`
     (smallest grows next), same as the centre race.
   - **Trees:** `TREES` per territory, each grown from a random finish opening of that territory (`tr.xb`).
   - **Starts:** start openings of each territory; markers must sit within `win` of their lane's middle so
     badges and stars never collide. One sliding window (`scanWindow`), since lanes are already in player order.
   - Entries carry `bi` (start opening) and `xb` (finish opening). Lanes need each lane at least 2.5 pitches wide.
5. **`draw()`** builds a neutral display list of `path`, `circle`, `poly` and `text` items.
   - **Walls style:** strokes every non-passage edge, every non-door goal edge, and every non-start
     boundary edge.
   - **Tubes style ("curvy"):** takes the tree plus links to the start stubs and the centre, splits it into chains
     between branch points, and smooths each chain with midpoint quadratic curves. Each chain is stroked twice:
     black at `corridor + 2*wall`, then white at `corridor`.
   - The answer key overlays each route in the player's colour.
   - Lanes: no centre star; each finish is a star in the player's colour with their number.
6. **Output:**
   - `toSVG` writes the SVG in mm.
   - `toPDF` is a small hand-written PDF writer: vector paths, arcs converted to cubic curves,
     and the standard Helvetica-Bold font for the badge numbers. It has no dependencies.

Player numbering: player 1 is at the top, and numbers go clockwise. Colours come from `COLORS` (8 entries).

## UI and layout notes
- Breakpoints:
  - **820 px and below:** everything stacks.
  - **821 px and up:** settings scroll in the left column, the maze fills the centre (sized with container query
    units), and the results sit in a bar along the bottom.
  - **1200 px and up:** the results move to their own right-hand column.
- Light and dark themes come from CSS variables. The maze preview is always white paper.
- The preview's aspect ratio comes from the `--ar` CSS variable (width / height), set in `regenerate()`.
- Side by side hides the Outline and Finish area controls, swaps the square poster size for width and
  height, and disables Rings.
- **Paper select:** the `PAPER` table (engine side, exact mm, short side first) holds US office (Letter, Legal,
  Tabloid), US posters (18x24, 24x36, 27x40 in) and ISO A4 to A0. "Custom size" is the default and uses the inch boxes
  as before. A preset plus the Portrait/Landscape select (default landscape for side by side, portrait for center)
  gives `st.pageW` and `st.pageH` in mm, and `pageMM(st)` returns them, or falls back to the inch fields. Never
  round-trip a preset through inches. For a preset the inch boxes only display the value (2 decimals), and
  typing in any size box switches the select back to Custom. Custom shows the width and height boxes for both races (the square `size` input stays in the
  form, hidden and unused). For center on Custom, `readState` sets `pageW`/`pageH` from width and height, so the engine
  sees a rectangle and sizes the maze by the shorter side. Defaults are 24 x 24 (center) and 36 x 24 (side by side); changing
  race on Custom swaps in the new race's defaults unless the owner has typed a size. Center on a preset hides the boxes.
- The "corridors are too wide" error (both models) names the widest corridor that fits with the current wall
  line and margin (`tooWide`). It never changes the corridor or margin itself.
- **Downloads:** when the page runs as a published claude.ai artifact, it uses
  `window.claude.use('downloads')`. When opened as a local file it falls back to a Blob link.
  Outside claude.ai only the fallback matters. The `window.claude` branch can be removed if this
  is hosted elsewhere (e.g. GitHub Pages).

## Known limitations and ideas (rough priority)
1. **Split the engine into an ES module** (`src/maze-engine.js`) shared by the page and the tests, and
   replace the marker-based extraction.
2. **Batch export:** generate N mazes, or every layout, into one multi-page PDF, possibly from a
   CLI (`node scripts/batch.mjs --players 4 --count 10`).
3. **Fairness beyond length:** route length is equalised, but the number of junctions and
   tempting dead ends along each route is not. Consider measuring decision points per route
   and balancing those too.
4. **Route length at high player counts:** routes shrink as players increase because each territory is smaller
   (about 0.9 m at 8 players on the square grid, versus about 2.6 m at 2). Ideas: a smaller default corridor
   for 6 to 8 players, or territories that spiral instead of growing radially.
5. **Organic layout** isn't covered by the Node test because it needs d3. It could be tested by importing the d3-delaunay
   package in Node.
6. **Print features:** a printed footer with the maze number, crop marks, tiling a large poster across
   letter or tabloid sheets for printers without large-format support, and greyscale-safe start
   badges (shapes as well as colours).
7. **More layouts:** octagon-and-square ("upsilon") tiling, spiral or nautilus, and image-shaped outlines.

## Conventions
- Units are mm throughout the engine. Inches appear only in the poster-size inputs and the paper names.
- Keep the app openable as a single static file unless there's a strong reason to add a build step.
- Run `npm test` after any engine change. Eyeball `npm run samples` output for visual regressions
  (`pdftoppm -r 30 -png out/square-4p.pdf preview` is handy).
- Paper presets live in the `PAPER` table in exact mm. Never round-trip a preset through inches.
- `FIT` holds corridor and margin that fit each paper too small for 15/40 (wall 2). Regenerate it with the engine in Node when the engine changes (largest corridor in 0.5 mm steps that builds at 4 players, both races and orientations); the smoke test checks it.

## Version and shipping
- Version is in `VERSION`: four segments, started at 0.0.0.1. Bump the last segment by one per shipped unit of work.
- "Make it live": commit, then push `main` to `origin`. GitHub Pages serves `main` at
  https://joel-from-nyc.github.io/mazerace/. There is no other deploy destination.
- Never push the local `backup/*` branches.
