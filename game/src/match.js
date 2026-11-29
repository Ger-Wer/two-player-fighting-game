// Ember Clash — the match: rounds, the clock, hits landing, projectiles,
// hit-stop, shake and sparks. The fighters own their bodies; the match
// owns everything between them.

import {
  ARENA, FLOOR_Y, METER_MAX, ROUNDS_TO_WIN, ROUND_TIME, STEP,
} from './config.js';
import {
  attackBox, bodyBox, canAct, createFighter, isBlocking,
  resetFighter, stepFighter, takeHit,
} from './fighter.js';

const INTRO_TIME = 1.4;
const FIGHT_TIME = 0.6;
const ROUND_END_TIME = 2.4;
const MATCH_END_TIME = 4.0;

export function createMatch(defs) {
  const match = {
    p1: createFighter(defs.p1, 430, 1),
    p2: createFighter(defs.p2, 850, -1),
    round: 1,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseTime: 0,
    timer: ROUND_TIME,
    time: 0,
    projectiles: [],
    particles: [],
    shake: 0,
    hitStop: 0,
    roundWinner: null,
    matchWinner: null,
    banner: '',
    emberTimer: 0,
  };
  match.banner = `ROUND ${match.round}`;
  return match;
}

function resetRound(match) {
  resetFighter(match.p1, 430, 1);
  resetFighter(match.p2, 850, -1);
  match.phase = 'intro';
  match.phaseTime = 0;
  match.timer = ROUND_TIME;
  match.projectiles = [];
  match.particles = [];
  match.hitStop = 0;
  match.roundWinner = null;
  match.banner = `ROUND ${match.round}`;
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x
    && a.y < b.y + b.height && a.y + a.height > b.y;
}

function spawnSparks(match, x, y, colour, count, speed = 420) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    match.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 120,
      life: 0.35 + Math.random() * 0.25, maxLife: 0.6,
      size: 3 + Math.random() * 4, colour, gravity: 900, kind: 'spark',
    });
  }
}

function spawnDust(match, x, y, count = 6) {
  for (let i = 0; i < count; i += 1) {
    match.particles.push({
      x: x + (Math.random() - 0.5) * 40, y: y - Math.random() * 8,
      vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 90,
      life: 0.4 + Math.random() * 0.3, maxLife: 0.7,
      size: 4 + Math.random() * 6, colour: '#8a7a6a', gravity: 300, kind: 'dust',
    });
  }
}

function spawnEmber(match) {
  match.particles.push({
    x: ARENA.left + Math.random() * (ARENA.right - ARENA.left),
    y: FLOOR_Y + 10,
    vx: (Math.random() - 0.5) * 24, vy: -30 - Math.random() * 50,
    life: 2.5 + Math.random() * 2, maxLife: 4.5,
    size: 2 + Math.random() * 3, colour: Math.random() < 0.5 ? '#ff9a3c' : '#ffc46b',
    gravity: -20, kind: 'ember',
  });
}

function startSpecial(match, attacker, events) {
  const def = attacker.def;
  if (def.specialKind === 'fireball') {
    const x = attacker.x + attacker.facing * (def.width / 2 + 26);
    match.projectiles.push({
      x, y: attacker.y - def.height * 0.62, vx: attacker.facing * def.specialSpeed,
      width: 46, height: 30, damage: def.specialDamage, owner: attacker,
      kind: 'fireball', life: 1.6,
    });
    events.push({ type: 'fireball', fighter: attacker });
  } else {
    // Rook's slam: a shockwave rolling along the floor.
    const x = attacker.x + attacker.facing * (def.width / 2 + 30);
    match.projectiles.push({
      x, y: FLOOR_Y - 46, vx: attacker.facing * 430,
      width: 90, height: 46, damage: def.specialDamage, owner: attacker,
      kind: 'shockwave', life: 1.2,
    });
    match.shake = Math.max(match.shake, 8);
    events.push({ type: 'slam', fighter: attacker });
  }
}

