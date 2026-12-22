---
title: Breath Dragon: I turned every Presage signal into a game control (blink = fireball, breath = flight, face = form)
cover_image: https://jenniferevangelista-de.github.io/breath-dragon/media/battle.png
published: true
tags: devchallenge, presagechallenge, gamedev, accessibility
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09)*

## What I Built

**Breath Dragon is an arcade game you fly with your body. Breathe to rise, blink to breathe fire, open your mouth to roar. No hands.**

Most camera-vitals demos put a number on screen. I wanted the opposite: a game where **every** signal the SmartSpectra SDK reads has a job, so you feel your own body steering something.

You are a long, eastern-style dragon gliding over a woodcut night above Rio de Janeiro: Sugarloaf Mountain, the cable car, festa junina paper balloons. Ink-blot "worries" fly at you. You fight them with your face.

![The dragon flying on numbers Presage read from a real person, whose face plays in the corner](https://jenniferevangelista-de.github.io/breath-dragon/media/flight.gif)

## By the numbers

- **11** Presage signals, each one a game control · **8** expressions, each one a dragon form
- **0** buttons in flight, **0** images stored, **0** keys in the browser
- **4** ways to fly: Android app, browser camera, desktop, web
- **30** frames a second into the SDK in the browser test, where Presage read **19 breaths/min** and **63 bpm** live, with **9 of 11** signals arriving
- **26 + 2** automated tests (JavaScript + Kotlin) and **3** end-to-end runs on GitHub
- **2** Presage SDKs (Node and Android, 3.5.0) and the **3** models the SDK loaded by its own log: `expressions-inference`, `eda-tonic-inference`, `phasic-bp-inference`

## Demo

🎥 **Demo video (1:56, narrated):** https://jenniferevangelista-de.github.io/breath-dragon/media/breath-dragon-demo.mp4

The flight in the video is real. I ran the SmartSpectra SDK on a recorded vlog of a real person (David Revoy, [CC BY 4.0](https://archive.org/details/vlog-pepper-carrot-book-4-is-now-available)), kept only the numbers it returned, and replayed them into the game. The person plays in the corner, in sync, so you can match each blink to its fireball.

🎮 Play in the browser: https://jenniferevangelista-de.github.io/breath-dragon/
(The public page flies with touch or keyboard, or replays that real recorded flight beside its source video: press ▶ Watch an example flight.)

💻 **Real camera in any browser, one command** (with your Presage key): `docker run -p 7860:7860 -e PRESAGE_API_KEY=your_key ghcr.io/jenniferevangelista-de/breath-dragon`, then open http://localhost:7860 and press 📷 Play with the camera. Presage has no browser SDK, so this small server runs the official Node SDK: the page sends ~30 small JPEG frames a second over a WebSocket, the SDK reads each one, the frame is dropped, and only the numbers come back. Players never see or paste a key.

![Browser camera test: breathing 19/min and pulse 63 read live by Presage through the server, the camera picture in the corner](https://raw.githubusercontent.com/jenniferevangelista-de/breath-dragon/main/docs/live-browser.png)

📱 Android app with the real front camera (Android 9+): https://jenniferevangelista-de.github.io/breath-dragon/breath-dragon.apk. You paste your own Presage key once.

![End screen: what your body did, and which of the 11 signals actually arrived](https://jenniferevangelista-de.github.io/breath-dragon/media/endscreen.png)

## Code

{% embed https://github.com/jenniferevangelista-de/breath-dragon %}

## How It Responds to Human Signals

Eleven signals, eleven controls:

| Signal (SmartSpectra) | Control |
|---|---|
| 🫁 Breathing trace | In: climb. Out: glide down |
| 🌙 Breathing rate | ≤ 8 breaths/min, held 8 s while not talking, turns on **slow wings** (slow motion, double balloons) |
| ❤️ Pulse rate | Every beat flaps the wings and hits the zabumba drum (no reading yet: no beat, nothing invented) |
| 〰️ Pulse wave | The dragon's heart glows with your pulse wave |
| 🛡️ HRV (RMSSD) | A steady pulse rhythm charges the shield |
| ⛈️ EDA trace | Rising arousal brings a lightning storm |
| 👁️ Blink | Fireball |
| 🗣️ Talking | Flame stream while you talk |
| 😮 Mouth open (478 landmarks) | Roar shockwave |
| 🙆 Head turn / tilt (landmarks) | Fly forward / barrel roll |
| 🎭 Expression (8 classes) | Changes the dragon's form |

The expression model picks one of **8 dragon forms**. Hold a face for 1.5 s; a banner names the face and its power each time the form changes:

| Your face | Dragon form | Power |
|---|---|---|
| 😐 Neutral | Jade | Balanced |
| 😄 Smile | Gold | Double points |
| 😠 Anger | Ember | Fire pierces through |
| 😢 Sadness | Rain | Heals slowly |
| 😨 Fear | Ghost | Phases through hits |
| 😲 Surprise | Lightning | Speed burst |
| 🤢 Disgust | Venom | Venom trail |
| 😒 Contempt | Eclipse | Homing fireballs |
 In the recorded flight, one person talking to a camera for a minute woke up 4 of the 8 forms (Jade, Gold, Rain, Lightning) without trying to, each held long enough to count.

A few design decisions:

- **Signals decide things; they aren't decoration.** A steady rhythm isn't a score, it's the shield. Slow breathing isn't a badge, it's slow wings.
- **No fake numbers.** Until the SDK sends a signal, its slot shows "…" and it does nothing. With the camera or the replay, no default heart rate drives the drum, and no enemy attacks until the first reading arrives. (Touch mode is the exception, and says so: a finger has no pulse, so pace and pulse are simulated there and marked **sim**.)
- **Nothing punishes your body.** A fast heart only makes the drum louder; a storm is something to fly through, not a penalty.
- **Each signal is debounced to feel fair:** a blink fires on the rising edge with a 0.25 s guard, a roar needs the mouth open while *not* talking, a form only changes when a stable expression at 50%+ confidence is **held for 1.5 s**, and falls back to Jade after 3 s without one. Slow wings need two slow readings 8+ seconds apart and no talking, because talking scrambles the breathing rate.
- **Breath is normalised to you.** Lift is your breathing trace scaled over a 12-second window, so shallow and deep breathers both get the full sky.
- The end screen tells you **what your body did**: blinks that became fireballs, heartbeats that became drum hits, seconds of slow breathing, the forms your face woke up, and which of the 11 signals actually arrived.

## Prize Categories

- **Best Game or Interactive Experience:** a full arcade loop (two modes, 8 forms, scoring, combos, sound) where the body is the only controller.
- **Best Accessibility or Wellbeing Use:** no hands in flight (starting one takes a single tap, click or Enter, so a helper or a switch can do it). Zen Glide is a two-minute session with no enemies that rewards slow breathing, for anyone who can breathe and blink but can't hold a controller. A **long-blink** option makes only deliberate half-second blinks fire, so involuntary blinking is never a move. Large type, high contrast, Portuguese and English.

## Consent and Data Handling

- The camera only starts after a consent screen, in the desktop app or the Android app. The web page never asks for it.
- The game records **no images or video**. It keeps only the numbers for the current flight, in memory, and turns the camera off when the flight ends.
- Frames are handed to the SmartSpectra SDK inside the app, which authenticates with **your own** Presage key. On Android the key stays in the app's private storage on that phone; uninstalling the app deletes it, and a rejected key is deleted automatically. Authenticated requests let Presage associate SDK use with your key (their Telemetry and Privacy page covers it). The APK is signed with a development key, not distributed through Google Play. Presage's public docs don't say where frames are processed, so I don't claim on-device processing. SDK telemetry is off.
- The web demo's recorded flight is numbers (breathing, pulse, face points) read by a CI job from a public CC BY 4.0 vlog clip, which plays in a corner in sync so you can see the face behind the numbers.
- **It's a game, not a medical device.** No diagnosis, no health claims, no stress detection. EDA is labelled *arousal* and only changes the weather.

## How I tested it

- **Game rules:** 26 automated tests, including one that fails if a number in these docs drifts from the code.
- **iPhone browser:** WebKit at iPhone size and Mobile Safari in the iOS Simulator: the recorded flight and touch play, and the Presage numbers reach the dragon.
- **Android app, real SDK:** an Android 14 emulator on GitHub, with a CC BY video as its front camera. The SDK authenticated and found the face; blinks and speech reached the game. That run caught two bugs (a flight frozen on its first frame, a crash when the camera was still stopping), both fixed before this post.
- **Browser camera, real key, end to end:** Chromium on GitHub with its camera fed a CC BY face video, a two-minute Zen flight through the live server. **It passes:** 30 frames a second reached the SDK, and breathing (19/min), pulse (63 bpm), pulse wave, arousal, blinks, speech, head and expression all came back and flew the dragon. HRV needs a longer clean reading. The result is saved in the repo (`docs/live-browser-result.json`) and a test checks these numbers against it.
- **Android app on a real phone:** I flew it on my own Android phone with the front camera, and it works. That was by hand, so there are no numbers from it. The emulator's virtual camera crops the picture and the SDK kept asking for more of the chest. On a real phone, propped at arm's length with your chest in view, the game shows the SDK's own hint until breath arrives, and no worry attacks before then.

## What I learned

Running the real SDK on real video taught me more than the docs did:

- **It wants your chest, not only your face.** My first test video was cropped at the shoulders. The SDK found the face, then returned status code 7, *Chest Not Visible*, on 426 of 428 frames: blinks and talking came through, breathing and pulse never did. So the consent screen now says, before the camera starts: hold the phone at arm's length and show your face **and** chest.
- **Signals arrive at different speeds, so I gave them different jobs.** Blink, talking, expression and face points arrive from the first second, so they drive the action (fire, flame, forms, steering). The breathing trace follows within seconds. Breathing rate and pulse take longer, and HRV needs about a minute of clean pulse. Those slow signals change modes (Zen Glide, the shield) instead of being moment-to-moment controls, so the game is playable while the SDK is still warming up.
- **The SDK takes ~18 s before the first number.** In the recording, nothing came back for the first 18 seconds. The replay skips that warm-up; the live game holds every enemy back and says so until the first number arrives.
- **Not every signal shows up, so the game has to say so.** In the 62-second recorded flight, HRV never arrived (it needs about a minute of clean pulse) and pulse came through only twice, both under 50% confidence, so in the replay the drum never plays. The vlog is non-stop talking, so the five confident breathing-rate readings are set aside as well (talking scrambles the rhythm), and the end screen says exactly that: "read, set aside (talking)". My first version quietly used a default 72 bpm for the drum. I removed it: now a missing signal shows "…", does nothing, and the end screen lists it as "not read".
- **The expression model is the SDK's call, not mine.** At one point the vlogger is grinning and holding up his book while the SDK's stable label is "sad", so the dragon turns Rain. I kept the SDK's label instead of second-guessing it, and only made forms wait 1.5 s so a flicker doesn't count.
- **A face that isn't alive has no pulse.** An AI-generated test face gave blinks and talking but never a heart rate. That was Round One's whole game ([Ghost Hunt](https://github.com/jenniferevangelista-de/who-else-was-there)), and here it became a sanity check.
- **A browser can use Presage after all, through a server.** My first live-server runs failed in instructive ways: the SDK stops if frames arrive below its rate (21 a second was too few), and a network stall longer than 2 s between frame timestamps ends the session. The fix was two JPEG encodes in flight in the page, a frame clock that shortens a stall to one frame, and a fresh reader that takes over if the SDK stops anyway.
- **One game page, four shells.** Desktop (Electron + Node SDK), Android (WebView + native Android SDK), browser camera (live server + Node SDK) and web (touch + replay) all feed the same `toFrame()` shape, so the dragon doesn't know which body-reader it is talking to. A Kotlin test writes the Android payload as JSON and a JS test checks the game reads every signal from it.

Thanks to Presage and the DEV team for a second round. 🐉
