// Screens and the main loop. `available` says which sources exist here: camera (desktop + key), touch, replay.
import { T, SIGNALS, ICONS } from "../../src/i18n.js";
import { createControls, feed, FORMS } from "../../src/controls.js";
import { createGame, step } from "../../src/game.js";
import { createRenderer } from "./render.js";
import { createAudio } from "./audio.js";

const $ = (s) => document.querySelector(s);

export function mountGame({ sources }) {
  const st = { lang: navigator.language?.startsWith("pt") ? "pt" : "en", running: false, handle: null, raf: 0 };
  const t = (k) => T[st.lang][k];
  const audio = createAudio();
  const renderer = createRenderer($("#stage"));
  const upright = matchMedia("(orientation: portrait) and (max-width: 760px)");
  addEventListener("resize", renderer.resize); renderer.resize();

  function chrome() {
    document.documentElement.lang = st.lang === "pt" ? "pt-BR" : "en";
    $("#btn-lang").textContent = t("lang");
    $("#btn-sound").textContent = (audio.on ? "🔊 " : "🔇 ") + t("sound");
    $("#wellness").textContent = t("wellness"); $("#rotate-msg").textContent = t("rotate");
  }

  function legend() {
    return `<ul class="legend">${SIGNALS.map((k) => `<li><span class="ic" aria-hidden="true">${ICONS[k]}</span><b>${t("sig")[k][0]}</b><span>${t("sig")[k][1]}</span></li>`).join("")}</ul>`;
  }

  function menu() {
    stop();
    $("#hud").hidden = true; renderer.resize();
    const kinds = Object.keys(sources);
    $("#overlay").hidden = false;
    $("#overlay").innerHTML = `
      <div class="panel title">
        <h1>${t("title")}</h1>
        <p class="tag">${t("tagline")}</p>
        <div class="modes">
          ${["battle", "zen"].map((m) => `
            <section class="mode" data-mode="${m}">
              <h2>${t(m)}</h2><p>${t(m + "_sub")}</p>
              <div class="row">
                ${kinds.includes("camera") ? `<button class="go primary" data-src="camera">📷 ${t("with_camera")}</button>` : ""}
                ${kinds.includes("touch") ? `<button class="go ${kinds.includes("camera") ? "" : "primary"}" data-src="touch">👆 ${t("with_touch")}</button>` : ""}
                ${kinds.includes("replay") ? `<button class="go" data-src="replay">▶ ${t("watch")}</button>` : ""}
              </div>
            </section>`).join("")}
        </div>
        <h3>${t("how")}</h3>
        ${legend()}
      </div>`;
    $("#overlay").querySelectorAll(".go").forEach((b) => b.addEventListener("click", () => {
      const mode = b.closest(".mode").dataset.mode, src = b.dataset.src;
      src === "camera" ? consent(mode) : play(mode, src);
    }));
    $("#overlay .go")?.focus();
  }

  function consent(mode) {
    $("#overlay").innerHTML = `
      <div class="panel consent">
        <h2>📷 ${t("consent_title")}</h2>
        <p>${t("consent_body")}</p>
        <p class="tip">${t("consent_tip")}</p>
        ${sources.camera?.needsKey?.() ? `<label class="key">${t("key_label")}<input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="${t("key_hint")}"></label>` : ""}
        <div class="row"><button class="go primary" id="yes">${t("consent_yes")}</button><button class="go" id="no">${t("consent_no")}</button></div>
      </div>`;
    $("#yes").addEventListener("click", () => {
      const k = $("#key");
      if (k) { if (!k.value.trim()) { k.focus(); return; } sources.camera.setKey(k.value); }
      play(mode, "camera");
    });
    $("#no").addEventListener("click", menu);
    $("#yes").focus();
  }

  async function play(mode, srcKind) {
    st.lastSrc = srcKind;
    audio.start();
    $("#overlay").hidden = true; $("#hud").hidden = false; renderer.resize();
    $("#note").textContent = srcKind === "touch" ? t("touch_help") : srcKind === "replay" ? t("replay_note") : t("reading");
    clearTimeout(st.noteT); if (srcKind !== "camera") st.noteT = setTimeout(() => { $("#note").textContent = ""; }, 9000);
    const g = createGame({ mode, seed: Date.now() % 100000 }), c = createControls();
    st.game = g; st.c = c; st.lastSig = {};
    buildStrip();
    try {
      st.handle = await sources[srcKind].start({
        onFrame: (f, tt) => {
          const before = { ...c.used };
          feed(c, f, tt);
          for (const k of Object.keys(c.used)) if (c.used[k] !== before[k]) st.lastSig[k] = performance.now();
          if (srcKind === "camera") $("#note").textContent = "";
        },
      });
    } catch (e) { $("#note").textContent = String(e.message || e); }
    st.running = true;
    let last = performance.now();
    const loop = (now) => {
      if (!st.running) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // a phone held upright shows the "turn sideways" card: hold the flight still until it lies down
      if (upright.matches) { st.raf = requestAnimationFrame(loop); return; }
      const beatsBefore = g.stats.heartbeats;
      step(g, c, dt);
      for (let b = beatsBefore; b < g.stats.heartbeats; b++) audio.beat();
      for (const e of g.events) {
        if (e.type === "fire") audio.ting();
        if (e.type === "roar") audio.roar();
        if (e.type === "lantern") audio.chime();
        if (e.type === "hit" || e.type === "shieldBreak") audio.thud();
        if (e.type === "form") audio.setForm(e.form);
      }
      audio.flame(c.flame); audio.breath(c.lift);
      renderer.draw(g, c, dt);
      hud(g, c);
      if (g.over) return end(g, c);
      st.raf = requestAnimationFrame(loop);
    };
    st.raf = requestAnimationFrame(loop);
  }

  function buildStrip() {
    $("#strip").innerHTML = SIGNALS.map((k) => `
      <div class="sig" id="sig-${k}" title="${t("sig")[k][0]}: ${t("sig")[k][1]}">
        <span class="ic" aria-hidden="true">${ICONS[k]}</span>
        <span class="nm">${t("sig")[k][0]}</span>
        <span class="vl" id="v-${k}"></span>
      </div>`).join("");
  }

  function hud(g, c) {
    const form = FORMS[g.form];
    $("#hp").innerHTML = Array.from({ length: g.dragon.maxHp }, (_, i) => `<i class="${i < g.dragon.hp ? "on" : ""}"></i>`).join("");
    $("#score").textContent = g.score.toLocaleString(st.lang === "pt" ? "pt-BR" : "en-US");
    $("#combo").textContent = g.combo > 1 ? `×${g.combo}` : "";
    $("#form").textContent = `${form.name[st.lang]} · ${form.power[st.lang]}`;
    $("#form").style.color = form.color;
    const now = performance.now(), fresh = (k, ms = 600) => now - (st.lastSig[k] ?? -1e9) < ms;
    const set = (k, text, on) => { const el = $("#sig-" + k); if (!el) return; el.classList.toggle("live", fresh(k, 1500)); el.classList.toggle("on", !!on); $("#v-" + k).textContent = text; };
    set("breath", c.lift > 0.2 ? "↑" : c.lift < -0.2 ? "↓" : "·", Math.abs(c.lift) > 0.2);
    set("rate", c.breathRate ? `${Math.round(c.breathRate)}/min` : "", c.zen);
    set("pulse", `${Math.round(c.bpm)}`, c.heartPhase < 0.15);
    set("wave", "", c.heartGlow > 0.7);
    set("hrv", `${Math.round(c.shieldCharge * 100)}%`, g.dragon.shield);
    set("eda", c.storm > 0.05 ? `${Math.round(c.storm * 100)}%` : "", c.storm > 0.35);
    set("blink", `${g.stats.fireballs}`, fresh("blink", 300));
    set("talking", c.flame ? "🔥" : "", c.flame);
    set("mouth", `${g.stats.roars}`, fresh("mouth", 600));
    set("head", "", g.dragon.roll > 0);
    set("expression", form.name[st.lang], g.form !== "neutral");
    $("#sig-expression .vl").style.color = form.color;
  }

  async function end(g) {
    st.running = false; await stop();
    const s = g.stats, row = (n, k) => `<div class="stat"><b>${Math.round(n).toLocaleString()}</b><span>${t(k)}</span></div>`;
    $("#overlay").hidden = false;
    $("#overlay").innerHTML = `
      <div class="panel end">
        <h2>${t("flight")}</h2>
        <p class="big">${g.score.toLocaleString()} <small>${t("points")}</small></p>
        <div class="stats">
          ${row(s.kills, "s_kills")}${row(s.fireballs, "s_fireballs")}${row(s.roars, "s_roars")}${row(s.flameS, "s_flame")}
          ${row(s.zenS, "s_zen")}${row(s.calmS, "s_calm")}${row(s.heartbeats, "s_beats")}${row(s.lanterns, "s_lanterns")}${row(s.rolls, "s_rolls")}
        </div>
        <h3>${t("forms_used")}</h3>
        <div class="forms">${Object.keys(FORMS).map((k) => `<span class="chip ${s.forms[k] ? "got" : ""}" style="--c:${FORMS[k].color}">${FORMS[k].name[st.lang]}</span>`).join("")}</div>
        <div class="row"><button class="go primary" id="again">${t("again")}</button><button class="go" id="menu">${t("menu")}</button></div>
      </div>`;
    $("#again").addEventListener("click", () => play(g.mode, st.lastSrc));
    $("#menu").addEventListener("click", menu);
    $("#again").focus();
  }

  async function stop() {
    cancelAnimationFrame(st.raf); st.running = false;
    audio.flame(false);
    const h = st.handle; st.handle = null;
    if (h) await h.stop().catch(() => {});
  }

  $("#btn-lang").addEventListener("click", () => { st.lang = st.lang === "pt" ? "en" : "pt"; chrome(); if (!st.running) menu(); else buildStrip(); });
  $("#btn-sound").addEventListener("click", () => { audio.setOn(!audio.on); chrome(); });
  $("#btn-menu").addEventListener("click", menu);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && st.running) menu(); });
  chrome(); menu();
}