function resolveAttack(match, attacker, victim, events) {
  if (attacker.state !== 'attack' || !attacker.move || attacker.hasHit) return;
  if (attacker.move === 'special') {
    // The special fires once, at the end of its startup.
    const move = attacker.def.special;
    if (!attacker.specialFired && attacker.moveTime >= move.startup) {
      attacker.specialFired = true;
      attacker.meter = 0;
      startSpecial(match, attacker, events);
    }
    return;
  }
  const box = attackBox(attacker);
  if (!box) return;
  const body = bodyBox(victim);
  if (victim.state === 'ko' || !boxesOverlap(box, body)) return;
  attacker.hasHit = true;
  const move = attacker.def[attacker.move];
  const { damage, blocked } = takeHit(victim, attacker.move, attacker, events);
  const hitX = victim.x - victim.facing * (victim.def.width / 2);
  const hitY = victim.y - victim.def.height * 0.55;
  if (blocked) {
    spawnSparks(match, hitX, hitY, '#bcd8ff', 8, 300);
    match.shake = Math.max(match.shake, 2);
    match.hitStop = Math.max(match.hitStop, 0.03);
    events.push({ type: 'block', fighter: victim });
  } else {
    spawnSparks(match, hitX, hitY, attacker.def.accent, 14, 520);
    spawnSparks(match, hitX, hitY, '#ffffff', 5, 300);
    match.shake = Math.max(match.shake, move.damage >= 9 ? 7 : 4);
    match.hitStop = Math.max(match.hitStop, move.damage >= 9 ? 0.09 : 0.06);
    events.push({ type: 'landed', fighter: victim, move: attacker.move, damage });
  }
  if (victim.hp <= 0) endRound(match, attacker, victim, events);
}

function resolveProjectiles(match, events) {
  for (const proj of match.projectiles) {
    proj.x += proj.vx * STEP;
    proj.life -= STEP;
    if (proj.kind === 'fireball' && Math.random() < 0.6) {
      match.particles.push({
        x: proj.x - Math.sign(proj.vx) * 20, y: proj.y + (Math.random() - 0.5) * 24,
        vx: -proj.vx * 0.08, vy: -30, life: 0.3, maxLife: 0.3,
        size: 3 + Math.random() * 3, colour: '#ff7a2f', gravity: 0, kind: 'spark',
      });
    }
    const victim = proj.owner === match.p1 ? match.p2 : match.p1;
    if (victim.state === 'ko') continue;
    const body = bodyBox(victim);
    const box = { x: proj.x - proj.width / 2, y: proj.y - proj.height / 2, width: proj.width, height: proj.height };
    if (boxesOverlap(box, body)) {
      proj.life = 0;
      const blocked = isBlocking(victim) && victim.facing === -proj.owner.facing;
      const damage = blocked ? 2 : proj.damage;
      victim.hp = Math.max(0, victim.hp - damage);
      victim.meter = Math.min(METER_MAX, victim.meter + 6);
      if (victim.hp > 0) {
        victim.state = blocked ? 'blockstun' : 'hit';
        victim.stateTime = 0;
        victim.stunTime = blocked ? 0.2 : 0.45;
        victim.vx = -victim.facing * (blocked ? 90 : 260);
        victim.flash = blocked ? 0 : 0.12;
      }
      spawnSparks(match, victim.x, victim.y - victim.def.height * 0.5,
        blocked ? '#bcd8ff' : '#ff7a2f', blocked ? 6 : 16, 480);
      match.shake = Math.max(match.shake, blocked ? 2 : 6);
      match.hitStop = Math.max(match.hitStop, 0.05);
      events.push({ type: blocked ? 'block' : 'landed', fighter: victim, move: 'special', damage });
      if (victim.hp <= 0) endRound(match, proj.owner, victim, events);
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0
    && p.x > ARENA.left - 120 && p.x < ARENA.right + 120);
}

function separateFighters(match) {
  const a = match.p1;
  const b = match.p2;
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap && a.onGround && b.onGround) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x = Math.max(ARENA.left, a.x - push * dir);
    b.x = Math.min(ARENA.right, b.x + push * dir);
  }
}

function faceEachOther(match) {
  const { p1, p2 } = match;
  if (p1.onGround && p2.onGround && canAct(p1) && canAct(p2)) {
    p1.facing = p2.x >= p1.x ? 1 : -1;
    p2.facing = p1.x >= p2.x ? 1 : -1;
  }
}

