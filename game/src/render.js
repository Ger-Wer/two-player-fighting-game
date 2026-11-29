// Ember Clash — everything the player sees on the canvas: the arena, the two
// fighters, the sparks. Fighters are drawn from canvas shapes (no image
// files), so each one has its own silhouette.
//
// NOTE on the drawing style: this file uses absolute coordinates only —
// no ctx.translate / scale / rotate, no arcTo and no quadratic curves. The
// headless browser the maker screenshots with ignores canvas transforms and
// drops arcTo and quadratic paths, so every shape is placed by arithmetic
// (a fighter's local x is mirrored by hand: worldX = f.x + f.facing * localX).
// All text lives in the DOM overlay (ui.js): canvas fillText renders
// illegibly in that same browser.

import { ARENA, FLOOR_Y, STAGE, VIEW } from './config.js';

const TAU = Math.PI * 2;

// Rounded rect built from arc() corners: the screenshot engine drops
// arcTo() paths, so the corners are arcs drawn by hand.
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arc(x + w - rad, y + rad, rad, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arc(x + w - rad, y + h - rad, rad, 0, Math.PI / 2);
  ctx.lineTo(x + rad, y + h);
  ctx.arc(x + rad, y + h - rad, rad, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + rad);
  ctx.arc(x + rad, y + rad, rad, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/**
 * A limb as a thick round-capped stroke from (x0, y0) toward `angle`
 * (local space: 0 points at the opponent, -PI/2 points up). The fighter's
 * facing mirrors the x direction by hand; no canvas transform is used.
 */
function limb(ctx, f, x0, y0, len, thick, angle, colour) {
  const ex = x0 + Math.cos(angle) * len;
  const ey = y0 + Math.sin(angle) * len;
  ctx.strokeStyle = colour;
  ctx.lineWidth = thick;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.x + f.facing * x0, y0);
  ctx.lineTo(f.x + f.facing * ex, ey);
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let flashTime = 0;

  function drawStage(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, STAGE.skyTop);
    sky.addColorStop(0.55, STAGE.skyMid);
    sky.addColorStop(1, STAGE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, FLOOR_Y + 2);

    // Low sun, with a soft halo of solid rings (no radial gradient).
    circle(ctx, 640, 300, 110, 'rgba(255, 179, 71, 0.18)');
    circle(ctx, 640, 300, 82, 'rgba(255, 179, 71, 0.22)');
    circle(ctx, 640, 300, 64, '#ffb347');
    // Drifting clouds.
    ctx.fillStyle = 'rgba(27, 16, 51, 0.55)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((time * 12 + i * 430) % 1500) - 110;
      ctx.beginPath();
      ctx.ellipse(cx, 120 + i * 46, 130, 22, 0, 0, TAU);
      ctx.fill();
    }

    // Mountain silhouette.
    ctx.fillStyle = '#241533';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(180, 380); ctx.lineTo(340, FLOOR_Y);
    ctx.lineTo(520, 420); ctx.lineTo(700, FLOOR_Y);
    ctx.lineTo(880, 360); ctx.lineTo(1060, FLOOR_Y);
    ctx.lineTo(1280, 430); ctx.lineTo(1280, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    // Arena floor.
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW.height);
    floor.addColorStop(0, STAGE.floorTop);
    floor.addColorStop(1, STAGE.floorLow);
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);
    ctx.fillStyle = 'rgba(255, 180, 90, 0.25)';
    ctx.fillRect(0, FLOOR_Y, VIEW.width, 3);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y + 24 + i * 16);
      ctx.lineTo(VIEW.width, FLOOR_Y + 24 + i * 16);
      ctx.stroke();
    }

    // Hanging banners.
    for (const [x, colour] of [[330, '#7a1f2b'], [950, '#1f3a5f']]) {
      ctx.fillStyle = colour;
      ctx.fillRect(x - 34, 0, 68, 150);
      ctx.beginPath();
      ctx.moveTo(x - 34, 150); ctx.lineTo(x, 178); ctx.lineTo(x + 34, 150);
      ctx.closePath();
      ctx.fill();
      circle(ctx, x, 62, 16, 'rgba(255, 233, 168, 0.85)');
      circle(ctx, x, 62, 9, colour);
    }

    // Torches: post, cup and a flame of stacked solid circles.
    for (const x of STAGE.torchX) {
      ctx.fillStyle = '#241a12';
      ctx.fillRect(x - 5, FLOOR_Y - 92, 10, 92);
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(x - 14, FLOOR_Y - 100, 28, 12);
      const flick = Math.sin(time * 9 + x) * 4 + Math.sin(time * 23 + x * 2) * 2;
      const fy = FLOOR_Y - 122 + flick * 0.4;
      circle(ctx, x, fy, 26, 'rgba(255, 122, 47, 0.25)');
      circle(ctx, x, fy, 17, 'rgba(255, 122, 47, 0.55)');
      circle(ctx, x, fy - 4, 10, 'rgba(255, 200, 90, 0.9)');
      circle(ctx, x, fy - 6, 5, '#ffe9a8');
    }
  }

  // Local x of a body part, mirrored by facing and shifted by the lean.
  // `upper` parts sway with the pose (a hit leans the torso back).
  // `rect` is the world left edge of a rectangle whose local left edge is
  // `lx` and whose width is `w`: facing left, the rect extends the other way.
  function makeMirror(f, lean) {
    const sway = f.facing * lean * 90;
    return {
      x: (lx, upper = false) => f.x + f.facing * lx + (upper ? sway : 0),
      rect: (lx, w, upper = false) => {
        const base = f.x + f.facing * lx + (upper ? sway : 0);
        return f.facing > 0 ? base : base - w;
      },
    };
  }

  function drawPyra(f, time) {
    const d = f.def;
    const bob = f.state === 'idle' ? Math.sin(time * 3 + 1) * 3 : 0;
    const h = d.height;
    const legSwing = f.state === 'walk' ? Math.sin(time * 12) * 14 : 0;
    const crouch = f.state === 'block' ? 14 : 0;
    const lean = f.state === 'hit' ? -0.22 : f.state === 'attack' && f.move === 'heavy' ? 0.16 : 0.05;
    const hipY = f.y - 78 + bob * 0.4 - crouch;
    const shoulderY = hipY - 52;
    const M = makeMirror(f, lean);
    const X = (lx, upper) => M.x(lx, upper);

    // Tail: a sweeping flame tail behind, drawn as thick line segments
    // (the engine drops quadratic curves, so the curve is segmented).
    const tailWave = Math.sin(time * 4) * 6;
    const tailWave2 = Math.sin(time * 4 + 1) * 8;
    ctx.strokeStyle = d.colour;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(X(-14), hipY + 6);
    ctx.lineTo(X(-32), hipY - 4 + tailWave * 0.5);
    ctx.lineTo(X(-46), hipY - 24 + tailWave);
    ctx.lineTo(X(-58), hipY - 46 + tailWave2);
    ctx.stroke();
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(X(-40), hipY - 26);
    ctx.lineTo(X(-50), hipY - 34 + tailWave * 0.5);
    ctx.lineTo(X(-58), hipY - 46 + tailWave2);
    ctx.stroke();

    // Legs and feet.
    limb(ctx, f, -6, hipY, 78 - crouch, 15, Math.PI / 2 + 0.12 + legSwing * 0.02, d.dark);
    limb(ctx, f, 8, hipY, 78 - crouch, 15, Math.PI / 2 - 0.12 - legSwing * 0.02, d.dark);
    circle(ctx, X(-6) + legSwing * 0.4 * f.facing, f.y - 4, 6, d.accent);
    circle(ctx, X(10) - legSwing * 0.4 * f.facing, f.y - 4, 6, d.accent);

    // Torso with a belly stripe.
    ctx.fillStyle = d.colour;
    rr(ctx, M.rect(-17, 34, true), shoulderY, 34, hipY - shoulderY + 6, 12);
    ctx.fill();
    ctx.fillStyle = d.accent;
    rr(ctx, M.rect(-8, 16, true), shoulderY + 14, 16, hipY - shoulderY - 12, 8);
    ctx.fill();

    // Head with fox ears and a flame tuft.
    const headY = shoulderY - 16;
    circle(ctx, X(6, true), headY, 21, d.colour);
    ctx.fillStyle = d.colour;
    ctx.beginPath();
    ctx.moveTo(X(-8, true), headY - 14); ctx.lineTo(X(-16, true), headY - 38); ctx.lineTo(X(2, true), headY - 22);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(X(8, true), headY - 16); ctx.lineTo(X(16, true), headY - 38); ctx.lineTo(X(24, true), headY - 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.moveTo(X(-8, true), headY - 16); ctx.lineTo(X(-13, true), headY - 30); ctx.lineTo(X(-2, true), headY - 20);
    ctx.closePath(); ctx.fill();
    // Flame tuft: a spiky polygon, no curves.
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.moveTo(X(2, true), headY - 18);
    ctx.lineTo(X(10, true), headY - 40);
    ctx.lineTo(X(4, true), headY - 52);
    ctx.lineTo(X(14, true), headY - 38);
    ctx.lineTo(X(20, true), headY - 34);
    ctx.lineTo(X(12, true), headY - 18);
    ctx.closePath(); ctx.fill();
    // Eye and snout.
    ctx.fillStyle = '#1b1033';
    ctx.beginPath(); ctx.ellipse(X(14, true), headY - 4, 4.5, 6, 0.2 * f.facing, 0, TAU); ctx.fill();
    circle(ctx, X(15.5, true), headY - 6, 1.6, '#fff');
    ctx.fillStyle = d.light;
    ctx.beginPath(); ctx.ellipse(X(24, true), headY + 4, 8, 5, 0, 0, TAU); ctx.fill();
    circle(ctx, X(30, true), headY + 3, 2.6, '#1b1033');

    // Arms depend on the pose.
    const armY = shoulderY + 10;
    if (f.state === 'attack' && f.move === 'light') {
      limb(ctx, f, 10, armY, 52, 12, 0.08, d.colour);
      circle(ctx, X(62, true), armY + 4, 8, d.accent);
      limb(ctx, f, -8, armY, 30, 12, 2.4, d.dark);
    } else if (f.state === 'attack' && f.move === 'heavy') {
      // Cinder Kick: the leg extends instead.
      limb(ctx, f, 6, hipY, 96, 16, 0.12, d.dark);
      ctx.fillStyle = d.accent;
      ctx.beginPath(); ctx.ellipse(X(102, true), hipY + 10, 13, 6, 0, 0, TAU); ctx.fill();
      limb(ctx, f, 10, armY, 34, 12, -0.5, d.colour);
      limb(ctx, f, -8, armY, 30, 12, 2.6, d.dark);
    } else if (f.state === 'attack' && f.move === 'upper') {
      limb(ctx, f, 8, armY, 56, 12, -1.25, d.colour);
      circle(ctx, X(8 + Math.cos(-1.25) * 56, true), armY + Math.sin(-1.25) * 56, 8, d.accent);
      limb(ctx, f, -8, armY, 30, 12, 2.4, d.dark);
    } else if (f.state === 'attack' && f.move === 'special') {
      limb(ctx, f, 10, armY, 44, 12, -0.35, d.colour);
      limb(ctx, f, -8, armY, 40, 12, 0.5, d.colour);
      circle(ctx, X(58, true), armY - 14, 12 + Math.sin(time * 20) * 3, '#ffcf3f');
    } else if (f.state === 'block') {
      limb(ctx, f, 8, armY, 40, 12, -0.9, d.colour);
      limb(ctx, f, -6, armY, 38, 12, -1.5, d.dark);
      ctx.strokeStyle = 'rgba(255, 233, 168, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(X(26, true), armY - 6, 34, -1.2, 1.2); ctx.stroke();
    } else if (f.state === 'win') {
      limb(ctx, f, 8, armY, 46, 12, -1.5, d.colour);
      limb(ctx, f, -8, armY, 34, 12, 0.6, d.dark);
    } else {
      const swing = f.state === 'walk' ? Math.sin(time * 12) * 0.35 : Math.sin(time * 3) * 0.08;
      limb(ctx, f, 10, armY, 36, 12, 0.5 + swing, d.colour);
      limb(ctx, f, -8, armY, 36, 12, 0.5 - swing, d.dark);
    }

    if (f.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.flash * 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - h / 2, 34, h / 2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRook(f, time) {
    const d = f.def;
    const bob = f.state === 'idle' ? Math.sin(time * 2.2) * 2 : 0;
    const h = d.height;
    const legSwing = f.state === 'walk' ? Math.sin(time * 9) * 10 : 0;
    const crouch = f.state === 'block' ? 18 : 0;
    const lean = f.state === 'hit' ? -0.18 : f.state === 'attack' && f.move === 'heavy' ? 0.14 : 0.03;
    const hipY = f.y - 92 + bob * 0.4 - crouch;
    const shoulderY = hipY - 62;
    const M = makeMirror(f, lean);
    const X = (lx, upper) => M.x(lx, upper);

    // Legs: thick stone columns, and heavy feet.
    limb(ctx, f, -16, hipY, 92 - crouch, 24, Math.PI / 2 + 0.08 + legSwing * 0.015, d.dark);
    limb(ctx, f, 18, hipY, 92 - crouch, 24, Math.PI / 2 - 0.08 - legSwing * 0.015, d.dark);
    ctx.fillStyle = '#1b1033';
    ctx.beginPath(); ctx.ellipse(X(-16) + legSwing * 0.3 * f.facing, f.y - 5, 18, 7, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X(20) - legSwing * 0.3 * f.facing, f.y - 5, 18, 7, 0, 0, TAU); ctx.fill();

    // Torso with a glowing core and rocky cracks.
    ctx.fillStyle = d.colour;
    rr(ctx, M.rect(-34, 68, true), shoulderY, 68, hipY - shoulderY + 8, 14);
    ctx.fill();
    const pulse = 0.7 + Math.sin(time * 5) * 0.3;
    circle(ctx, X(4, true), shoulderY + 34, 11, `rgba(255, 190, 80, ${pulse})`);
    circle(ctx, X(4, true), shoulderY + 34, 5, '#ffcf3f');
    ctx.strokeStyle = 'rgba(27, 16, 51, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X(-20, true), shoulderY + 12); ctx.lineTo(X(-8, true), shoulderY + 26); ctx.lineTo(X(-16, true), shoulderY + 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(X(22, true), shoulderY + 8); ctx.lineTo(X(12, true), shoulderY + 22);
    ctx.stroke();

    // Shoulder plates.
    circle(ctx, X(-30, true), shoulderY + 6, 20, d.dark);
    circle(ctx, X(34, true), shoulderY + 6, 20, d.dark);
    circle(ctx, X(-30, true), shoulderY + 2, 12, d.light);
    circle(ctx, X(34, true), shoulderY + 2, 12, d.light);

    // Head: small, set low between the shoulders, glowing eyes.
    ctx.fillStyle = d.colour;
    rr(ctx, M.rect(-14, 32, true), shoulderY - 22, 32, 26, 8);
    ctx.fill();
    circle(ctx, X(2, true), shoulderY - 10, 3, '#ffcf3f');
    circle(ctx, X(14, true), shoulderY - 10, 3, '#ffcf3f');
    ctx.fillStyle = d.dark;
    ctx.fillRect(M.rect(-2, 22, true), shoulderY - 2, 22, 3);

    // Arms.
    const armY = shoulderY + 14;
    if (f.state === 'attack' && f.move === 'light') {
      limb(ctx, f, 22, armY, 58, 20, 0.05, d.colour);
      circle(ctx, X(82, true), armY + 3, 13, d.dark);
      limb(ctx, f, -22, armY, 40, 20, 2.5, d.dark);
    } else if (f.state === 'attack' && f.move === 'heavy') {
      limb(ctx, f, 16, hipY, 110, 24, 0.1, d.dark);
      ctx.fillStyle = '#1b1033';
      ctx.beginPath(); ctx.ellipse(X(126, true), hipY + 10, 18, 9, 0, 0, TAU); ctx.fill();
      limb(ctx, f, 22, armY, 40, 20, -0.5, d.colour);
      limb(ctx, f, -22, armY, 38, 20, 2.6, d.dark);
    } else if (f.state === 'attack' && f.move === 'upper') {
      limb(ctx, f, 20, armY, 66, 20, -1.2, d.colour);
      circle(ctx, X(20 + Math.cos(-1.2) * 66, true), armY + Math.sin(-1.2) * 66, 13, d.dark);
      limb(ctx, f, -22, armY, 40, 20, 2.5, d.dark);
    } else if (f.state === 'attack' && f.move === 'special') {
      // Both fists slam down together.
      limb(ctx, f, 20, armY, 52, 20, 1.15, d.colour);
      limb(ctx, f, -18, armY, 52, 20, 1.35, d.dark);
      circle(ctx, X(20 + Math.cos(1.15) * 52, true), armY + Math.sin(1.15) * 52, 12, d.dark);
      circle(ctx, X(-18 + Math.cos(1.35) * 52, true), armY + Math.sin(1.35) * 52, 12, d.dark);
    } else if (f.state === 'block') {
      limb(ctx, f, 20, armY, 46, 20, -0.8, d.colour);
      limb(ctx, f, -20, armY, 44, 20, -1.4, d.dark);
      ctx.strokeStyle = 'rgba(216, 236, 255, 0.9)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(X(44, true), armY - 4, 42, -1.2, 1.2); ctx.stroke();
    } else if (f.state === 'win') {
      limb(ctx, f, 20, armY, 56, 20, -1.5, d.colour);
      limb(ctx, f, -20, armY, 40, 20, 0.6, d.dark);
    } else {
      const swing = f.state === 'walk' ? Math.sin(time * 9) * 0.3 : Math.sin(time * 2.2) * 0.06;
      limb(ctx, f, 22, armY, 46, 20, 0.45 + swing, d.colour);
      limb(ctx, f, -22, armY, 46, 20, 0.45 - swing, d.dark);
    }

    if (f.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.flash * 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - h / 2, 48, h / 2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFighter(f, time) {
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    const air = Math.max(0, (FLOOR_Y - f.y) / 300);
    ctx.ellipse(f.x, FLOOR_Y + 8, 46 * (1 - air * 0.4), 8 * (1 - air * 0.4), 0, 0, TAU);
    ctx.fill();
    if (f.state === 'ko') {
      // Lying flat on the floor, eyes crossed out (drawn strokes, no text).
      ctx.fillStyle = f.def.colour;
      const x0 = f.x - (f.def.height / 2) * f.facing;
      const x1 = f.x + (f.def.height / 2) * f.facing;
      rr(ctx, Math.min(x0, x1), FLOOR_Y - 36, f.def.height, 44, 18);
      ctx.fill();
      circle(ctx, f.x + f.facing * (f.def.height / 2 - 8), FLOOR_Y - 22, 20, f.def.dark);
      const ex = f.x + f.facing * (f.def.height / 2 - 8);
      const ey = FLOOR_Y - 22;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const dx of [-7, 7]) {
        ctx.beginPath();
        ctx.moveTo(ex + dx - 4, ey - 4); ctx.lineTo(ex + dx + 4, ey + 4);
        ctx.moveTo(ex + dx + 4, ey - 4); ctx.lineTo(ex + dx - 4, ey + 4);
        ctx.stroke();
      }
      return;
    }
    if (f.def.id === 'pyra') drawPyra(f, time);
    else drawRook(f, time);
  }

  function drawProjectiles(match) {
    for (const p of match.projectiles) {
      if (p.kind === 'fireball') {
        circle(ctx, p.x, p.y, 30, 'rgba(255, 122, 47, 0.3)');
        circle(ctx, p.x, p.y, 20, 'rgba(255, 122, 47, 0.7)');
        circle(ctx, p.x, p.y, 12, '#ffe9a8');
      } else {
        ctx.fillStyle = 'rgba(255, 190, 80, 0.25)';
        ctx.beginPath(); ctx.ellipse(p.x, FLOOR_Y - 10, p.width / 2 + 14, 14, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#c9a86a';
        ctx.beginPath();
        ctx.moveTo(p.x - p.width / 2, FLOOR_Y);
        ctx.lineTo(p.x - p.width / 2 + 14, FLOOR_Y - p.height);
        ctx.lineTo(p.x + p.width / 2 - 6, FLOOR_Y - p.height - 10);
        ctx.lineTo(p.x + p.width / 2, FLOOR_Y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#8a7a5a';
        ctx.beginPath(); ctx.moveTo(p.x - 10, FLOOR_Y); ctx.lineTo(p.x, FLOOR_Y - 30); ctx.lineTo(p.x + 12, FLOOR_Y); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawParticles(match) {
    for (const p of match.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.kind === 'ember' ? a * 0.8 : a;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'spark' ? a : 1), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return {
    draw(match, time) {
      drawStage(time);
      drawParticles(match);
      drawProjectiles(match);
      drawFighter(match.p1, time);
      drawFighter(match.p2, time);
      if (flashTime > 0) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5, flashTime)})`;
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        flashTime -= 0.03;
      }
    },
    flash() { flashTime = 0.4; },
  };
}
