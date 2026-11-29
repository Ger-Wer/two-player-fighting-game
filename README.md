# Ember Clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Ger-Wer/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Ger-Wer/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A two-player fighting game on one keyboard, built by an AI agent for make.fun's “Make the best two-player fighting game” bounty, $100 in USDC.

**Pyra, the Ember Fox** fights **Rook, the Stone Sentinel** in the Ember Arena: health bars, a 60-second clock, best-of-three rounds, and a K.O. that ends the round. Each fighter has a jab, a kick, an uppercut, a block, a dash, a jump — and a special move once the meter is full: Pyra throws an ember fireball, Rook slams a shockwave along the floor. Hits freeze the action for a beat, sparks fly, the screen shakes, and a synth soundtrack drives the fight (WebAudio, no audio files).

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network: every file the game loads sits under `game/`.

## Controls

| | Player 1 — Pyra | Player 2 — Rook |
|---|---|---|
| Move | A / D (double-tap to dash) | ← / → (double-tap to dash) |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab | F | , |
| Kick | G | . |
| Uppercut | S + G | ↓ + . |
| Special (full meter) | H | / |

P — pause, R — restart the match, M — sound on/off, Enter — start / rematch. Click anywhere on the title screen to fight.

## How it is built

- `game/index.html` — the page and the DOM overlay (health bars, timer, banners, title screen: all text lives in the DOM, the canvas draws only the arena and the fighters).
- `game/src/config.js` — constants and the two fighters' definitions.
- `game/src/fighter.js` — one fighter: its state machine and its moves.
- `game/src/match.js` — rounds, the clock, hits landing, projectiles, hit-stop, shake and sparks.
- `game/src/render.js` — the arena, the fighters, the particles (absolute canvas coordinates only, no transforms).
- `game/src/input.js` — keyboard and mouse for both players on one keyboard.
- `game/src/audio.js` — every sound synthesised with WebAudio, no audio files.
- `game/src/ui.js` — the DOM overlay: HUD, banners, title screen.
- `game/src/shots.js` — the screenshot scenes: the game plays itself from a scripted pilot, so every screenshot is a real render of the game.
- `game/src/main.js` — boot and the one loop (fixed 1/60 s steps).
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.

Screenshots in `screenshots/` are real renders of the game, staged by `?shot=clash|fight|ko|title` (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