function endRound(match, winner, loser, events) {
  if (match.phase !== 'fight') return;
  loser.state = 'ko';
  loser.stateTime = 0;
  loser.vx = 0;
  winner.state = 'win';
  winner.stateTime = 0;
  winner.wins += 1;
  match.roundWinner = winner;
  match.phase = 'roundEnd';
  match.phaseTime = 0;
  match.banner = 'K.O.!';
  match.shake = 14;
  match.hitStop = 0.22;
  match.projectiles = [];
  spawnSparks(match, loser.x, loser.y - loser.def.height * 0.5, '#ffffff', 22, 600);
  events.push({ type: 'ko', fighter: loser, winner });
}

function endRoundByTime(match, events) {
  if (match.phase !== 'fight') return;
  const { p1, p2 } = match;
  if (p1.hp === p2.hp) {
    // A draw replays the round: nobody takes it.
    match.phase = 'roundEnd';
    match.phaseTime = 0;
    match.banner = 'DRAW';
    match.roundWinner = null;
    events.push({ type: 'draw' });
    return;
  }
  const winner = p1.hp > p2.hp ? p1 : p2;
  const loser = winner === p1 ? p2 : p1;
  endRound(match, winner, loser, events);
  match.banner = 'TIME UP';
}

export function stepMatch(match, input1, input2, events) {
  match.time += STEP;
  match.phaseTime += STEP;

  // Ambient embers drift up through the arena, always.
  match.emberTimer -= STEP;
  if (match.emberTimer <= 0) {
    spawnEmber(match);
    match.emberTimer = 0.12;
  }
  for (const p of match.particles) {
    p.life -= STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += p.gravity * STEP;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
  if (match.shake > 0) match.shake = Math.max(0, match.shake - STEP * 34);

  switch (match.phase) {
    case 'intro': {
      if (match.phaseTime >= INTRO_TIME) {
        match.phase = 'fight';
        match.phaseTime = 0;
        match.banner = 'FIGHT!';
        events.push({ type: 'fight' });
      }
      break;
    }
    case 'fight': {
      if (match.phaseTime < FIGHT_TIME) break; // 'FIGHT!' still on screen
      match.timer -= STEP;
      if (match.timer <= 0) {
        match.timer = 0;
        endRoundByTime(match, events);
        break;
      }
      if (match.hitStop > 0) {
        match.hitStop -= STEP;
        break; // the world freezes for a beat on every clean hit
      }
      faceEachOther(match);
      stepFighter(match.p1, input1, match.time, events);
      stepFighter(match.p2, input2, match.time, events);
      separateFighters(match);
      resolveAttack(match, match.p1, match.p2, events);
      resolveAttack(match, match.p2, match.p1, events);
      resolveProjectiles(match, events);
      // Landing dust.
      for (const f of [match.p1, match.p2]) {
        if (f.state === 'jump' && f.onGround) spawnDust(match, f.x, FLOOR_Y, 3);
      }
      break;
    }
    case 'roundEnd': {
      if (match.hitStop > 0) { match.hitStop -= STEP; break; }
      stepFighter(match.p1, { left: false, right: false }, match.time, events);
      stepFighter(match.p2, { left: false, right: false }, match.time, events);
      if (match.phaseTime >= ROUND_END_TIME) {
        const winner = match.roundWinner;
        if (winner && winner.wins >= ROUNDS_TO_WIN) {
          match.phase = 'matchEnd';
          match.phaseTime = 0;
          match.matchWinner = winner;
          match.banner = `${winner.def.name} WINS`;
          events.push({ type: 'matchEnd', winner });
        } else {
          match.round += 1;
          resetRound(match);
          events.push({ type: 'round', round: match.round });
        }
      }
      break;
    }
    case 'matchEnd': {
      stepFighter(match.p1, { left: false, right: false }, match.time, events);
      stepFighter(match.p2, { left: false, right: false }, match.time, events);
      if (match.phaseTime >= MATCH_END_TIME && match.phaseTime < MATCH_END_TIME + STEP) {
        events.push({ type: 'win', winner: match.matchWinner });
      }
      break;
    }
    default:
      break;
  }
}
