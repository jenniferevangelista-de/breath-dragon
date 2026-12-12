# 🐉 Breath Dragon · Dragão do Fôlego

**Fly a dragon with your body. Breathe to rise, blink to breathe fire, open your mouth to roar. Hands free.**

Breath Dragon is an arcade game where every signal the [Presage SmartSpectra SDK](https://smartspectra.presagetech.com/docs) reads from a webcam is a control. Nothing is pressed or held: your breathing, heartbeat, calm, face and voice fly the dragon over a woodcut night above Rio.

![Zen Glide: a blue Rain dragon gliding past festa junina balloons](docs/zen.png)

🎮 **Play in the browser (touch or keyboard stands in for the body):** https://jenniferevangelista-de.github.io/breath-dragon/
🎥 **Demo video:** VIDEO_LINK

## Every signal is a control

| Presage signal | What it does in the game |
|---|---|
| 🫁 Breathing trace | Breathe in to climb, breathe out to glide down |
| 🌙 Breathing rate | 8 breaths a minute or slower turns on **Zen Glide**: double balloons, soft music |
| ❤️ Pulse rate | Each heartbeat beats the wings and the zabumba drum |
| 〰️ Pulse wave | The dragon's heart glows with your own pulse wave |
| 🛡️ HRV (RMSSD) | A calm heart rhythm charges the shield |
| ⛈️ EDA trace | When arousal climbs, a storm rolls in with lightning |
| 👁️ Blink | Fireball |
| 🗣️ Talking | Flame stream for as long as you talk |
| 😮 Mouth open (face landmarks) | Roar: a shockwave that clears the sky |
| 🙆 Head turn / tilt (face landmarks) | Turn to fly forward or back, tilt for a barrel roll |
| 🎭 Expression | Changes the dragon's form and power (table below) |

Your face picks one of **8 forms**:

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
- **Zen Glide:** no enemies. Breathe slowly and collect balloons. Built for anyone who can breathe and blink but can't hold a controller.

The end screen shows **what your body did**: blinks that became fireballs, heartbeats that became drum hits, seconds of slow breathing, forms your face woke up.

## Accessibility and wellbeing

- **Hands free.** The full game is playable with breath, blinks and face alone: for people with limited hand movement, tremor, or just tired hands.
- **Calm is a power, not a test.** Slow breathing and a calm heart rhythm give you the shield and Zen Glide. Nothing punishes a fast heartbeat; it just makes the drum louder.
- Large type (Atkinson Hyperlegible), high contrast, sound on/off, Portuguese and English.
- Touch and keyboard modes so anyone can try it without a camera.

## Consent and data handling

- The camera turns on only after a consent screen, and only on the desktop app.
- Breath Dragon keeps **no images and no video**. Camera frames are handed to the SmartSpectra SDK inside the app, which uses your API key and Presage's authenticated channel. Presage's public documentation does not say where frames are processed, so this project does not claim on-device processing. SDK telemetry is turned off (`enableTelemetry: false`); see Presage's [Telemetry and Privacy](https://smartspectra.presagetech.com/docs/telemetry-and-privacy) page for the SDK's own requests and retention.
- The game keeps only the numbers it needs for the current flight, in memory. Nothing is saved when you close it.
- The recorded flight in the web demo is **numbers only** (breathing, pulse, face points), read from a video by a CI job. The video is never published by the game.
- **This is a game, not a medical device.** It does not diagnose, measure health or detect stress. Numbers on screen are labelled as game signals.

## What it doesn't do

- The browser version can't use the SDK (it ships for Node/Electron only). In the browser, touch or a recorded real session stands in for the body.
- Face expressions need good light and one face in view. If confidence is low, the dragon stays in its last form and falls back to Jade after 3 seconds.
- EDA and HRV need 35 to 60 seconds of reading before they appear, so the storm and shield wake up later in a flight.

## Run it

```bash
npm install
npm test                       # 17 tests: controls and game rules
PRESAGE_API_KEY=... npm start  # desktop app with the camera
node scripts/build.js --web    # browser build in web/ (touch + recorded flight)
```

A free API key is available at https://physiology.presagetech.com.

### Recording a real flight for the web demo

`.github/workflows/read-video.yml` reads `video/face.mp4` through the real SDK inside the real app (under Xvfb) and saves only the numbers to `sessions/recorded.json`. It needs the `PRESAGE_API_KEY` repository secret.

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
