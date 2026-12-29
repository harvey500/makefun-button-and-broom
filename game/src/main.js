// Button & Broom — match flow and input. You skip Amber; Maren skips
// Slate and searches her shots with the same physics (see ai.js).

import { SHEET, MATCH, CALLS, TEAMS } from "./config.js";
import { makeRng, seedFromQuery } from "./random.js";
import { makeStone, launch, stepStones, anyMoving, settleStones, simulateShot, speedOf } from "./physics.js";
import { createMatch, teamToThrow, finishEnd, startNextEnd, callSucceeded } from "./match.js";
import { chooseShot, aiWantsSweep } from "./ai.js";
import { draw, VIEW, toScreen } from "./render.js";
import { RinkAudio } from "./audio.js";
import { setupShot } from "./shots.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const audio = new RinkAudio();
const rng = makeRng(seedFromQuery());

const state = {
  match: createMatch(rng),
  phase: "title",
  aim: { angle: -0.045, weight: MATCH.weightDraw, turn: 1, call: 0 },
  aimTeam: 0,
  preview: null,
  activeId: -1,
  sweeping: false,
  sweepHeld: false,
  brushTrail: [],
  sparks: [],
  toast: "",
  toastUntil: 0,
  banner: null,
  instruction: "",
  hint: "",
  help: false,
  paused: false,
  frozen: false,
  time: 0,
  aiTimer: 0,
  aiShot: null,
  shotBefore: [],
  deliveredTeam: 0,
  swishAt: 0,
};

function toast(message, seconds = 2.4) {
  state.toast = message;
  state.toastUntil = state.time + seconds;
}

function refreshPreview() {
  const sim = simulateShot(
    state.match.stones, state.aimTeam,
    state.aim.angle, state.aim.weight, state.aim.turn, state.match.ice, true,
  );
  state.preview = sim.path;
}

function beginAim() {
  const team = teamToThrow(state.match);
  state.aimTeam = team;
  state.brushTrail = [];
  state.activeId = -1;
  state.sweeping = false;
  if (team === 0) {
    state.phase = "aim";
    state.aim.angle = -0.045 * state.aim.turn;
    state.instruction = `Your stone, Amber — call it, set the line and weight.`;
    state.hint = "Mouse line · wheel/↑↓ weight · Z/X turn · 1–4 call · SPACE or click to deliver";
    refreshPreview();
  } else {
    state.phase = "aiAim";
    state.aiTimer = 1.15;
    state.aiShot = chooseShot(state.match, 1, rng);
    state.aim = { ...state.aim, angle: state.aiShot.angle, weight: state.aiShot.weight, turn: state.aiShot.turn };
    state.instruction = "Maren is reading the ice…";
    state.hint = "She searches hundreds of candidate stones before she throws";
    refreshPreview();
  }
}

function deliver(team, angle, weight, turn) {
  const stone = makeStone(team, SHEET.hackX, 0);
  launch(stone, angle, weight, turn);
  state.shotBefore = state.match.stones.map((s) => ({ ...s }));
  state.match.stones.push(stone);
  state.match.thrown[team] += 1;
  state.activeId = stone.id;
  state.deliveredTeam = team;
  state.phase = "sliding";
  state.preview = null;
  state.brushTrail = [];
  audio.ensure();
  audio.release();
  state.instruction = team === 0
    ? "Stone away — hold SPACE or mouse to sweep it home."
    : "Maren's stone is away…";
  state.hint = team === 0
    ? "Sweeping: farther and straighter. Let it curl when you want the bend."
    : "Watch where she leaves it — the end is a plan, not a throw";
}

