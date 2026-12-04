# Race Maze Maker

Print-ready **race mazes** for 1 to 8 players, in two kinds:

- **To the center:** everyone starts at the same time from their own opening on the edge. Each player has
  a separate route to the star in the middle, and all routes are nearly the same length. First one to the
  centre wins.
- **Side by side:** a long rectangular poster. Everyone starts along one short end and races to their own
  numbered star on the far end, through their own territory, on routes of nearly equal length.

## Use it
Open `index.html` in a browser (Chrome, Edge, Firefox or Safari). Then choose:

- **Race:** to the center, or side by side
- **Players:** 1 to 8. To the center: numbered clockwise from the top. Side by side: numbered from the top
  (wide posters, which run left to right) or from the left (tall posters, which run top to bottom)
- **Cell shape:** square, hexagon, triangle, rings, or organic
- **Drawing style:** straight walls, or curvy tubes
- **Outline:** square, circle, or hexagon (to the center only; rings are also center-only)
- **Path character:** long winding routes, or many short dead ends
- **Paper:** a standard size (Letter, Legal, Tabloid, common posters, A4 to A0) in portrait or landscape, or
  Custom size to type your own
- **Corridor, wall line, margin, finish area, fairness target** (and poster size, or width and height for
  side by side, when the paper is Custom)

**Download PDF** gives a vector page at exactly the poster size; print it at 100%. **Answer key PDF**
adds each player's route in colour. The **maze number** plus the settings always rebuild the same maze.

## Develop
```
npm test          # smoke-test the maze engine across layouts and player counts
npm run samples   # also write sample PDFs to ./out
```
No dependencies are needed to run the tests (Node 18+). See `CLAUDE.md` for how the generator works.
