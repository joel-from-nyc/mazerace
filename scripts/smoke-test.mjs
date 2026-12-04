// Smoke test for the maze engine in index.html.
// Pulls the engine code (everything in the <script> before the "UI" marker) out of the page,
// runs it across race types, cell shapes, outlines, and player counts, and checks fairness and output.
// Usage: node scripts/smoke-test.mjs [--pdf]   (--pdf writes sample PDFs to ./out)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const m = html.match(/<script>\r?\n([\s\S]*?)\/\* ---------- UI/);
if (!m) { console.error('Could not find the engine code. Is the "/* ---------- UI" marker still in index.html?'); process.exit(1); }
const { makeModel, draw, toSVG, toPDF, PAPER_BY_KEY, FIT, fitPlan } = new Function(m[1] + '\nreturn {makeModel,draw,toSVG,toPDF,PAPER_BY_KEY,FIT,fitPlan};')();

const base = { race: 'center', layout: 'square', style: 'walls', shape: 'square', corridor: 15, wall: 2, size: 24,
  width: 36, height: 24, margin: 40, branch: 10, goal: 2.4, tol: 2, seed: 7, players: 4 };
const writePdf = process.argv.includes('--pdf');
if (writePdf) mkdirSync(new URL('../out/', import.meta.url), { recursive: true });

// every route must stay inside its own territory (routes never share corridors)
function checkRoutes(M) {
  const { G, B } = M;
  B.entries.forEach((e, k) => {
    let x = G.boundary[e.bi].a, steps = 0;
    const own = B.region[x];
    while (x >= 0) {
      if (B.region[x] !== own) throw new Error(`route ${k + 1} leaves its territory`);
      if (++steps > G.nodes.length) throw new Error(`route ${k + 1} loops`);
      x = B.parent[x];
    }
    if (M.lanes && B.region[G.boundary[e.xb].a] !== own) throw new Error(`route ${k + 1} finishes in another territory`);
  });
  if (new Set(B.entries.map(e => B.region[G.boundary[e.bi].a])).size !== B.entries.length) throw new Error('two routes share a territory');
}

let failures = 0;
function run(st, label, pdfName) {
  const t = Date.now();
  try {
    const M = makeModel(st);
    const svg = toSVG(draw(M, true), M.W, M.H, false);
    const pdf = toPDF(draw(M, false), M.W, M.H);
    if (M.B.entries.length !== st.players || !svg.startsWith('<svg') || !pdf.startsWith('%PDF')) throw new Error('bad output');
    checkRoutes(M);
    const routes = M.B.entries.map(e => (e.d / 1000).toFixed(2)).join(' ');
    console.log(`${M.B.ok ? 'ok  ' : 'MISS'} ${label} spread ${(M.B.rel * 100).toFixed(1)}%  routes(m) ${routes}  ${Date.now() - t}ms`);
    if (writePdf && pdfName) writeFileSync(new URL(`../out/${pdfName}.pdf`, import.meta.url), pdf);
  } catch (e) { failures++; console.log(`FAIL ${label}: ${e.message}`); }
}

// race to the center. "organic" is skipped: it needs d3, which only loads in a browser.
for (const layout of ['square', 'hex', 'tri', 'rings'])
  for (const shape of layout === 'rings' ? ['circle'] : ['square', 'circle', 'hexagon'])
    for (const players of [1, 2, 4, 8])
      for (const style of ['walls', 'tubes'])
        run({ ...base, layout, shape, players, style },
          `center ${layout.padEnd(6)} ${shape.padEnd(7)} ${String(players).padEnd(2)} ${style.padEnd(5)}`,
          style === 'walls' && shape === 'square' ? `${layout}-${players}p` : null);

// side by side: landscape (starts on the left) and portrait (starts at the top)
for (const layout of ['square', 'hex', 'tri'])
  for (const [width, height] of [[36, 24], [24, 36], [48, 18]])
    for (const players of [1, 2, 4, 8])
      for (const style of ['walls', 'tubes']) {
        if (players === 8 && Math.min(width, height) < 24) continue;   // lanes would be too narrow
        run({ ...base, race: 'lanes', layout, width, height, players, style },
          `lanes  ${layout.padEnd(6)} ${(width + 'x' + height).padEnd(7)} ${String(players).padEnd(2)} ${style.padEnd(5)}`,
          style === 'walls' && width === 36 ? `lanes-${layout}-${players}p` : null);
      }

// the lanes error message, not a crash, when there are too many players for the poster
try { makeModel({ ...base, race: 'lanes', width: 36, height: 12, players: 8 }); failures++; console.log('FAIL narrow lanes were accepted'); }
catch (e) { console.log(`ok   lanes too narrow -> "${e.message}"`); }

// a center race on A2 portrait (rectangular page): the PDF page is exactly 420 x 594 mm = 1190.55 x 1683.78 pt
try {
  const a2 = PAPER_BY_KEY.a2;
  const M = makeModel({ ...base, pageW: a2.w, pageH: a2.h });
  const mb = toPDF(draw(M, false), M.W, M.H).match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  if (!mb || Math.abs(mb[1] - 1190.55) > 0.01 || Math.abs(mb[2] - 1683.78) > 0.01) throw new Error(`MediaBox ${mb && mb[1]} x ${mb && mb[2]}`);
  checkRoutes(M);
  console.log(`ok   center A2 portrait -> MediaBox ${mb[1]} x ${mb[2]} pt`);
} catch (e) { failures++; console.log(`FAIL center A2 portrait: ${e.message}`); }

// every FIT entry must build on its paper at 4 players, in both race types and both orientations;
// and fitPlan on a paper with a failing 15/40 returns the table values unchanged
try {
  for (const [key, f] of Object.entries(FIT)) {
    const it = PAPER_BY_KEY[key];
    for (const race of ['center', 'lanes'])
      for (const [pageW, pageH] of [[it.w, it.h], [it.h, it.w]]) {
        const st = { ...base, race, paper: key, pageW, pageH, corridor: f.corridor, margin: f.margin };
        try { makeModel(st); } catch (e) { throw new Error(`${key} ${race} ${pageW}x${pageH}: ${e.message}`); }
      }
    const tooBig = { ...base, paper: key, pageW: it.w, pageH: it.h };
    let failed = false; try { makeModel(tooBig); } catch (e) { failed = !!e.tooSmall; }
    const plan = fitPlan(tooBig);
    if (!failed || !plan || !plan.ok || plan.corridor !== f.corridor || plan.margin !== f.margin) throw new Error(`${key}: fitPlan ${JSON.stringify(plan)}`);
  }
  console.log(`ok   FIT entries build on their paper (${Object.keys(FIT).join(', ')})`);
} catch (e) { failures++; console.log(`FAIL FIT: ${e.message}`); }

console.log(failures ? `\n${failures} failure(s)` : '\nAll passed');
process.exit(failures ? 1 : 0);
