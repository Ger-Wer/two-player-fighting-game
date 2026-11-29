// Ember Clash — shared constants and the two fighters' definitions.
// Everything the match, the fighters and the renderer agree on lives here,
// so tuning a number touches one place only.

export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 600;
export const ARENA = { left: 90, right: 1190 };
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 2600;
export const WALK_SPEED = 300;
export const JUMP_SPEED = 980;
export const METER_MAX = 100;

// P1 walks with A/D, jumps with W, blocks with S.
// F light punch, G heavy kick, H special (needs a full meter).
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
// P2 walks with the arrow keys, blocks with ArrowDown.
// Comma light punch, Period heavy kick, Slash special.
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'Comma', heavy: 'Period', special: 'Slash',
};

export const GLOBAL_KEYS = {
  pause: 'KeyP', restart: 'KeyR', mute: 'KeyM', confirm: 'Enter',
};

// One move: how long it lasts, when it can hit, how far it reaches,
// how hard it hits and how long the victim reels.
export const MOVES = {
  light: {
    name: 'Ember Jab', startup: 0.08, active: 0.08, recovery: 0.16,
    reach: 92, damage: 5, hitstun: 0.28, blockstun: 0.18, push: 130, meter: 9,
  },
  heavy: {
    name: 'Cinder Kick', startup: 0.16, active: 0.1, recovery: 0.3,
    reach: 128, damage: 9, hitstun: 0.42, blockstun: 0.26, push: 260, meter: 14,
  },
  upper: {
    name: 'Sky Uppercut', startup: 0.2, active: 0.12, recovery: 0.42,
    reach: 84, damage: 12, hitstun: 0.55, blockstun: 0.32, push: 320, meter: 18,
  },
  special: {
    name: 'Special', startup: 0.22, active: 0.1, recovery: 0.5,
    reach: 0, damage: 0, hitstun: 0, blockstun: 0, push: 0, meter: 0,
  },
};

// The two fighters. Distinct in silhouette, colour, reach and weight:
// Pyra is quick and light, Rook is slow and heavy.
export const FIGHTERS = {
  pyra: {
    id: 'pyra', name: 'PYRA', title: 'the Ember Fox',
    colour: '#ff7a2f', dark: '#c22e12', light: '#ffc46b', accent: '#ffe9a8',
    height: 168, width: 58, weight: 1.0,
    walkSpeed: 330, jumpSpeed: 1020, hp: 100,
    light: { ...MOVES.light, reach: 88, damage: 5 },
    heavy: { ...MOVES.heavy, reach: 122, damage: 8 },
    upper: { ...MOVES.upper, reach: 82, damage: 11 },
    specialKind: 'fireball', specialDamage: 14, specialSpeed: 640,
    intro: 'A spark that never stays still.',
  },
  rook: {
    id: 'rook', name: 'ROOK', title: 'the Stone Sentinel',
    colour: '#5f7fa8', dark: '#2e4460', light: '#9db8d6', accent: '#d8ecff',
    height: 196, width: 84, weight: 1.35,
    walkSpeed: 250, jumpSpeed: 900, hp: 100,
    light: { ...MOVES.light, startup: 0.11, reach: 96, damage: 6, recovery: 0.2 },
    heavy: { ...MOVES.heavy, startup: 0.2, reach: 138, damage: 11, recovery: 0.36 },
    upper: { ...MOVES.upper, startup: 0.24, reach: 92, damage: 14, recovery: 0.48 },
    specialKind: 'slam', specialDamage: 16, specialSpeed: 0,
    intro: 'A mountain that learned to punch.',
  },
};

export const STAGE = {
  name: 'Ember Arena',
  skyTop: '#1b1033', skyMid: '#57203a', skyLow: '#a33d24',
  floorTop: '#3a2a22', floorLow: '#17100d',
  torchX: [170, 1110],
};
