// Numbers that tune the set-piece soccer match: pitch size, match length,
// team colours, ball physics and the timing-shot power meter. One place for
// every magic number so the world and the renderer agree on the same game.
export const CANVAS = { width: 1280, height: 720 };

// The pitch rectangle on the canvas; the stands sit around it.
export const PITCH = { x: 90, y: 110, width: 1100, height: 500 };
export const GOAL = { mouth: 150, depth: 26 };

// A real-time second is one match minute; a match lasts 90 of them.
export const MATCH_MINUTES = 90;
export const STEP = 1 / 60;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Sao Vang FC',
    short: 'SVG',
    shirt: '#f5b301',
    shorts: '#1c2a4a',
    skin: '#e8b98a',
    attackRight: true,
  },
  away: {
    key: 'away',
    name: 'Song Xanh FC',
    short: 'SXF',
    shirt: '#1f6fd6',
    shorts: '#f2f2f2',
    skin: '#8a5a3b',
    attackRight: false,
  },
};

export const STADIUM = 'San Co Lua';

// Original squad names, invented for this game.
export const SQUADS = {
  home: ['Minh Quang', 'Quoc Bao', 'Thanh Son', 'Duc Anh', 'Van Huy'],
  away: ['Hai Dang', 'Tuan Kiet', 'Phuc Loc', 'Gia Han', 'Minh Tri'],
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 305,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  controlRadius: 26,
};

export const BALL = {
  radius: 7,
  friction: 0.92,
  maxSpeed: 980,
  passSpeed: 430,
  shotSpeed: 780,
  stopSpeed: 12,
};

// The timing-shot meter sweeps 0..100 and back; the green window is the
// sweet spot where a shot is both hard and on target.
export const SHOT_METER = {
  sweepPerSecond: 140,
  greenFrom: 62,
  greenTo: 88,
  perfectFrom: 72,
  perfectTo: 80,
};

// Set pieces: how long the aim phase lasts before the kick auto-fires.
export const SET_PIECE = { aimSeconds: 12 };

export const STORAGE_BEST_KEY = 'setpiece-soccer-best';
