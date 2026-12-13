// smoke test before publishing: serve web/ on :8765 (python3 -m http.server 8765 in web/), then node scripts/smoke.cjs
// every source starts a flight, the game clock moves, no page errors
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const [mode, src] of [['battle','replay'],['zen','replay'],['battle','touch'],['zen','touch']]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:8765/?autoplay=${mode}-${src}`); await p.waitForTimeout(7000);
    const s = await p.evaluate(() => ({ t: window.__dragonState?.g.t, used: window.__dragonState?.c.used }));
    const ok = s.t > 2 && !errs.length; if (!ok) bad++;
    console.log(mode, src, ok ? 'OK' : 'FAIL', 't=' + (s.t || 0).toFixed(1), errs.join(' | '));
    await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
