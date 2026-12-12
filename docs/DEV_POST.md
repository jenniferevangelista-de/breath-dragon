---
title: Breath Dragon: I turned every Presage signal into a game control (blink = fireball, breath = flight, heartbeat = drum)
published: false
tags: devchallenge, presagechallenge, gamedev, accessibility
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09)*

## What I Built

**Breath Dragon is an arcade game you fly with your body. Breathe to rise, blink to breathe fire, open your mouth to roar. No hands.**

Most camera-vitals demos put a number on screen. I wanted the opposite: a game where **every** signal the SmartSpectra SDK reads has a job, so you feel your own body steering something.

You are a long, eastern-style dragon gliding over a woodcut night above Rio de Janeiro: Sugarloaf Mountain, the cable car, festa junina paper balloons. Ink-blot "worries" fly at you. You fight them with your face.

![Battle mode: the Ember dragon mid-flight](BATTLE_SCREENSHOT)

## Demo

🎥 VIDEO_LINK (2 min: a real camera flight, then Zen Glide)

🎮 Play in the browser: https://jenniferevangelista-de.github.io/breath-dragon/
(The SDK runs only in Node/Electron, so the web version flies with touch or keyboard, or replays a real recorded Presage flight.)

## Code

{% embed https://github.com/jenniferevangelista-de/breath-dragon %}

## How It Responds to Human Signals

Eleven signals, eleven controls:

| Signal (SmartSpectra) | Control |
|---|---|
| 🫁 Breathing trace | In: climb. Out: glide down |
| 🌙 Breathing rate | ≤ 8 breaths/min turns on **Zen Glide** |
| ❤️ Pulse rate | Every beat flaps the wings and hits the zabumba drum |
| 〰️ Pulse wave | The dragon's heart glows with your pulse wave |
| 🛡️ HRV (RMSSD) | A calm heart rhythm charges the shield |
| ⛈️ EDA trace | Rising arousal brings a lightning storm |
| 👁️ Blink | Fireball |
| 🗣️ Talking | Flame stream while you talk |
| 😮 Mouth open (478 landmarks) | Roar shockwave |
| 🙆 Head turn / tilt (landmarks) | Fly forward / barrel roll |
| 🎭 Expression (8 classes) | Changes the dragon's form |

The expression model picks one of **8 dragon forms**, each with a power: happy is Gold (double points), angry is Ember (piercing fire), sad is Rain (slow healing), fear is Ghost (phase through hits), surprise is Lightning (speed), disgust is Venom, contempt is Eclipse (homing fire), neutral is Jade. Pulling faces at the camera to switch forms mid-fight turned out to be the funniest part of playtesting.

A few design decisions:

- **Signals decide things; they aren't decoration.** Calm isn't a score, it's the shield. Slow breathing isn't a badge, it's a game mode.
- **Nothing punishes your body.** A fast heart only makes the drum louder; a storm is something to fly through, not a penalty.
- **Each signal is debounced to feel fair:** a blink fires on the rising edge with a 0.25 s guard, a roar needs the mouth open while *not* talking, a form only changes on a stable expression at 50%+ confidence, and falls back to Jade after 3 s without one.
- **Breath is normalised to you.** Lift is your breathing trace scaled over a 12-second window, so shallow and deep breathers both get the full sky.
- The end screen tells you **what your body did**: blinks that became fireballs, heartbeats that became drum hits, seconds of slow breathing, the forms your face woke up.

## Prize Categories

- **Best Game or Interactive Experience:** a full arcade loop (two modes, 8 forms, scoring, combos, sound) where the body is the only controller.
- **Best Accessibility or Wellbeing Use:** fully hands-free. Zen Glide has no enemies and rewards slow breathing, for anyone who can breathe and blink but can't hold a controller. Large type, high contrast, Portuguese and English.

## Consent and Data Handling

- The camera only starts after a consent screen, and only in the desktop app.
- The game records **no images or video**. It keeps only the numbers for the current flight, in memory, and turns the camera off when the flight ends.
- Frames are handed to the SmartSpectra SDK inside the app with my API key. Presage's public docs don't say where frames are processed, so I don't claim on-device processing. SDK telemetry is off.
- The web demo's recorded flight is numbers only (breathing, pulse, face points), read from a video by a CI job.
- **It's a game, not a medical device.** No diagnosis, no health claims, no stress detection.

## What I learned

PLACEHOLDER: fill after the real camera flight (what felt good, what needed tuning).

Thanks to Presage and the DEV team for a second round. 🐉
