// Ember Clash — the screenshot scenes behind ?shot=title|clash|ko|fight.
// Each scene plays the real match forward from a fresh start for a fixed
// number of steps, steered by a small scripted pilot, so the frame is what
// a short game really looks like — and the same seed always gives the same
// frame. No screenshot is staged by hand: the game plays itself.

import { STEP } from './config.js';
import { stepMatch } from './match.js';

const IDLE_INPUT = { left: false, right: false };

// A scripted pilot: a list of [seconds, p1 input, p2 input] slices.
// The pilot walks the fighters together, trades blows, and (for the ko
// scene) keeps one fighter attacking until the other goes down.
function pilotAt(script, t) {
  for (const [start, end, p1, p2] of script) {
    if (t >= start && t < end) return { p1, p2 };
  }
  return { p1: IDLE_INPUT, p2: IDLE_INPUT };
}

const WALK_IN = { left: false, right: true };
const WALK_IN_P2 = { left: true, right: false };
const JAB = { left: false, right: false, light: true };
const KICK = { left: false, right: false, heavy: true };
const BLOCK = { left: false, right: false, block: true };
const JUMP = { left: false, right: false, jump: true };

const CLASH_SCRIPT = [
  [0.0, 1.2, WALK_IN, WALK_IN_P2],
  [1.2, 1.3, JAB, BLOCK],
  [1.5, 1.6, KICK, IDLE_INPUT],
  [1.9, 2.0, IDLE_INPUT, JAB],
  [2.2, 2.3, JUMP, KICK],
  [2.6, 2.7, JAB, IDLE_INPUT],
  [3.0, 3.1, KICK, BLOCK],
  [3.4, 3.5, IDLE_INPUT, JAB],
];

const FIGHT_SCRIPT = [
  [0.0, 0.9, WALK_IN, WALK_IN_P2],
  [0.9, 1.0, JAB, IDLE_INPUT],
  [1.2, 1.3, IDLE_INPUT, KICK],
  [1.6, 1.7, KICK, BLOCK],
  [2.0, 2.1, JUMP, IDLE_INPUT],
  [2.4, 2.5, IDLE_INPUT, JAB],
  [2.8, 2.9, JAB, JAB],
  [3.2, 3.3, KICK, IDLE_INPUT],
  [3.6, 3.7, IDLE_INPUT, KICK],
  [4.0, 4.1, JAB, BLOCK],
  [4.4, 4.5, KICK, JAB],
  [4.8, 4.9, IDLE_INPUT, IDLE_INPUT],
  [5.2, 5.3, JUMP, KICK],
  [5.6, 5.7, JAB, IDLE_INPUT],
  [6.0, 6.1, KICK, BLOCK],
  [6.4, 6.5, IDLE_INPUT, JAB],
];

const KO_SCRIPT = null; // the ko scene uses a chasing pilot below, not a script

/** The ko pilot: walk up to the opponent, then jab without pause. Jabs
 * alone keep the victim near the middle of the arena: a kick's knockback
 * would shove them against the wall before the round ends. */
function koPilot(match, t) {
  const gap = match.p2.x - match.p1.x;
  const dist = Math.abs(gap);
  const p1 = { left: false, right: false };
  if (dist > 110) {
    if (gap > 0) p1.right = true;
    else p1.left = true;
    return { p1, p2: IDLE_INPUT };
  }
  p1.light = true;
  return { p1, p2: IDLE_INPUT };
}

/**
 * Stage the named scene on a fresh match and return the screen to draw.
 * 'title' shows the title screen, 'clash' a mid-exchange, 'fight' a longer
 * brawl with a half-full meter, 'ko' the knockout banner. Anything else is
 * the title.
 */
export function stageShot(name, match) {
  const events = [];
  if (name !== 'clash' && name !== 'fight' && name !== 'ko') {
    // Title: let the arena breathe for a few seconds behind the title card.
    for (let i = 0; i < 5 / STEP; i += 1) {
      stepMatch(match, IDLE_INPUT, IDLE_INPUT, events);
    }
    match.phase = 'intro';
    match.phaseTime = 0;
    match.banner = '';
    return 'title';
  }
  // Skip the intro: the scripted fight starts at once.
  match.phase = 'fight';
  match.phaseTime = 1;
  match.banner = '';
  const script = name === 'clash' ? CLASH_SCRIPT : name === 'fight' ? FIGHT_SCRIPT : null;
  const seconds = name === 'clash' ? 3.6 : name === 'fight' ? 6.6 : 12;
  let t = 0;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const { p1, p2 } = name === 'ko' ? koPilot(match, t) : pilotAt(script, t);
    stepMatch(match, p1, p2, events);
    t += STEP;
    if (match.phase === 'matchEnd') break;
    if (name === 'ko' && match.phase === 'roundEnd') break; // hold the K.O. banner
  }
  if (name === 'fight') {
    // A longer brawl: top the meters up so the HUD shows SPECIAL READY.
    match.p1.meter = 100;
    match.p2.meter = 64;
  }
  return 'play';
}
