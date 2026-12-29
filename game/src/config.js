// Button & Broom — sheet geometry, teams and match shape.
// World units are metres on a stylised sheet: x runs hack -> house,
// y runs across the sheet, the button sits at (HOUSE_X, 0).

export const SHEET = {
  x0: 0.4, x1: 31.6, halfWidth: 5.0,
  hackX: 2.8, hogNearX: 7.6, hogFarX: 22.2,
  houseX: 26.8, houseR: 2.65, backX: 29.45,
  stoneR: 0.42,
};

export const TEAMS = [
  { id: 0, name: "Amber", skip: "You, skip", colour: "#f2a81d", dark: "#9a6206", handle: "#ffd166" },
  { id: 1, name: "Slate", skip: "Maren of the Ferry Rink", colour: "#4d7fb8", dark: "#274a73", handle: "#bcd7f5" },
];

export const MATCH = {
  ends: 4,
  stonesPerEnd: 6, // per team, alternating; hammer throws last
  weightMin: 3.7, weightMax: 8.8, weightDraw: 5.25,
};

// The ice changes a little every end; the card on screen names it so a
// weight that drew the button last end is not blindly trusted this end.
export const ICE_CARDS = [
  { name: "Morning pebble", friction: 0.56, curl: 0.110, note: "honest ice, a true draw weight" },
  { name: "Fast sheet", friction: 0.50, curl: 0.095, note: "the stone runs long — ease off" },
  { name: "Keen curl", friction: 0.57, curl: 0.140, note: "late curl bites; give it room" },
  { name: "Evening frost", friction: 0.60, curl: 0.115, note: "heavy ice, sweepers earn their keep" },
  { name: "Extra end ice", friction: 0.55, curl: 0.120, note: "one end for the match" },
];

export const CALLS = [
  { id: "draw", label: "Draw", hint: "finish in the house" },
  { id: "guard", label: "Guard", hint: "stop in front of the house" },
  { id: "takeout", label: "Takeout", hint: "remove a Slate stone" },
  { id: "freeze", label: "Freeze", hint: "rest touching a stone" },
];
