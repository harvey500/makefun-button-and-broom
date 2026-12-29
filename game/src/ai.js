// Maren, the Ferry Rink skip. She does not pick from a script: she throws
// a few hundred candidate stones in her head (the same physics the sheet
// uses), scores each resting position the way a skip reads an end, and
// plays the best with a human amount of error.

import { SHEET, MATCH } from "./config.js";
import { simulateShot } from "./physics.js";
import { scoreEnd, distToButton, inHouse, stonesLeft } from "./match.js";

// How good is this resting position for `team`, given the stones still to
// come? Counting stones now, a guard in front of them, and the hammer all
// matter; a stone of yours sitting shot with stones behind it matters most.
export function evaluate(stones, team, match) {
  const rival = 1 - team;
  const now = scoreEnd(stones);
  let value = 0;
  if (now.team === team) value += 2.6 * now.points;
  if (now.team === rival) value -= 2.6 * now.points;
  for (const s of stones) {
    const d = distToButton(s);
    const sign = s.team === team ? 1 : -1;
    if (inHouse(s)) value += sign * Math.max(0, 1.5 - d * 0.42);
    // A centre guard in front of the house protects whatever sits behind it.
    const guarding = s.x > SHEET.hogFarX && s.x < SHEET.houseX - SHEET.houseR + 0.4 && Math.abs(s.y) < 1.5;
    if (guarding) value += sign * 0.55;
  }
  // Last stone is worth real points; being forced to chase is not.
  if (match.hammer === team) value += 0.35;
  const myLeft = stonesLeft(match, team);
  const theirLeft = stonesLeft(match, rival);
  if (now.team === rival && myLeft === 0) value -= 1.2;
  if (now.team === team && theirLeft === 0) value += 0.8;
  return value;
}

// Candidate lines fan across the house and the guards; weights run from a
// soft guard to a firm takeout; both turns are tried. The best few are
// re-scored with the end's remaining stones in mind, then Maren's hand
// adds its error: she is good, not a machine.
export function chooseShot(match, team, rng) {
  const baseAngle = Math.atan2(0 - 0, SHEET.houseX - SHEET.hackX);
  let best = null;
  for (let ai = -8; ai <= 8; ai++) {
    const angle = baseAngle + ai * 0.011;
    for (let wi = 0; wi <= 13; wi++) {
      const weight = 4.15 + wi * 0.34;
      for (const turn of [-1, 1]) {
        const { stones } = simulateShot(match.stones, team, angle, weight, turn, match.ice);
        const value = evaluate(stones, team, match);
        if (!best || value > best.value) best = { angle, weight, turn, value };
      }
    }
  }
  const wobble = (rng() - 0.5) * 2;
  const weightErr = (rng() - 0.5) * 2;
  return {
    angle: best.angle + wobble * 0.0035,
    weight: Math.min(MATCH.weightMax, Math.max(MATCH.weightMin, best.weight + weightErr * 0.11)),
    turn: best.turn,
    planned: best.value,
  };
}

// Maren calls her sweepers when the stone is dying short of the house and
// nothing has been touched yet.
export function aiWantsSweep(stone, speed) {
  return !stone.touched && stone.x > SHEET.hogNearX && stone.x < SHEET.houseX - 2 && speed < 2.6;
}
