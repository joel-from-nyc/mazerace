// Smoke test for the maze engine in index.html.
// Pulls the engine code (everything in the <script> before the "UI" marker) out of the page,
// runs it across cell shapes, outlines, and player counts, and checks fairness and output.
// Usage: node scripts/smoke-test.mjs [--pdf]   (--pdf writes sample PDFs to ./out)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const m = html.match(/<script>\n([\s\S]*?)\/\* ---------- UI/);
if (!m) { console.error('Could not find the engine code. Is the "/* ---------- UI" marker still in index.html?'); process.exit(1); }
const { makeModel, draw, toSVG, toPDF } = new Function(m[1] + '\nreturn {makeModel,draw,toSVG,toPDF};')();

const base = { layout: 'square', style: 'walls', shape: 'square', corridor: 15, wall: 2, size: 24,
  margin: 40, branch: 10, goal: 2.4, tol: 2, seed: 7, players: 4 };
const writePdf = process.argv.includes('--pdf');
if (writePdf) mkdirSync(new URL('../out/', import.meta.url), { recursive: true });

let failures = 0;
// "organic" is skipped: it needs d3, which only loads in a browser.
for (const layout of ['square', 'hex', 'tri', 'rings'])
  for (const shape of layout === 'rings' ? ['circle'] : ['square', 'circle', 'hexagon'])
    for (const players of [1, 2, 4, 8])
      for (const style of ['walls', 'tubes']) {
        const st = { ...base, layout, shape, players, style };
        const t = Date.now();
        try {
          const M = makeModel(st);
          const svg = toSVG(draw(M, true), M.S, false);
          const pdf = toPDF(draw(M, false), M.S);
          const routes = M.B.entries.map(e => (e.d / 1000).toFixed(2)).join(' ');
          const tag = M.B.ok ? 'ok  ' : 'MISS';
          if (M.B.entries.length !== players || !svg.startsWith('<svg') || !pdf.startsWith('%PDF')) throw new Error('bad output');
          console.log(`${tag} ${layout.padEnd(6)} ${shape.padEnd(7)} ${String(players).padEnd(2)} ${style.padEnd(5)} spread ${(M.B.rel * 100).toFixed(1)}%  routes(m) ${routes}  ${Date.now() - t}ms`);
          if (writePdf && style === 'walls' && shape === 'square') writeFileSync(new URL(`../out/${layout}-${players}p.pdf`, import.meta.url), pdf);
        } catch (e) { failures++; console.log(`FAIL ${layout} ${shape} ${players} ${style}: ${e.message}`); }
      }
console.log(failures ? `\n${failures} failure(s)` : '\nAll passed');
process.exit(failures ? 1 : 0);
