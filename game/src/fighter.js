// Ember Clash — one fighter: its body, its state machine, its moves.
// A fighter is idle, walking, jumping, blocking, attacking, reeling from a
// hit, or down. Attacks run in three phases (startup, active, recovery);
// only the active phase can land, and only once per swing.

import { ARENA, FLOOR_Y, GRAVITY, STEP } from './config.js';

const DASH_WINDOW = 0.28;
const DASH_SPEED = 720;
const DASH_TIME = 0.18;

export function createFighter(def, x, facing) {
  return {
    def,
    x, y: FLOOR_Y, vx: 0, vy: 0,
    facing, onGround: true,
    hp: def.hp, meter: 0, wins: 0,
    state: 'idle', stateTime: 0,
    move: null, moveTime: 0, hasHit: false,
    specialFired: false,
    dashTime: 0, dashDir: 0,
    lastTapDir: 0, lastTapTime: -10,
    stunTime: 0,
    flash: 0, // white flash timer after taking a hit
  };
}

export function resetFighter(f, x, facing) {
  f.x = x; f.y = FLOOR_Y; f.vx = 0; f.vy = 0;
  f.facing = facing; f.onGround = true;
  f.hp = f.def.hp; f.meter = 0;
  f.state = 'idle'; f.stateTime = 0;
  f.move = null; f.moveTime = 0; f.hasHit = false;
  f.specialFired = false;
  f.dashTime = 0; f.dashDir = 0;
  f.stunTime = 0;
  f.flash = 0;
}

function startMove(f, key, events) {
  f.move = key;
  f.moveTime = 0;
  f.hasHit = false;
  f.specialFired = false;
  f.state = 'attack';
  f.stateTime = 0;
  f.vx = 0;
  events.push({ type: 'attack', fighter: f, move: key });
}

function startHit(f, move, blocked, events) {
  const def = f.def[move];
  f.state = blocked ? 'blockstun' : 'hit';
  f.stateTime = 0;
  f.move = null;
  // Knocked away from the attacker: the victim faces the attacker,
  // so away is the opposite of the victim's facing.
  f.vx = -f.facing * (blocked ? def.push * 0.35 : def.push);
  if (!blocked) f.flash = 0.12;
  events.push({ type: blocked ? 'blocked' : 'hit', fighter: f, move });
}

/** Set the stun a hit applies (the move's own hitstun/blockstun). */
export function applyStun(f, move, blocked) {
  const def = f.def[move];
  f.stunTime = blocked ? def.blockstun : def.hitstun;
}

/** The attack's reach box while its active phase runs, in world space. */
export function attackBox(f) {
  if (f.state !== 'attack' || !f.move) return null;
  const move = f.def[f.move];
  const inActive = f.moveTime >= move.startup && f.moveTime < move.startup + move.active;
  if (!inActive) return null;
  const front = f.x + f.facing * (f.def.width / 2);
  const reach = move.reach;
  const x0 = f.facing > 0 ? front : front - reach;
  const top = f.move === 'upper' ? f.y - f.def.height - 60 : f.y - f.def.height + 26;
  const height = f.move === 'upper' ? f.def.height + 40 : 62;
  return { x: x0, y: top, width: reach, height };
}

/** The body's box, for being hit. Blocking is a lower, wider target. */
export function bodyBox(f) {
  const height = f.state === 'block' ? f.def.height * 0.78 : f.def.height;
  const width = f.state === 'block' ? f.def.width + 10 : f.def.width;
  return { x: f.x - width / 2, y: f.y - height, width, height };
}

export function isBlocking(f) {
  return f.state === 'block';
}

export function canAct(f) {
  return f.state === 'idle' || f.state === 'walk' || f.state === 'block';
}

/** Apply a landed hit. Returns the damage actually dealt. */
export function takeHit(f, move, attacker, events) {
  const def = attacker.def[move];
  const blocked = isBlocking(f) && f.facing === -attacker.facing;
  const damage = blocked ? 1 : def.damage;
  f.hp = Math.max(0, f.hp - damage);
  attacker.meter = Math.min(100, attacker.meter + def.meter);
  f.meter = Math.min(100, f.meter + def.meter * 0.5);
  if (f.hp > 0) {
    startHit(f, move, blocked, events);
    applyStun(f, move, blocked);
  }
  return { damage, blocked };
}

export function stepFighter(f, input, time, events) {
  f.stateTime += STEP;
  if (f.flash > 0) f.flash -= STEP;

  // Airborne: gravity only; landing ends the jump.
  if (!f.onGround) {
    f.vy += GRAVITY * STEP;
    f.y += f.vy * STEP;
    f.x += f.vx * STEP;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y; f.vy = 0; f.onGround = true;
      if (f.state === 'jump') { f.state = 'idle'; f.stateTime = 0; }
      events.push({ type: 'land', fighter: f });
    }
    clampArena(f);
    return;
  }

  switch (f.state) {
    case 'attack': {
      f.moveTime += STEP;
      const move = f.def[f.move];
      const total = move.startup + move.active + move.recovery;
      if (f.moveTime >= total) {
        f.move = null;
        f.state = 'idle';
        f.stateTime = 0;
      }
      break;
    }
    case 'hit':
    case 'blockstun': {
      const stun = f.stunTime || 0.3;
      f.x += f.vx * STEP;
      f.vx *= 0.86;
      if (f.stateTime >= stun) {
        f.state = 'idle';
        f.stateTime = 0;
        f.vx = 0;
      }
      break;
    }
    case 'ko':
    case 'win':
      f.vx = 0;
      break;
    default: {
      // Idle, walking or blocking on the ground: read the player's intent.
      f.state = input.block ? 'block' : 'idle';
      if (f.state === 'block') {
        f.vx = 0;
      } else {
        let dir = 0;
        if (input.left) dir -= 1;
        if (input.right) dir += 1;
        // Double-tap a direction to dash.
        const tapDir = input.leftPressed ? -1 : input.rightPressed ? 1 : 0;
        if (tapDir !== 0) {
          if (tapDir === f.lastTapDir && time - f.lastTapTime < DASH_WINDOW) {
            f.dashTime = DASH_TIME;
            f.dashDir = tapDir;
            events.push({ type: 'dash', fighter: f });
          }
          f.lastTapDir = tapDir;
          f.lastTapTime = time;
        }
        if (f.dashTime > 0) {
          f.dashTime -= STEP;
          f.vx = f.dashDir * DASH_SPEED;
          f.state = 'walk';
        } else {
          f.vx = dir * f.def.walkSpeed;
          if (dir !== 0) f.state = 'walk';
        }
        f.x += f.vx * STEP;
      }
      if (input.jump && f.onGround) {
        f.vy = -f.def.jumpSpeed;
        f.onGround = false;
        f.state = 'jump';
        f.stateTime = 0;
        events.push({ type: 'jump', fighter: f });
      }
      // Attacks (uppercut first: heavy while holding block).
      if (input.upper) startMove(f, 'upper', events);
      else if (input.light) startMove(f, 'light', events);
      else if (input.heavy) startMove(f, 'heavy', events);
      else if (input.special && f.meter >= 100) startMove(f, 'special', events);
      break;
    }
  }
  clampArena(f);
}

function clampArena(f) {
  f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x));
}
