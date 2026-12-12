// Desktop: bundles the preload (Node/CJS) and the renderer. --web: the camera-free page in web/ (touch + recorded flight).
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
const common = { bundle: true, logLevel: "warning", legalComments: "none" };
const FONTS = [
  "node_modules/@fontsource/alfa-slab-one/files/alfa-slab-one-latin-400-normal.woff2",
  "node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2",
  "node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2",
];
const fonts = (dir) => { mkdirSync(dir, { recursive: true }); for (const f of FONTS) cpSync(f, dir + "/" + f.split("/").pop()); };
if (process.argv.includes("--web")) {
  mkdirSync("web/dist", { recursive: true });
  await build({ ...common, entryPoints: ["web/entry.js"], outfile: "web/dist/app.js", platform: "browser", format: "iife" });
  cpSync("app/renderer/styles.css", "web/dist/styles.css"); fonts("web/dist/fonts");
  if (existsSync("sessions/recorded.json")) { mkdirSync("web/sessions", { recursive: true }); cpSync("sessions/recorded.json", "web/sessions/recorded.json"); }
  mkdirSync("web/media", { recursive: true }); cpSync("video/revoy_pip.mp4", "web/media/revoy_pip.mp4"); cpSync("video/revoy_pip.webm", "web/media/revoy_pip.webm");
  writeFileSync("web/index.html", readFileSync("app/renderer/index.html", "utf8")
    .replace('href="styles.css"', 'href="dist/styles.css"').replace('src="../../dist/desktop.js"', 'src="dist/app.js"')
    .replace(" media-src 'self' blob: mediastream:;", ""));
  console.log("built web/");
} else if (process.argv.includes("--mobile")) {
  // the page packed inside the Android app (android/app/src/main/assets/web)
  const out = "android/app/src/main/assets/web";
  mkdirSync(out + "/dist", { recursive: true });
  await build({ ...common, entryPoints: ["mobile/entry.js"], outfile: out + "/dist/app.js", platform: "browser", format: "iife" });
  cpSync("app/renderer/styles.css", out + "/dist/styles.css"); fonts(out + "/dist/fonts");
  if (existsSync("sessions/recorded.json")) { mkdirSync(out + "/sessions", { recursive: true }); cpSync("sessions/recorded.json", out + "/sessions/recorded.json"); }
  mkdirSync(out + "/media", { recursive: true }); cpSync("video/revoy_pip.mp4", out + "/media/revoy_pip.mp4"); cpSync("video/revoy_pip.webm", out + "/media/revoy_pip.webm");
  writeFileSync(out + "/index.html", readFileSync("app/renderer/index.html", "utf8")
    .replace('href="styles.css"', 'href="dist/styles.css"').replace('src="../../dist/desktop.js"', 'src="dist/app.js"')
    .replace(" media-src 'self' blob: mediastream:;", ""));
  console.log("built " + out);
} else {
  await build({ ...common, entryPoints: ["app/preload.cjs"], outfile: "dist/preload.cjs", platform: "node", format: "cjs", external: ["electron"] });
  await build({ ...common, entryPoints: ["app/renderer/desktop.js"], outfile: "dist/desktop.js", platform: "browser", format: "iife" });
  fonts("app/renderer/fonts");
  console.log("built dist/ and app/renderer/fonts/");
}
