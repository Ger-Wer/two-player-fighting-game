// Ember Clash — keyboard and mouse input.
// Two players share one keyboard: P1 on WASD + F/G/H, P2 on arrows + , . /
// The game reads `held` (down right now) and `pressed` (went down this step),
// so a tap is never lost between frames.
// Physical keys are read by `code`; where a browser or a headless driver
// sends a key event with an empty `code`, `key` is translated back to the
// code the game expects, so the controls still work.

import { GLOBAL_KEYS, P1_KEYS, P2_KEYS } from './config.js';

const PREVENTED = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash',
]);

// `key` -> `code` for the keys this game uses, when `code` is missing.
const KEY_TO_CODE = {
  Enter: 'Enter',
  Escape: 'Escape',
  ' ': 'Space',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ',': 'Comma',
  '.': 'Period',
  '/': 'Slash',
};
for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
  KEY_TO_CODE[letter] = 'Key' + letter.toUpperCase();
  KEY_TO_CODE[letter.toUpperCase()] = 'Key' + letter.toUpperCase();
}

/** The code this game knows a key event by, whatever the browser filled in. */
function eventCode(event) {
  if (event.code) return event.code;
  return KEY_TO_CODE[event.key] ?? event.key;
}

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];
  let anyKey = false;

  function onKeyDown(event) {
    const code = eventCode(event);
    if (PREVENTED.has(code)) event.preventDefault();
    if (!event.repeat) {
      pressed.add(code);
      anyKey = true;
    }
    held.add(code);
  }

  function onKeyUp(event) {
    held.delete(eventCode(event));
  }

  function onBlur() {
    held.clear();
    pressed.clear();
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    });
    anyKey = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  function readPlayer(keys) {
    return {
      left: held.has(keys.left),
      right: held.has(keys.right),
      leftPressed: pressed.has(keys.left),
      rightPressed: pressed.has(keys.right),
      jump: pressed.has(keys.jump),
      block: held.has(keys.block),
      light: pressed.has(keys.light),
      heavy: pressed.has(keys.heavy),
      special: pressed.has(keys.special),
      // Uppercut: heavy while holding block (S + G for P1, Down + . for P2).
      upper: pressed.has(keys.heavy) && held.has(keys.block),
    };
  }

  return {
    /** One frame's worth of input; call once per fixed step. */
    poll() {
      const state = {
        p1: readPlayer(P1_KEYS),
        p2: readPlayer(P2_KEYS),
        pause: pressed.has(GLOBAL_KEYS.pause) || pressed.has('Escape'),
        restart: pressed.has(GLOBAL_KEYS.restart),
        mute: pressed.has(GLOBAL_KEYS.mute),
        confirm: pressed.has(GLOBAL_KEYS.confirm) || pressed.has('Space'),
        anyKey,
        clicks: clicks.splice(0, clicks.length),
      };
      pressed.clear();
      anyKey = false;
      return state;
    },
    /** True while the named code is held (for menus that read raw keys). */
    isHeld(code) { return held.has(code); },
    wasPressed(code) { return pressed.has(code); },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('click', onClick);
    },
  };
}