function afterRest() {
  const m = state.match;
  const delivered = m.stones.find((s) => s.id === state.activeId);
  m.stones = settleStones(m.stones, state.activeId);
  const thrown = m.stones.find((s) => s.id === state.activeId) || null;
  audio.setRumble(0);
  if (state.deliveredTeam === 0) {
    const call = CALLS[state.aim.call];
    if (callSucceeded(call.id, state.shotBefore, m.stones, thrown)) {
      m.style[0] += 1;
      toast(`CALLED IT — ${call.label.toUpperCase()} ✓ style point`);
      audio.chime(true);
    } else if (!thrown) {
      toast("STONE REMOVED — short of the hog or through the house");
    }
  } else if (!delivered || delivered.out || !thrown) {
    toast("MAREN'S STONE IS OUT");
  }
  state.activeId = -1;
  state.sweeping = false;
  if (teamToThrow(m) === -1) {
    const result = finishEnd(m);
    if (m.over) {
      state.phase = "matchEnd";
      const won = m.winner === 0;
      state.banner = {
        title: won ? "AMBER TAKES THE MATCH" : "MAREN TAKES THE MATCH",
        lines: [
          `Final score ${m.score[0]} — ${m.score[1]} over ${m.endScores.length} ends.`,
          won ? "The Ferry Rink cup stays on your side of the river." : "Maren nods once. That is her whole celebration.",
          `Called-shot style points: ${m.style[0]} — ${m.style[1]}.`,
        ],
        footer: "R — new match",
      };
      audio.chime(won);
    } else {
      state.phase = "endScore";
      const tied = m.end >= MATCH.ends && m.score[0] === m.score[1];
      state.banner = {
        title: result.team === -1 ? "BLANK END" : `${TEAMS[result.team].name.toUpperCase()} SCORES ${result.points}`,
        lines: [
          result.team === -1
            ? "Nobody in the house. The hammer stays put."
            : `${TEAMS[1 - result.team].name} takes the hammer next end.`,
          tied ? "Level after four ends — one extra end decides it." : `Score: Amber ${m.score[0]} — ${m.score[1]} Slate.`,
        ],
        footer: tied ? "ENTER — extra end" : "ENTER — next end",
      };
      audio.chime(result.team === 0);
    }
    state.instruction = "End scored — gold rings mark the counting stones.";
    state.hint = "Closest stone scores one per stone inside the rival's best";
  } else {
    beginAim();
  }
}

function startMatch() {
  state.match = createMatch(rng);
  state.banner = null;
  state.toast = "";
  toast("END 1 — AMBER HOLDS THE HAMMER", 2.8);
  beginAim();
}

function nextEnd() {
  startNextEnd(state.match);
  state.banner = null;
  const m = state.match;
  toast(m.end > MATCH.ends ? "EXTRA END — WINNER TAKES THE MATCH"
    : `END ${m.end} — ${TEAMS[m.hammer].name.toUpperCase()} HOLDS THE HAMMER`, 2.8);
  beginAim();
}

function step(dt) {
  state.time += dt;
  if (state.frozen) return; // staged screenshot scenes hold their moment
  if (state.toast && state.time > state.toastUntil) state.toast = "";
  for (const spark of state.sparks) spark.life -= dt * 1.6;
  state.sparks = state.sparks.filter((s) => s.life > 0);
  if (state.paused) return;
  if (state.phase === "aiAim") {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      deliver(1, state.aiShot.angle, state.aiShot.weight, state.aiShot.turn);
    }
    return;
  }
  if (state.phase !== "sliding") return;
  const active = state.match.stones.find((s) => s.id === state.activeId);
  const speed = active ? speedOf(active) : 0;
  state.sweeping = active && !active.out && speed > 0.15 && (
    state.deliveredTeam === 0 ? state.sweepHeld : aiWantsSweep(active, speed)
  );
  if (state.sweeping && active) {
    const last = state.brushTrail[state.brushTrail.length - 1];
    if (!last || Math.hypot(active.x - last.x, active.y - last.y) > 0.35) {
      state.brushTrail.push({ x: active.x, y: active.y });
    }
    if (state.time - state.swishAt > 0.28) {
      state.swishAt = state.time;
      audio.swish();
    }
  }
  const sub = 4;
  for (let i = 0; i < sub; i++) {
    const events = stepStones(state.match.stones, (dt * 1.45) / sub, state.match.ice, state.sweeping ? state.activeId : -1);
    for (const e of events) {
      audio.clack(e.force);
      state.sparks.push({ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2, life: 1, seed: rng() * 3 });
      if (state.deliveredTeam === 0 && e.force > 1.6) toast("RIGHT ON THE NOSE!", 1.4);
    }
  }
  const fastest = Math.max(0, ...state.match.stones.map(speedOf));
  audio.setRumble(fastest);
  if (!anyMoving(state.match.stones)) afterRest();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}

