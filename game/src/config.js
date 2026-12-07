// Senja Cup — every tuning number and team identity in one place.
// A street-soccer match at dusk in a harbour town: Senja FC (amber) against
// Teluk FC (teal), five a side, two minutes or first to three goals.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch sits inside the crowd stands, with room at the top for the
// scoreboard strip the renderer draws over the stands.
export const PITCH = { x: 120, y: 118, width: 1040, height: 484 };
export const GOAL_MOUTH = 132;
export const GOAL_DEPTH = 30;
export const CENTRE = { x: 640, y: 360 };

export const MATCH_SECONDS = 120; // a two-minute match
export const WINNING_GOALS = 3; // first to three ends the match early

export const TEAMS = [
  {
    name: 'SENJA FC',
    short: 'SEN',
    shirt: '#f5a623', // amber
    trim: '#8a5200',
    shorts: '#232838',
    attack: 1, // attacks the right-hand goal
  },
  {
    name: 'TELUK FC',
    short: 'TEL',
    shirt: '#14b8a6', // teal
    trim: '#065f56',
    shorts: '#1d2b33',
    attack: -1, // attacks the left-hand goal
  },
];

export const PLAYER_RADIUS = 15;
export const PLAYER_SPEED = 238; // px per second, a comfortable jog
export const SPRINT_MULTIPLIER = 1.45;
export const SPRINT_DRAIN = 26; // stamina points per second while sprinting
export const STAMINA_REGEN = 16; // points per second while resting
export const STAMINA_FLOOR = 5; // below this a player cannot sprint
export const STAMINA_RECOVER = 28; // must recover to this before sprinting again

export const BALL_RADIUS = 9;
export const BALL_FRICTION = 1.7; // rolling drag, per second
export const BALL_BOUNCE = 0.55; // wall restitution
export const BALL_GRAVITY = 1500; // px/s^2 pulling a risen ball back down
export const PASS_SPEED = 560;
export const SHOT_SPEED = 830;
export const SHOT_LIFT = 310; // how high a shot rises off the turf
export const DRIBBLE_OFFSET = 19; // ball sits this far ahead of its owner
export const PICKUP_RADIUS = 26; // how close a player must be to take a loose ball
export const STEAL_RADIUS = 21; // how close a presser must be to win the ball
export const STEAL_COOLDOWN = 0.9; // seconds before the same player can steal again

// Roles in a 5-a-side shape: goalkeeper, defender, two midfielders, forward.
// Spots are given for the team attacking right; the other team mirrors them.
export const FORMATION = [
  { role: 'GK', num: 1, x: 158, y: 360 },
  { role: 'DF', num: 2, x: 305, y: 360 },
  { role: 'MF', num: 7, x: 480, y: 245 },
  { role: 'MF', num: 8, x: 480, y: 475 },
  { role: 'FW', num: 9, x: 620, y: 360 },
];

export function mirrorSpot(spot) {
  return { role: spot.role, num: spot.num, x: CANVAS_WIDTH - spot.x, y: CANVAS_HEIGHT - spot.y };
}

// Crowd colours for the stands: harbour-town clothes, mostly warm tones.
export const CROWD_COLOURS = [
  '#e8b4b8', '#f2d5a0', '#a8c5a0', '#8fb8d8', '#d8a0c0',
  '#f5f0e1', '#c9a86a', '#7fb3a3', '#e07856', '#9aa5b1',
];
