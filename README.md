# 🐉 Breath Dragon · Dragão do Fôlego

**Fly a dragon with your body. Breathe to rise, blink to breathe fire, open your mouth to roar. No hands in flight.**

Breath Dragon is an arcade game where every signal the [Presage SmartSpectra SDK](https://smartspectra.presagetech.com/docs) reads from a webcam is a control. Nothing is pressed or held: your breathing, heartbeat, calm, face and voice fly the dragon over a woodcut night above Rio.

![Zen Glide: a blue Rain dragon gliding past festa junina balloons](docs/zen.png)

🎮 **Play in the browser (touch or keyboard, or ▶ Watch a real recorded flight):** https://jenniferevangelista-de.github.io/breath-dragon/
📱 **Android app with the real camera (Android 9+, arm64):** https://jenniferevangelista-de.github.io/breath-dragon/breath-dragon.apk
💻 **Real camera in any browser, one command** (needs your Presage key): `docker run -p 7860:7860 -e PRESAGE_API_KEY=your_key ghcr.io/jenniferevangelista-de/breath-dragon`, then open http://localhost:7860
🎥 **Demo video (1:56, narrated), a real person's recorded flight:** https://jenniferevangelista-de.github.io/breath-dragon/media/breath-dragon-demo.mp4

![A real person on the left, the dragon flying on what Presage read from him on the right](https://jenniferevangelista-de.github.io/breath-dragon/media/flight.gif)

## By the numbers

| | |
|---|---|
| **11** | Presage signals, each one a game control |
| **8** | facial expressions, each one a dragon form with its own power |
| **0** | buttons in flight, images stored, keys in the browser |
| **4** | ways to fly: Android app (native SDK), browser camera (live server), desktop (Electron), web (touch or a recorded real flight) |
| **30** | camera frames a second reaching the SDK in the browser camera test |
| **19/min · 63 bpm** | breathing and pulse Presage read live in that test, with **9 of 11** signals arriving |
| **26 + 2** | automated tests (JavaScript + Kotlin), plus 3 end-to-end runs on GitHub: browser camera with the real key, Android emulator, iPhone WebKit |
| **2** | Presage SDKs used, both 3.5.0: Node (desktop and live server) and Android |
| **3** | Presage models the SDK loaded on top of its breathing, pulse and face pipeline, by its own log: `expressions-inference`, `eda-tonic-inference`, `phasic-bp-inference` |

The Android app was also flown by the author on her own phone with its front camera.

## Every signal is a control

| Presage signal | What it does in the game |
|---|---|
| 🫁 Breathing trace | Breathe in to climb, breathe out to glide down |
| 🌙 Breathing rate | 8 breaths a minute or slower, held for 8 seconds while not talking, turns on **slow wings**: slow motion, double balloons |
| ❤️ Pulse rate | Each heartbeat beats the wings and the zabumba drum. Before the first pulse reading there is no beat at all: nothing is invented |
| 〰️ Pulse wave | The dragon's heart glows with your own pulse wave |
| 🛡️ HRV (RMSSD) | A steady pulse rhythm charges the shield |
| ⛈️ EDA trace | When arousal climbs, a storm rolls in with lightning |
| 👁️ Blink | Fireball |
| 🗣️ Talking | Flame stream for as long as you talk |
| 😮 Mouth open (face landmarks) | Roar: a shockwave that clears the sky |
| 🙆 Head turn / tilt (face landmarks) | Turn to fly forward or back, tilt for a barrel roll |
| 🎭 Expression | Changes the dragon's form and power (table below) |

Your face picks one of **8 forms**. Hold the expression for 1.5 s (a flicker doesn't count); the menu lists them, and a banner names the face and the power each time the form changes:

| Expression | Form | Power |
|---|---|---|
| 😐 Neutral | Jade | Balanced |
| 😄 Happy | Gold | Double points |
| 😠 Angry | Ember | Fire pierces through |
| 😢 Sad | Rain | Heals slowly |
| 😨 Fear | Ghost | Phases through hits |
| 😲 Surprise | Lightning | Speed |
| 🤢 Disgust | Venom | Leaves a venom trail |
| 😒 Contempt | Eclipse | Fireballs home in |

Two modes:
- **Battle:** ink-blot worries fly at you. Scare them off.
- **Zen Glide:** a two-minute session with no enemies. Breathe slowly and collect balloons, then see a calm summary. Built for anyone who can breathe and blink but can't hold a controller.

The end screen shows **what your body did**: blinks that became fireballs, heartbeats that became drum hits, seconds of slow breathing, forms your face woke up, and **which of the 11 signals actually arrived** this flight (a signal the SDK never sent is shown as "not read", not faked).

## Accessibility and wellbeing

- **No hands in flight.** Once a flight starts, it is flown with breath, blinks and face alone: for people with limited hand movement, tremor, or just tired hands. Starting a flight takes one tap, a click or the Enter key, so a helper or a switch device can start it.
- **Calm is a power, not a test.** Slow breathing and a steady pulse rhythm give you slow wings and the shield. Nothing punishes a fast heartbeat; it just makes the drum louder.
- **Long-blink option.** Everyone blinks without meaning to. Turn on *Long blink* in the menu and only a deliberate half-second blink fires, so involuntary blinks never count as a move.
- **Fair start.** With the camera, no worry attacks until the SDK sends its first reading (about 15 seconds), and an expression must be held for 1.5 seconds to change the dragon's form, so a passing flicker doesn't.
- Large type (Atkinson Hyperlegible), high contrast, sound on/off, Portuguese and English.
- Touch and keyboard modes so anyone can try it without a camera. A finger has no pulse, so touch mode simulates pace and pulse and marks them **sim** on screen and on the end screen.

## Consent and data handling

- The camera turns on only after a consent screen. The public web page has no camera button; the browser camera exists only on a live server you run with your own key (below).
- **Browser camera (live server):** Presage has no browser SDK, so the page sends small JPEG frames (640 px on the long side, about 30 a second) over a WebSocket to the server, which hands each one to the official Presage Node SDK and drops it at once. Only the numbers come back. Frames are never written to disk or logged; each flight runs in its own process that ends with the flight; a flight is capped at 10 minutes. The key stays in the server's environment: players never see or paste it.
- Breath Dragon keeps **no images and no video**. Camera frames are handed to the SmartSpectra SDK inside the app, which authenticates with **your own** Presage API key over Presage's channel. On Android the key you paste is kept in the app's private storage on that phone only; uninstalling the app (or clearing its data) deletes it, and a rejected key is deleted automatically. Authenticated requests let Presage associate SDK use with your key (see their Telemetry and Privacy page). The APK on GitHub is signed with a development key, not distributed through Google Play. Presage's public documentation does not say where frames are processed, so this project does not claim on-device processing. SDK telemetry is turned off (`enableTelemetry: false`); see Presage's [Telemetry and Privacy](https://smartspectra.presagetech.com/docs/telemetry-and-privacy) page for the SDK's own requests and retention.
- The game keeps only the numbers it needs for the current flight, in memory. Nothing is saved when you close it.
- The recorded flight in the web demo is **numbers** (breathing, pulse, face points) read by a CI job from a 62-second CC BY 4.0 vlog excerpt by David Revoy (`video/CREDITS.md`). The web page plays that same public clip in a corner, in sync, so you can see the face the numbers came from. The game itself never stores or uploads anyone's video.
- **This is a game, not a medical device.** It does not diagnose, measure health or detect stress. EDA is shown as *arousal*, a game signal that brings weather, never as a stress reading.

## What it doesn't do

- Presage has no browser SDK, so the browser camera needs the live server (one `docker run`). It is not hosted publicly: a server that reads 30 frames a second needs about two CPU cores, more than free hosting offers. The public page plays the recorded real flight and touch mode; on a phone, use the Android app.
- No iPhone build yet: installing outside the App Store needs an Apple developer account.
- Face expressions need good light and one face in view. If confidence is low, the dragon stays in its last form and falls back to Jade after 3 seconds.
- EDA and HRV need 35 to 60 seconds of clean reading before they appear, so the storm and shield wake up later in a flight. In the 62-second recorded flight, HRV never arrived: the replay shows it as "…" (waiting) and the end screen says "not read".

## How it was tested

Each line says what was checked and how. Nothing below is claimed from a run that did not happen.

| Check | How | Result |
|---|---|---|
| Game rules, signal handling, live server without a key | `npm test` (Node) | 26 tests pass |
| Web build, every mode | `scripts/smoke.cjs`: battle and zen, with the recorded flight and with touch, in Chromium | the clock moves, no page errors |
| iPhone browser | Playwright WebKit (iPhone 14, landscape and portrait) and Mobile Safari in the iOS Simulator, on GitHub's macOS runner | the recorded flight and touch play; Presage numbers reach the dragon |
| Android app with the real SDK | Android 14 emulator on GitHub, a CC BY video fed in as the front camera | the app installs, the SDK authenticates and finds the face; blinks and speech reached the game. It found two bugs (a frozen flight, a crash when the camera was still stopping), both fixed |
| Browser camera through the live server, with the real key | Chromium on GitHub, its camera fed a CC BY face video, a two-minute Zen flight (`tests/e2e/live-camera.cjs`, workflow `dragon-live`) | **passes**: 30 frames a second reached the SDK; breathing (19/min), pulse (63 bpm), pulse wave, arousal, blinks, speech, head and expression all came back and flew the dragon. HRV needs a longer clean reading. [Run log](https://github.com/jenniferevangelista-de/who-else-was-there/actions/runs/50665858199) (the key lives in that repo's secrets), saved result `docs/live-browser-result.json`, screenshot below |
| Android app on a real phone | the author's own Android phone, front camera, her personal build | **works**: the SDK reads her and the dragon flies. Hand-tested, so no numbers were recorded from that flight |

![Browser camera test: the dragon flying on breathing 19/min and pulse 63 read live by Presage through the server; the camera picture in the corner](docs/live-browser.png)

The recorded flight is one person (David Revoy, CC BY 4.0). Its numbers are what Presage returned, but one person is not a test of how well the mapping works for everyone.

## Run it

```bash
npm install
npm test                       # 26 tests: controls, game rules, Android payload, live server, docs match the code
PRESAGE_API_KEY=... npm start  # desktop app with the camera
node scripts/build.js --web    # browser build in web/ (touch + recorded flight)
PRESAGE_API_KEY=... node server/live.mjs   # live server: open http://localhost:7860, play with the camera in the browser
```

Or with Docker, no Node needed: `docker run -p 7860:7860 -e PRESAGE_API_KEY=your_key ghcr.io/jenniferevangelista-de/breath-dragon`. On another device in the same network the browser needs https for the camera, so put the server behind any https proxy or tunnel.

A free API key is available at https://physiology.presagetech.com.

### The Android app

`android/` wraps the same game page in a WebView and runs the **Presage SmartSpectra Android SDK 3.5.0** natively on the front camera. Each metrics payload is converted to JSON (`MetricsJson.kt`) in exactly the shape `src/signals.js` reads, so desktop and phone share one game. A Kotlin unit test writes that JSON to `tests/fixtures/android-metrics.json`, and a JS test checks the game reads every signal from it. The player pastes their Presage key once; it stays in the app's private storage on that phone.

```bash
node scripts/build.js --mobile          # the page, into android/app/src/main/assets/web
cd android && ./gradlew assembleRelease # needs the Android SDK (compileSdk 36)
```

### Recording a real flight for the web demo

`.github/workflows/read-video.yml` reads a video you choose (default `video/revoy_cc_by.mp4`) through the real SDK inside the real app (under Xvfb) and saves only the numbers to `sessions/recorded.json`. It needs the `PRESAGE_API_KEY` repository secret.

## How it's built

| File | Job |
|---|---|
| `src/signals.js` | Turns the SDK's metrics into one plain frame |
| `src/face.js` | Mouth opening, head turn and tilt from the 478 face points |
| `src/controls.js` | Frame → controls (lift, fire, roar, flame, shield, storm, form) |
| `src/game.js` | The game rules, deterministic, tested without a screen |
| `app/renderer/render.js` | Woodcut drawing on canvas |
| `app/renderer/audio.js` | Zabumba on your heartbeat, triangle on each fireball, chords per form |
| `app/main.cjs` | Electron main process hosting the SDK |

Made for the [Presage SmartSpectra SDK Challenge, Round Two](https://dev.to/challenges/presage-2026-12-09).

MIT License.
