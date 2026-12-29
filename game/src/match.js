// Match rules: ends, hammer, turn order and scoring the house.

import { SHEET, MATCH, ICE_CARDS } from "./config.js";

export function createMatch(rng) {
  return {
    end: 1,
    hammer: 0, // Amber holds the hammer in the first end
    score: [0, 0],
    endScores: [], // [{amber, slate}] per finished end
    style: [0, 0], // called-shot points, shown beside the score
    stones: [],
    thrown: [0, 0],
    ice: ICE_CARDS[0],
    rng,
    over: false,
    winner: -1,
  };
}

// The team without the hammer throws first; the hammer throws last.
export function teamToThrow(match) {
  const total = match.thrown[0] + match.thrown[1];
  if (total >= MATCH.stonesPerEnd * 2) return -1;
  const first = 1 - match.hammer;
  return total % 2 === 0 ? first : match.hammer;
}

export function stonesLeft(match, team) {
  return MATCH.stonesPerEnd - match.thrown[team];
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y);
}

export function inHouse(s) {
  return distToButton(s) <= SHEET.houseR + SHEET.stoneR * 0.55;
}

// Closest stone's team scores one for each of its stones nearer the button
// than the other team's best. A blank end (nobody scores) keeps the hammer
// where it is; otherwise the team scored against takes the hammer.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (counting.length === 0) return { team: -1, points: 0, counting: [] };
  const team = counting[0].team;
  const bestOther = counting.find((s) => s.team !== team);
  const limit = bestOther ? distToButton(bestOther) : Infinity;
  const mine = counting.filter((s) => s.team === team && distToButton(s) < limit);
  return { team, points: mine.length, counting: mine };
}

export function finishEnd(match) {
  const result = scoreEnd(match.stones);
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    match.score[result.team] += result.points;
    match.hammer = 1 - result.team;
  }
  match.endScores.push(row);
  const lastEnd = match.end >= MATCH.ends;
  if (lastEnd && match.score[0] !== match.score[1]) {
    match.over = true;
    match.winner = match.score[0] > match.score[1] ? 0 : 1;
  }
  return result;
}

export function startNextEnd(match) {
  match.end += 1;
  match.stones = [];
  match.thrown = [0, 0];
  match.ice = ICE_CARDS[Math.min(match.end - 1, ICE_CARDS.length - 1)];
}

// Did the delivered stone do what was called? Style points only — the
// scoreboard score never depends on the call.
export function callSucceeded(callId, before, after, thrown) {
  if (!thrown && callId !== "takeout") return false;
  const beforeIds = new Set(before.map((s) => s.id));
  const removedRival = before.some(
    (s) => s.team === 1 && !after.some((t) => t.id === s.id),
  );
  if (callId === "takeout") return removedRival;
  if (!thrown) return false;
  if (callId === "draw") return inHouse(thrown);
  if (callId === "guard") {
    return thrown.x > SHEET.hogFarX && thrown.x < SHEET.houseX - SHEET.houseR && Math.abs(thrown.y) < 2.4;
  }
  if (callId === "freeze") {
    return after.some((s) => s.id !== thrown.id && beforeIds.has(s.id) &&
      Math.hypot(s.x - thrown.x, s.y - thrown.y) < SHEET.stoneR * 2.35);
  }
  return false;
}
