// Top-down rendering: the whole sheet, house and scoreboard always on
// screen. Canvas only, no images — ice, stones, sweepers and the brush
// trail are all drawn from the match state each frame.

import { SHEET, TEAMS, MATCH, CALLS } from "./config.js";
import { scoreEnd, stonesLeft } from "./match.js";

export const VIEW = { w: 1280, h: 720, sheetX: 34, sheetY: 108, sheetW: 1212, sheetH: 512 };

export function toScreen(x, y) {
  const sx = VIEW.sheetX + ((x - SHEET.x0) / (SHEET.x1 - SHEET.x0)) * VIEW.sheetW;
  const sy = VIEW.sheetY + ((y + SHEET.halfWidth) / (SHEET.halfWidth * 2)) * VIEW.sheetH;
  return [sx, sy];
}
const scaleX = VIEW.sheetW / (SHEET.x1 - SHEET.x0);
const scaleY = VIEW.sheetH / (SHEET.halfWidth * 2);

// Fixed pebble speckle so the ice has grain without flickering.
const PEBBLES = [];
{
  let s = 987654321;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 900; i++) PEBBLES.push([rnd(), rnd(), 0.6 + rnd() * 1.7, rnd()]);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, colour, align = "left", weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function drawSurround(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, "#20303c");
  g.addColorStop(0.5, "#16242f");
  g.addColorStop(1, "#0e1a23");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = "rgba(255,255,255,0.045)";
  ctx.lineWidth = 1;
  for (let x = 0; x < VIEW.w; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW.h); ctx.stroke();
  }
}

