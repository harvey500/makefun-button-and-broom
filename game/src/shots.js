// Staged scenes for screenshots (?shot=cover|title|takeout|score).
// Each is a real match position rendered by the game's own code, frozen
// at the moment that shows the sheet, the house and the score best.

import { makeStone } from "./physics.js";
import { SHEET } from "./config.js";

function place(state, team, x, y, spin = 0) {
  const s = makeStone(team, x, y);
  s.spin = spin;
  state.match.stones.push(s);
  return s;
}

function midEnd(state) {
  const m = state.match;
  m.end = 3;
  m.score = [4, 2];
  m.endScores = [[2, 0], [1, 2]];
  m.style = [3, 2];
  m.hammer = 1; // Slate holds the hammer this end
  m.thrown = [3, 3];
  place(state, 1, SHEET.houseX - 0.7, 0.85, 0.8);   // Slate sitting shot
  place(state, 0, SHEET.houseX + 0.55, -1.15, 2.1); // Amber second
  place(state, 0, SHEET.houseX - 1.9, -0.5, 4.0);  // Amber in the rings
  place(state, 1, SHEET.houseX + 1.5, 1.35, 1.2);  // Slate at the back
  place(state, 0, SHEET.houseX - 3.6, 0.45, 0.3);  // Amber centre guard
  place(state, 1, SHEET.houseX - 4.4, -1.7, 2.8);  // Slate guard, wide
}

export function setupShot(state, name) {
  state.frozen = true;
  if (name === "title") {
    midEnd(state);
    state.phase = "title";
    state.banner = {
      title: "BUTTON & BROOM",
      lines: [
        "Four ends against Maren of the Ferry Rink.",
        "Call the shot, set the weight, mind the late curl —",
        "then sweep it home or watch it die on the hog line.",
        "Slate throws first; Amber holds the hammer and throws last.",
        "Mouse line · wheel weight · Z/X turn · 1–4 call the shot",
        "SPACE delivers — hold it to sweep the stone home.",
      ],
      footer: "ENTER — take the hack",
    };
    state.instruction = "A complete curling match: ends, hammer, guards, takeouts and sweeping.";
    state.hint = "Mouse line · wheel weight · Z/X turn · 1–4 call · SPACE deliver, hold to sweep";
    return;
  }
  if (name === "cover") {
    midEnd(state);
    state.phase = "sliding";
    const active = place(state, 0, 17.4, -0.95, 1.4);
    active.vx = 2.5; active.vy = 0.32; active.turn = 1;
    state.activeId = active.id;
    state.sweeping = true;
    state.brushTrail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.brushTrail.push({ x: 6.6 + t * 10.8, y: -1.85 + Math.sin(t * 2.4) * 0.30 + t * 0.9 });
    }
    state.toast = "SWEEP! HARD!";
    state.instruction = "Amber draw curling toward the house — sweepers on it, brush trail behind.";
    state.hint = "Hold SPACE or mouse to sweep: the stone runs farther and holds its line";
    return;
  }
  if (name === "takeout") {
    midEnd(state);
    state.phase = "sliding";
    const shooter = place(state, 0, SHEET.houseX - 2.35, 0.15, 0.5);
    shooter.vx = 3.4; shooter.vy = 0.1; shooter.turn = 1;
    state.activeId = shooter.id;
    state.sweeping = false;
    state.sparks = [{ x: SHEET.houseX - 1.55, y: 0.35, life: 1, seed: 0.7 }];
    state.toast = "TAKEOUT WEIGHT — RIGHT ON THE NOSE";
    state.instruction = "Called takeout: firm weight, thin line, Slate's shot stone is about to leave.";
    state.hint = "Takeouts and draws both win ends — the weight meter tells you which you set";
    return;
  }
  // score: end finished, counting stones ringed in gold
  midEnd(state);
  place(state, 0, SHEET.houseX - 0.25, -0.35, 1.9);
  place(state, 1, SHEET.houseX + 2.1, -0.9, 0.2);
  state.match.thrown = [6, 6];
  state.match.endScores = [[2, 0], [0, 2], [2, 0]];
  state.match.score = [4, 2];
  state.phase = "endScore";
  state.banner = {
    title: "AMBER SCORES 2",
    lines: ["Two Amber stones inside Slate's best.", "Slate takes the hammer for end 4."],
    footer: "ENTER — next end",
  };
  state.instruction = "End 3 scored: closest stone counts, gold rings mark the counting stones.";
  state.hint = "Blank ends keep the hammer where it is; scored-against takes it";
}
