// Sound, made live with Web Audio (no files): a zabumba kick on every heartbeat (your pulse is the tempo),
// a triângulo ting for each fireball, a roar, a flame hiss while you talk, and a chord that follows the dragon's form.

const CHORDS = {   // semitones from C3; happy = major, sad = minor, fear = diminished, surprise = augmented …
  neutral: [0, 7, 14], happy: [0, 4, 7, 12], angry: [0, 3, 6, 10], sad: [0, 3, 7, 10],
  fear: [0, 3, 6, 9], surprise: [0, 4, 8, 12], disgust: [0, 1, 7, 13], contempt: [0, 5, 10, 15],
};

export function createAudio() {
  let ac = null, master, pad = [], hiss = null, on = true;
  const hz = (semi) => 130.81 * 2 ** (semi / 12);

  function start() {
    if (ac) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
    setForm("neutral");
  }
  const env = (node, a, d, peak, when = ac.currentTime) => {
    node.gain.cancelScheduledValues(when);
    node.gain.setValueAtTime(0.0001, when);
    node.gain.exponentialRampToValueAtTime(peak, when + a);
    node.gain.exponentialRampToValueAtTime(0.0001, when + a + d);
  };
  function noise(seconds) {
    const b = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = b; return s;
  }

  function beat() {   // lub-dub on the zabumba
    if (!ac || !on) return;
    for (const [delay, f, peak] of [[0, 70, 0.9], [0.14, 58, 0.5]]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
      o.frequency.setValueAtTime(f * 2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      o.connect(g).connect(master); env(g, 0.005, 0.25, peak, t); o.start(t); o.stop(t + 0.3);
    }
  }
  function ting() {   // triângulo
    if (!ac || !on) return;
    for (const f of [2637, 3951]) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.value = f;
      o.connect(g).connect(master); env(g, 0.002, 0.5, 0.12); o.start(); o.stop(ac.currentTime + 0.6);
    }
  }
  function roar() {
    if (!ac || !on) return;
    const n = noise(1.2), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = "lowpass"; f.frequency.setValueAtTime(1800, ac.currentTime); f.frequency.exponentialRampToValueAtTime(120, ac.currentTime + 1.1);
    n.connect(f).connect(g).connect(master); env(g, 0.03, 1.1, 0.9); n.start();
    const o = ac.createOscillator(), og = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(110, ac.currentTime); o.frequency.exponentialRampToValueAtTime(45, ac.currentTime + 1);
    o.connect(og).connect(master); env(og, 0.03, 1, 0.25); o.start(); o.stop(ac.currentTime + 1.1);
  }
  function chime() {
    if (!ac || !on) return;
    const notes = [0, 2, 4, 7, 9], semi = 24 + notes[Math.floor(Math.random() * notes.length)];
    const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = hz(semi);
    o.connect(g).connect(master); env(g, 0.005, 0.8, 0.25); o.start(); o.stop(ac.currentTime + 0.9);
  }
  function thud() {
    if (!ac || !on) return;
    const n = noise(0.3), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "lowpass"; f.frequency.value = 400;
    n.connect(f).connect(g).connect(master); env(g, 0.005, 0.3, 0.8); n.start();
  }
  function flame(onNow) {
    if (!ac) return;
    if (onNow && on && !hiss) {
      hiss = { n: noise(2), f: ac.createBiquadFilter(), g: ac.createGain() };
      hiss.n.loop = true; hiss.f.type = "bandpass"; hiss.f.frequency.value = 900; hiss.f.Q.value = 0.7;
      hiss.n.connect(hiss.f).connect(hiss.g).connect(master); hiss.g.gain.value = 0.18; hiss.n.start();
    } else if ((!onNow || !on) && hiss) { hiss.n.stop(); hiss = null; }
  }
  function setForm(form) {
    if (!ac) return;
    for (const p of pad) { p.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.4); p.o.stop(ac.currentTime + 2); }
    pad = (CHORDS[form] ?? CHORDS.neutral).map((semi) => {
      const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = "sawtooth"; o.frequency.value = hz(semi); f.type = "lowpass"; f.frequency.value = 700;
      g.gain.value = 0.0001; g.gain.setTargetAtTime(on ? 0.03 : 0.0001, ac.currentTime, 0.6);
      o.connect(f).connect(g).connect(master); o.start(); return { o, g, f };
    });
  }
  function breath(lift) {   // the pad opens as you breathe in
    if (!ac) return;
    for (const p of pad) p.f.frequency.setTargetAtTime(500 + (lift + 1) * 700, ac.currentTime, 0.2);
  }
  function setOn(v) { on = v; if (master) master.gain.setTargetAtTime(v ? 0.6 : 0, ac.currentTime, 0.05); if (!v) flame(false); }

  return { start, beat, ting, roar, chime, thud, flame, setForm, breath, setOn, get on() { return on; } };
}