function drawSheet(ctx, state) {
  const { sheetX: x, sheetY: y, sheetW: w, sheetH: h } = VIEW;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 18);
  const ice = ctx.createLinearGradient(x, y, x + w, y + h);
  ice.addColorStop(0, "#eaf4f8");
  ice.addColorStop(0.55, "#d9eaf2");
  ice.addColorStop(1, "#cfe4ef");
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.restore();
  ctx.save();
  rr(ctx, x, y, w, h, 18);
  ctx.clip();
  for (const [px, py, r, a] of PEBBLES) {
    ctx.fillStyle = a > 0.5 ? "rgba(255,255,255,0.5)" : "rgba(120,160,185,0.20)";
    ctx.beginPath();
    ctx.arc(x + px * w, y + py * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Centre line and the lines a skip reads the sheet by.
  const [, cy] = toScreen(0, 0);
  ctx.strokeStyle = "rgba(70,110,140,0.35)";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(x + 8, cy); ctx.lineTo(x + w - 8, cy); ctx.stroke();
  ctx.setLineDash([]);
  const line = (wx, colour, width, label) => {
    const [lx] = toScreen(wx, 0);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(lx, y + 6); ctx.lineTo(lx, y + h - 6); ctx.stroke();
    if (label) text(ctx, label, lx, y + h - 16, 12, "rgba(40,70,95,0.75)", "center", 800);
  };
  line(SHEET.hogNearX, "rgba(196,60,60,0.75)", 5, "HOG");
  line(SHEET.hogFarX, "rgba(196,60,60,0.75)", 5, "HOG");
  line(SHEET.houseX, "rgba(70,110,140,0.45)", 2, "TEE");
  line(SHEET.backX, "rgba(40,70,95,0.8)", 4, "BACK");
  // The house: four rings and the button.
  const [hx, hy] = toScreen(SHEET.houseX, 0);
  const rings = [
    [SHEET.houseR, "#3d6fb4"], [SHEET.houseR * 0.66, "#f4f8fb"],
    [SHEET.houseR * 0.40, "#c64545"], [SHEET.houseR * 0.16, "#f4f8fb"],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(hx, hy, r * scaleX, r * scaleY, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#20303c";
  ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
  text(ctx, "THE HOUSE", hx, hy + SHEET.houseR * scaleY + 20, 13, "rgba(40,70,95,0.8)", "center", 800);
  // Hacks at the delivery end.
  const [hackX] = toScreen(SHEET.hackX, 0);
  for (const dy of [-26, 26]) {
    ctx.fillStyle = "#33475a";
    rr(ctx, hackX - 16, cy + dy - 6, 32, 12, 5);
    ctx.fill();
  }
  text(ctx, "HACK", hackX, cy + 58, 12, "rgba(40,70,95,0.75)", "center", 800);
  ctx.restore();
  rr(ctx, x, y, w, h, 18);
  ctx.strokeStyle = "rgba(140,190,220,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawBrushTrail(ctx, state) {
  const trail = state.brushTrail;
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    const fade = i / trail.length;
    const [ax, ay] = toScreen(a.x, a.y);
    const [bx, by] = toScreen(b.x, b.y);
    ctx.strokeStyle = `rgba(255,255,255,${0.22 + fade * 0.62})`;
    ctx.lineWidth = 17 + fade * 19;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = `rgba(120,180,215,${fade * 0.35})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ax, ay - 7); ctx.lineTo(bx, by - 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax, ay + 7); ctx.lineTo(bx, by + 7); ctx.stroke();
  }
  ctx.restore();
}

function drawStone(ctx, s, highlight) {
  const [x, y] = toScreen(s.x, s.y);
  const r = SHEET.stoneR * 44;
  const team = TEAMS[s.team];
  ctx.fillStyle = "rgba(30,55,75,0.30)";
  ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r);
  g.addColorStop(0, "#fdfefe");
  g.addColorStop(0.55, "#cfd9de");
  g.addColorStop(1, "#8fa3ad");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(50,75,95,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = team.colour;
  ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#eef4f7";
  ctx.beginPath(); ctx.arc(x, y, r * 0.52, 0, Math.PI * 2); ctx.fill();
  // Handle, rotated by the stone's spin so the turn is visible.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.spin || 0);
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-r * 0.42, 0); ctx.lineTo(r * 0.42, 0); ctx.stroke();
  ctx.fillStyle = team.handle;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.20, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.strokeStyle = "#ffcf3f";
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawPerson(ctx, x, y, team, facing, broomPhase, label) {
  const c = TEAMS[team];
  ctx.fillStyle = "rgba(30,55,75,0.28)";
  ctx.beginPath(); ctx.ellipse(x + 2, y + 8, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.ellipse(x, y + 4, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.colour;
  ctx.beginPath(); ctx.ellipse(x, y + 1, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f0c8a0";
  ctx.beginPath(); ctx.arc(x, y - 8, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.arc(x, y - 10, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  if (broomPhase !== null) {
    const sway = Math.sin(broomPhase) * 13;
    const bx = x + facing * 30, by = y + 12 + sway;
    ctx.strokeStyle = "#7a5230";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + facing * 8, y + 4); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = "#d8b25c";
    rr(ctx, bx - 4, by - 13, 9, 26, 3);
    ctx.fill();
  }
  if (label) text(ctx, label, x, y + 30, 11, "rgba(25,45,65,0.85)", "center", 800);
}

function drawSweepers(ctx, state) {
  const active = state.match.stones.find((s) => s.id === state.activeId);
  if (!active || active.out) return;
  const [x, y] = toScreen(active.x, active.y);
  const phase = state.time * 17;
  if (state.sweeping) {
    drawPerson(ctx, x - 6, y - 52, active.team, 1, phase, null);
    drawPerson(ctx, x - 6, y + 52, active.team, 1, phase + Math.PI, null);
  } else if (state.phase === "sliding") {
    drawPerson(ctx, x - 34, y - 56, active.team, 1, null, null);
    drawPerson(ctx, x - 34, y + 56, active.team, 1, null, null);
  }
}

function drawAim(ctx, state) {
  if (!state.preview || state.preview.length < 2) return;
  ctx.save();
  ctx.fillStyle = "rgba(25,60,90,0.75)";
  const n = state.preview.length;
  state.preview.forEach((p, i) => {
    if (i % 2) return;
    const [x, y] = toScreen(p.x, p.y);
    ctx.globalAlpha = 0.85 * (1 - i / n) + 0.12;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  const rest = state.preview[n - 1];
  const [rx, ry] = toScreen(rest.x, rest.y);
  ctx.strokeStyle = "#c64545";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(rx, ry, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rx - 8, ry); ctx.lineTo(rx + 8, ry);
  ctx.moveTo(rx, ry - 8); ctx.lineTo(rx, ry + 8);
  ctx.stroke();
  ctx.restore();
  const [hx, hy] = toScreen(SHEET.hackX, 0);
  drawStone(ctx, { x: SHEET.hackX, y: 0, team: state.aimTeam, spin: state.aim.turn * 0.6 }, false);
  drawPerson(ctx, hx - 42, hy + 44, state.aimTeam, 1, null, state.aimTeam === 0 ? "YOU" : "MAREN");
}

function hammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  rr(ctx, -3, -2, 6, 20, 2); ctx.fill();
  rr(ctx, -11, -11, 22, 10, 3); ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  const m = state.match;
  rr(ctx, 34, 16, 1212, 78, 14);
  ctx.fillStyle = "rgba(10,22,32,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(150,200,230,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, "BUTTON & BROOM", 56, 42, 21, "#f4f8fb", "left", 900);
  text(ctx, `${m.ice.name} — ${m.ice.note}`, 56, 70, 13, "#9fc3d9", "left", 600);
  // End + score, big enough to read in a thumbnail.
  const endLabel = m.end > MATCH.ends ? "EXTRA END" : `END ${m.end} OF ${MATCH.ends}`;
  text(ctx, endLabel, 640, 38, 17, "#ffd166", "center", 900);
  text(ctx, `AMBER ${m.score[0]} — ${m.score[1]} SLATE`, 640, 70, 30, "#ffffff", "center", 900);
  // Hammer + stones remaining for each team.
  for (const team of [0, 1]) {
    const baseX = team === 0 ? 905 : 1085;
    text(ctx, TEAMS[team].name.toUpperCase(), baseX, 34, 14, TEAMS[team].handle, "left", 900);
    if (m.hammer === team) {
      hammerIcon(ctx, baseX + 66, 36, "#ffd166");
      text(ctx, "HAMMER", baseX + 82, 34, 12, "#ffd166", "left", 900);
    }
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const left = i < stonesLeft(m, team);
      ctx.fillStyle = left ? TEAMS[team].colour : "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.arc(baseX + 10 + i * 21, 66, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = left ? "#eef4f7" : "rgba(255,255,255,0.10)";
      ctx.beginPath();
      ctx.arc(baseX + 10 + i * 21, 66, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  text(ctx, `style ${m.style[0]}–${m.style[1]}`, 640, 90, 11, "#9fc3d9", "center", 600);
}

function drawControls(ctx, state) {
  const y = 634;
  rr(ctx, 34, y, 1212, 70, 14);
  ctx.fillStyle = "rgba(10,22,32,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(150,200,230,0.35)";
  ctx.stroke();
  text(ctx, state.instruction, 56, y + 24, 17, "#f4f8fb", "left", 700);
  text(ctx, state.hint, 56, y + 50, 13, "#9fc3d9", "left", 600);
  if (state.phase === "aim" || state.phase === "aiAim") {
    // Weight meter with the zones a skip calls.
    const mx = 800, mw = 300, my = y + 40;
    const ice = state.match.ice;
    const zone = (w0, w1, colour, label) => {
      const x0 = mx + ((w0 - MATCH.weightMin) / (MATCH.weightMax - MATCH.weightMin)) * mw;
      const x1 = mx + ((w1 - MATCH.weightMin) / (MATCH.weightMax - MATCH.weightMin)) * mw;
      ctx.fillStyle = colour;
      rr(ctx, x0, my - 9, Math.max(2, x1 - x0), 18, 4);
      ctx.fill();
      text(ctx, label, (x0 + x1) / 2, my - 22, 11, "#cfe4ef", "center", 800);
    };
    const wFor = (stopX) => Math.sqrt(2 * ice.friction * Math.max(0, stopX - SHEET.hackX));
    zone(MATCH.weightMin, wFor(SHEET.hogFarX), "#5a6b78", "SHORT");
    zone(wFor(SHEET.hogFarX), wFor(SHEET.houseX - SHEET.houseR), "#7fae7a", "GUARD");
    zone(wFor(SHEET.houseX - SHEET.houseR), wFor(SHEET.backX), "#3d6fb4", "DRAW");
    zone(wFor(SHEET.backX), MATCH.weightMax, "#c64545", "TAKEOUT");
    const nx = mx + ((state.aim.weight - MATCH.weightMin) / (MATCH.weightMax - MATCH.weightMin)) * mw;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(nx, my - 16); ctx.lineTo(nx - 7, my - 28); ctx.lineTo(nx + 7, my - 28);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(nx - 2, my - 12, 4, 24);
    text(ctx, `WEIGHT ${state.aim.weight.toFixed(2)}`, mx + mw / 2, my + 24, 13, "#ffd166", "center", 900);
    const turnLabel = state.aim.turn > 0 ? "IN-TURN ↻ curls right" : "OUT-TURN ↺ curls left";
    text(ctx, turnLabel, 1150, y + 24, 14, "#f4f8fb", "center", 800);
    text(ctx, `call: ${CALLS[state.aim.call].label}`, 1150, y + 50, 13, "#9fc3d9", "center", 700);
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const m = state.match;
  const w = 560, h = state.phase === "title" ? 430 : 330 + Math.max(0, state.match.endScores.length - 2) * 26;
  const x = state.phase === "endScore" ? 70 : (VIEW.w - w) / 2, y = (VIEW.h - h) / 2 - 10;
  ctx.fillStyle = "rgba(8,18,28,0.62)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, x, y, w, h, 20);
  ctx.fillStyle = "rgba(13,30,44,0.96)";
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, state.banner.title, x + w / 2, y + 52, state.phase === "title" ? 46 : 36, "#ffffff", "center", 900);
  state.banner.lines.forEach((line, i) => {
    text(ctx, line, x + w / 2, y + 104 + i * 30, 17, "#cfe4ef", "center", 600);
  });
  if (m.endScores.length > 0 && state.phase !== "title") {
    const ty = y + h - 118;
    text(ctx, "END", x + w / 2 - 150, ty, 13, "#9fc3d9", "center", 800);
    text(ctx, "AMBER", x + w / 2, ty, 13, TEAMS[0].handle, "center", 800);
    text(ctx, "SLATE", x + w / 2 + 150, ty, 13, TEAMS[1].handle, "center", 800);
    m.endScores.forEach((row, i) => {
      const ry = ty + 26 + i * 24;
      text(ctx, String(i + 1), x + w / 2 - 150, ry, 15, "#f4f8fb", "center", 700);
      text(ctx, String(row[0]), x + w / 2, ry, 15, "#f4f8fb", "center", 700);
      text(ctx, String(row[1]), x + w / 2 + 150, ry, 15, "#f4f8fb", "center", 700);
    });
  }
  text(ctx, state.banner.footer, x + w / 2, y + h - 30, 16, "#ffd166", "center", 900);
}

export function draw(ctx, state) {
  drawSurround(ctx);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  if (state.phase === "aim" || state.phase === "aiAim") drawAim(ctx, state);
  const counting = (state.phase === "endScore" || state.phase === "matchEnd")
    ? new Set(scoreEnd(state.match.stones).counting.map((s) => s.id))
    : new Set();
  const sorted = [...state.match.stones].sort((a, b) => a.y - b.y);
  for (const s of sorted) if (!s.out) drawStone(ctx, s, counting.has(s.id));
  drawSweepers(ctx, state);
  for (const spark of state.sparks) {
    const [x, y] = toScreen(spark.x, spark.y);
    ctx.strokeStyle = `rgba(255,207,63,${Math.max(0, spark.life)})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + spark.seed;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
      ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
      ctx.stroke();
    }
  }
  if (state.toast) {
    const tw = ctx.measureText(state.toast).width;
    rr(ctx, VIEW.w / 2 - tw / 2 - 90, 126, tw + 180, 42, 21);
    ctx.fillStyle = "rgba(13,30,44,0.88)";
    ctx.fill();
    text(ctx, state.toast, VIEW.w / 2, 148, 19, "#ffd166", "center", 900);
  }
  drawScoreboard(ctx, state);
  drawControls(ctx, state);
  if (state.help) {
    state.banner = state.banner || {
      title: "HOW TO SKIP",
      lines: [
        "Mouse sets the line · wheel or ↑↓ sets the weight",
        "Z / X choose the turn — the stone curls late, give it room",
        "1–4 call the shot: draw, guard, takeout, freeze",
        "SPACE or click delivers · hold to sweep: farther, straighter",
        "Closest stone scores; the hammer throws last each end",
        "P pause · M mute · R new match · H close help",
      ],
      footer: "H — back to the ice",
    };
    drawBanner(ctx, state);
    if (state.phase !== "title" && state.phase !== "endScore" && state.phase !== "matchEnd") state.banner = null;
  } else {
    drawBanner(ctx, state);
  }
}
