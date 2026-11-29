// Ember Clash — boot and the one loop: input is read every frame, the match
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and match over.
//
// ?shot=title|clash|fight|ko stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.

import { FIGHTERS, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatch, stepMatch } from './match.js';
import { createRenderer } from './render.js';
import { createUI } from './ui.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const ui = createUI();
let match = createMatch({ p1: FIGHTERS.pyra, p2: FIGHTERS.rook });

function setStatus(text) {
  status.textContent = text;
}

function playEvent(event) {
  switch (event.type) {
    case 'attack':
      audio.swing();
      break;
    case 'landed':
      if (event.move === 'heavy' || event.move === 'upper') audio.hitHeavy();
      else if (event.move === 'special') audio.hitUpper();
      else audio.hitLight();
      break;
    case 'block':
      audio.block();
      break;
    case 'jump':
      audio.jump();
      break;
    case 'land':
      audio.land();
      break;
    case 'dash':
      audio.dash();
      break;
    case 'fireball':
      audio.fireball();
      break;
    case 'slam':
      audio.slam();
      break;
    case 'ko':
      audio.ko();
      renderer.flash();
      break;
    case 'fight':
      audio.round();
      break;
    case 'round':
      audio.bell();
      break;
    case 'matchEnd':
      audio.win();
      break;
    default:
      break;
  }
}

function describe() {
  const { p1, p2 } = match;
  if (match.phase === 'matchEnd') {
    return `${match.matchWinner.def.name} wins the match, ${p1.wins} rounds to ${p2.wins}. Press Enter for a rematch.`;
  }
  if (match.phase === 'roundEnd') {
    return match.roundWinner
      ? `${match.roundWinner.def.name} takes round ${match.round}.`
      : `Round ${match.round} is a draw.`;
  }
  return `Round ${match.round}: ${p1.def.name} ${p1.hp} health, ${p2.def.name} ${p2.hp} health, ${Math.ceil(match.timer)} seconds left.`;
}

function freshMatch() {
  match = createMatch({ p1: FIGHTERS.pyra, p2: FIGHTERS.rook });
}

// Screen shake is a CSS transform on the canvas (the headless browser the
// maker screenshots with ignores canvas transforms, so the shake lives
// in the DOM instead).
function applyShake() {
  if (match.shake > 0.5) {
    canvas.style.transform = `translate(${(Math.random() - 0.5) * match.shake}px, ${(Math.random() - 0.5) * match.shake}px)`;
  } else {
    canvas.style.transform = '';
  }
}

function runShot(name) {
  const screen = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, match.time);
    ui.update(match, screen, match.time);
    applyShake();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;

    const keys = input.poll();
    if (keys.mute) audio.setMuted(!audio.muted);
    if (keys.anyKey) audio.unlock();

    if (screen === 'title') {
      // Click anywhere or press Enter to start. The screen changes first:
      // sound is decoration, and a browser that cannot play it must not
      // keep the player on the title screen.
      if (keys.confirm || keys.clicks.length > 0) {
        screen = 'play';
        setStatus(describe());
        try { audio.select(); audio.startMusic(); } catch { /* silent */ }
      }
      renderer.draw(match, match.time);
      ui.update(match, 'title', match.time);
      // The arena idles behind the title card.
      match.time += STEP;
      return;
    }

    if (keys.pause && screen === 'play') {
      screen = 'paused';
      audio.stopMusic();
      setStatus('Paused. Press P to keep fighting.');
    } else if (keys.pause && screen === 'paused') {
      screen = 'play';
      audio.startMusic();
      setStatus(describe());
    }

    if (screen === 'paused') {
      renderer.draw(match, match.time);
      ui.update(match, 'paused', match.time);
      return;
    }

    if (keys.restart) {
      freshMatch();
      setStatus(describe());
    }

    if (match.phase === 'matchEnd' && keys.confirm) {
      freshMatch();
      try { audio.select(); } catch { /* silent */ }
      setStatus(describe());
    }

    const events = [];
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepMatch(match, keys.p1, keys.p2, events);
      // Sound is decoration: one bad effect must not kill the frame.
      for (const event of events) {
        try { playEvent(event); } catch { /* silent */ }
      }
      events.length = 0;
    }
    renderer.draw(match, match.time);
    ui.update(match, 'play', match.time);
    applyShake();
    setStatus(describe());
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Read-only handle for local play-testing (screenshots, console checks).
window.__ember = { get match() { return match; }, input, audio };
