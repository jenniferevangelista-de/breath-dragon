// End to end: a real browser with a fake camera (a recorded video) flies the dragon through the live server.
//   node tests/e2e/live-camera.cjs <url> <camera.y4m> [seconds] [out.json]
// Passes when the server's Presage SDK sends breathing and pulse back and the game uses them.
const { chromium } = require("playwright");
const [url, y4m, secs = "75", out, mode = "battle"] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ["camera"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url + (url.includes("?") ? "&" : "?") + "autoplay=" + mode + "-camera");
  const samples = [];
  for (let i = 0; i < Number(secs) / 5; i++) {
    await page.waitForTimeout(5000);
    const s = await page.evaluate(() => {
      const st = window.__dragonState; const h = window.__dragonHint;
      return { t: st ? Math.round(st.g.t) : null, used: st?.c.used, bpm: st?.c.bpm ? Math.round(st.c.bpm) : null, rate: st?.c.breathRate ? Math.round(st.c.breathRate) : null,
        score: st?.g.score, note: document.querySelector("#note")?.textContent, hint: h?.hint, cam: !!document.querySelector("#self.on") };
    });
    samples.push(s); console.log(JSON.stringify(s));
  }
  await page.screenshot({ path: (out || "live") + ".png" });
  await browser.close();
  const last = samples.at(-1) || {};
  const used = last.used || {};
  const result = { ok: !!(used.breath && used.pulse), used, bpm: last.bpm, rate: last.rate, errors, samples };
  if (out) require("fs").writeFileSync(out, JSON.stringify(result, null, 1));
  console.log(result.ok ? "PASS: breath and pulse came back from Presage" : "FAIL", JSON.stringify(used));
  process.exit(result.ok ? 0 : 1);
})();
