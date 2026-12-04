# Race Maze Maker

Print-ready **race-to-the-center mazes** for 1 to 8 players. Everyone starts at the same time from their
own opening on the edge. Each player has a separate route to the star in the middle, and all routes
are nearly the same length. First one to the centre wins.

## Use it
Open `index.html` in a browser (Chrome, Edge, Firefox or Safari). Then choose:

- **Players:** 1 to 8, numbered clockwise from the top
- **Cell shape:** square, hexagon, triangle, rings, or organic
- **Drawing style:** straight walls, or curvy tubes
- **Outline:** square, circle, or hexagon
- **Path character:** long winding routes, or many short dead ends
- **Corridor, wall line, poster size, margin, finish area, fairness target**

**Download PDF** gives a vector page at exactly the poster size; print it at 100%. **Answer key PDF**
adds each player's route in colour. The **maze number** plus the settings always rebuild the same maze.

## Develop
```
npm test          # smoke-test the maze engine across layouts and player counts
npm run samples   # also write sample PDFs to ./out
```
No dependencies are needed to run the tests (Node 18+). See `CLAUDE.md` for how the generator works.
