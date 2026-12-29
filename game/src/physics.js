// Stone physics: friction, late curl, sweeping and stone-on-stone hits.
// One integrator serves the live game, the aim preview and Maren's search,
// so the weight a player sets is the weight the sheet answers with.

import { SHEET } from "./config.js";

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    turn: 0, spin: 0, out: false, touched: false, delivered: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function speedOf(s) {
  return Math.hypot(s.vx, s.vy);
}

export function launch(stone, angle, weight, turn) {
  stone.vx = Math.cos(angle) * weight;
  stone.vy = Math.sin(angle) * weight;
  stone.turn = turn;
  stone.touched = false;
  stone.delivered = true;
}

// Advance every moving stone by dt. `sweepId` is the stone being swept:
// sweeping warms the pebble, so friction drops and the curl straightens —
// a swept stone runs farther and holds its line, exactly the trade a skip
// calls for. Returns collision events [{a, b, force}] for sound and sparks.
export function stepStones(stones, dt, ice, sweepId = -1) {
  const events = [];
  for (const s of stones) {
    if (s.out) continue;
    const v = speedOf(s);
    if (v <= 0) continue;
    const swept = s.id === sweepId;
    const ux = s.vx / v, uy = s.vy / v;
    // Curl grows as the stone slows: the handle's rotation bites late.
    const curlAccel = s.turn * ice.curl * (swept ? 0.58 : 1) / (0.55 + v * 0.34);
    let ax = -uy * curlAccel;
    let ay = ux * curlAccel;
    const friction = ice.friction * (swept ? 0.88 : 1);
    ax -= ux * friction;
    ay -= uy * friction;
    s.vx += ax * dt;
    s.vy += ay * dt;
    if (speedOf(s) < 0.045 || (s.vx * ux + s.vy * uy) <= 0) {
      s.vx = 0; s.vy = 0;
    } else {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.spin += s.turn * dt * (2.2 / (0.6 + v));
    }
    if (Math.abs(s.y) > SHEET.halfWidth + SHEET.stoneR || s.x > SHEET.x1 + 0.4 || s.x < SHEET.x0 - 0.4) {
      s.out = true; s.vx = 0; s.vy = 0;
    }
  }
  // Equal-mass collisions: exchange the normal velocity component, keep a
  // whisper of energy loss so a dead-weight hit still rolls a little.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist;
      const push = (min - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel > 0) {
        const rest = 0.96;
        a.vx -= rel * rest * nx; a.vy -= rel * rest * ny;
        b.vx += rel * rest * nx; b.vy += rel * rest * ny;
        // A struck stone inherits a little of the striker's rotation.
        b.turn = a.turn * 0.55;
        a.touched = true; b.touched = true;
        events.push({ a, b, force: rel });
      }
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && speedOf(s) > 0);
}

// After everything rests: a delivered stone that never crossed the far hog
// line and touched nothing is removed, and anything past the back line or
// off the side is out. Stones knocked back over the hog line stay in play.
export function settleStones(stones, deliveredId) {
  for (const s of stones) {
    if (s.out) continue;
    if (s.x - SHEET.stoneR > SHEET.backX || Math.abs(s.y) > SHEET.halfWidth) s.out = true;
    if (s.id === deliveredId && !s.touched && s.x < SHEET.hogFarX) s.out = true;
  }
  return stones.filter((s) => !s.out);
}

// Headless shot: clone the sheet, throw, run to rest. Used for the dotted
// aim preview (path recorded) and for Maren's candidate search (no path).
export function simulateShot(stones, team, angle, weight, turn, ice, recordPath = false) {
  const sim = cloneStones(stones);
  const thrown = makeStone(team, SHEET.hackX, 0);
  launch(thrown, angle, weight, turn);
  sim.push(thrown);
  const path = recordPath ? [{ x: thrown.x, y: thrown.y }] : null;
  const dt = 1 / 60;
  let guard = 0;
  while (anyMoving(sim) && guard++ < 60 * 30) {
    stepStones(sim, dt, ice);
    if (recordPath && guard % 6 === 0 && !thrown.out) path.push({ x: thrown.x, y: thrown.y });
  }
  const rest = settleStones(sim, thrown.id);
  return { stones: rest, thrown: rest.find((s) => s.id === thrown.id) || null, path };
}

// Where a stone of this weight stops on empty ice, for the weight meter's
// guard / draw / takeout zones.
export function emptyIceStopX(weight, ice) {
  return SHEET.hackX + (weight * weight) / (2 * ice.friction);
}