// --- input ---------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return [
    (event.clientX - rect.left) * (VIEW.w / rect.width),
    (event.clientY - rect.top) * (VIEW.h / rect.height),
  ];
}

canvas.addEventListener("mousemove", (event) => {
  if (state.phase !== "aim") return;
  const [mx, my] = canvasPoint(event);
  const [hx, hy] = toScreen(SHEET.hackX, 0);
  const angle = Math.atan2((my - hy) / 51, (mx - hx) / 38);
  state.aim.angle = Math.max(-0.16, Math.min(0.16, angle));
  refreshPreview();
});

canvas.addEventListener("wheel", (event) => {
  if (state.phase !== "aim") return;
  event.preventDefault();
  state.aim.weight = Math.max(MATCH.weightMin, Math.min(MATCH.weightMax,
    state.aim.weight + (event.deltaY < 0 ? 0.06 : -0.06)));
  refreshPreview();
}, { passive: false });

canvas.addEventListener("mousedown", () => {
  audio.ensure();
  if (state.phase === "aim") deliver(0, state.aim.angle, state.aim.weight, state.aim.turn);
  else state.sweepHeld = true;
});
window.addEventListener("mouseup", () => { state.sweepHeld = false; });

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " ") event.preventDefault();
  if (key === "h") { state.help = !state.help; return; }
  if (key === "m") { toast(audio.toggleMute() ? "SOUND OFF" : "SOUND ON", 1.2); return; }
  if (key === "p") { state.paused = !state.paused; toast(state.paused ? "PAUSED" : "PLAY ON", 1.2); return; }
  if (key === "r") { startMatch(); return; }
  if (key === "enter") {
    if (state.phase === "title") startMatch();
    else if (state.phase === "endScore") nextEnd();
    else if (state.phase === "matchEnd") startMatch();
    return;
  }
  if (state.phase === "sliding" && key === " ") { state.sweepHeld = true; return; }
  if (state.phase !== "aim") return;
  if (key === " ") deliver(0, state.aim.angle, state.aim.weight, state.aim.turn);
  else if (key === "arrowup" || key === "w") state.aim.weight = Math.min(MATCH.weightMax, state.aim.weight + 0.06);
  else if (key === "arrowdown" || key === "s") state.aim.weight = Math.max(MATCH.weightMin, state.aim.weight - 0.06);
  else if (key === "arrowleft" || key === "a") state.aim.angle -= 0.004;
  else if (key === "arrowright" || key === "d") state.aim.angle += 0.004;
  else if (key === "z") state.aim.turn = -1;
  else if (key === "x") state.aim.turn = 1;
  else if (["1", "2", "3", "4"].includes(key)) state.aim.call = Number(key) - 1;
  else return;
  refreshPreview();
});
window.addEventListener("keyup", (event) => {
  if (event.key === " ") state.sweepHeld = false;
});

// --- boot ----------------------------------------------------------------
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  setupShot(state, shot);
} else {
  state.phase = "title";
  setupShot(state, "title");
  state.frozen = false;
}
requestAnimationFrame(frame);

// Handle for the headless smoke test: read the match, throw a stone.
window.BB = {
  state: () => ({
    phase: state.phase,
    end: state.match.end,
    score: [...state.match.score],
    hammer: state.match.hammer,
    thrown: [...state.match.thrown],
    stones: state.match.stones.filter((s) => !s.out).length,
    sweeping: state.sweeping,
    brushTrail: state.brushTrail.length,
    over: state.match.over,
  }),
  start: () => startMatch(),
  aim: (angle, weight, turn, call) => {
    Object.assign(state.aim, { angle, weight, turn, call: call ?? state.aim.call });
    refreshPreview();
  },
  deliver: () => { if (state.phase === "aim") deliver(0, state.aim.angle, state.aim.weight, state.aim.turn); },
  sweep: (held) => { state.sweepHeld = held; },
};
