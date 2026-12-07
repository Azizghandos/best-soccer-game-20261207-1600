// Senja Cup — deterministic screenshot scenes. `?shot=` in the page URL
// stages one moment of the match so the screenshots are reproducible:
// cover, play, goal and end. Nothing here changes how the game plays; it
// only places the players, the ball, the score and the clock.

import { CENTRE, MATCH_SECONDS, PITCH } from './config.js';
import { resetKickoff } from './world.js';

function placePlayer(world, team, role, num, x, y, facing) {
  const player = world.players.find((p) => p.team === team && p.role === role && p.num === num);
  if (!player) return null;
  player.x = x;
  player.y = y;
  if (facing !== undefined) player.facing = facing;
  return player;
}

function setScore(world, home, away, clockSeconds) {
  world.score = [home, away];
  world.clock = clockSeconds;
}

function freeze(world, phase) {
  // Staging stops the clock and the physics; the render loop keeps drawing
  // the crowd and the confetti, so the scene stays alive in the shot.
  world.phase = phase;
  world.frozen = true;
  world.phaseTime = 0;
}

const SCENES = {
  // Mid-match action: Senja's forward is about to shoot from the edge of
  // the box, the keeper set, Teluk's defence closing in. 1–1, 01:12 left.
  cover(world) {
    resetKickoff(world, 0);
    setScore(world, 1, 1, 72);
    const shooter = placePlayer(world, 0, 'FW', 9, 930, 330, 0);
    placePlayer(world, 0, 'MF', 7, 800, 250, 0);
    placePlayer(world, 0, 'MF', 8, 780, 470, 0);
    placePlayer(world, 0, 'DF', 2, 620, 360, 0);
    placePlayer(world, 0, 'GK', 1, 150, 360, 0);
    placePlayer(world, 1, 'GK', 1, 1115, 340, Math.PI);
    placePlayer(world, 1, 'DF', 2, 1000, 300, Math.PI);
    placePlayer(world, 1, 'MF', 7, 900, 430, Math.PI);
    placePlayer(world, 1, 'MF', 8, 700, 260, Math.PI);
    placePlayer(world, 1, 'FW', 9, 560, 420, Math.PI);
    world.ball.owner = shooter;
    world.ball.x = 930 + 19;
    world.ball.y = 330;
    world.crowdExcitement = 0.55;
    freeze(world, 'play');
  },

  // A passing build-up in midfield: Senja knocking the ball around while
  // Teluk presses, early in the match. 0–0, 01:38 left.
  play(world) {
    resetKickoff(world, 0);
    setScore(world, 0, 0, 98);
    const carrier = placePlayer(world, 0, 'MF', 7, 560, 300, 0.3);
    placePlayer(world, 0, 'FW', 9, 760, 350, 0);
    placePlayer(world, 0, 'MF', 8, 520, 470, 0);
    placePlayer(world, 0, 'DF', 2, 380, 250, 0);
    placePlayer(world, 0, 'GK', 1, 150, 360, 0);
    placePlayer(world, 1, 'MF', 7, 620, 330, Math.PI);
    placePlayer(world, 1, 'FW', 9, 700, 420, Math.PI);
    placePlayer(world, 1, 'DF', 2, 880, 300, Math.PI);
    placePlayer(world, 1, 'MF', 8, 640, 480, Math.PI);
    placePlayer(world, 1, 'GK', 1, 1130, 360, Math.PI);
    world.ball.owner = carrier;
    world.ball.x = 560 + 17;
    world.ball.y = 300 + 6;
    world.crowdExcitement = 0.35;
    freeze(world, 'play');
  },

  // The moment after a goal: the banner is up, confetti is falling and the
  // crowd is on its feet. Senja lead 2–1 with 00:47 to play.
  goal(world) {
    resetKickoff(world, 1);
    setScore(world, 2, 1, 47);
    world.goalTeam = 0;
    const scorer = placePlayer(world, 0, 'FW', 9, 1060, 330, 0);
    world.goalScorer = scorer;
    placePlayer(world, 0, 'MF', 7, 900, 260, 0);
    placePlayer(world, 0, 'MF', 8, 880, 460, 0);
    placePlayer(world, 0, 'DF', 2, 700, 360, 0);
    placePlayer(world, 0, 'GK', 1, 150, 360, 0);
    placePlayer(world, 1, 'GK', 1, 1120, 400, Math.PI);
    placePlayer(world, 1, 'DF', 2, 1010, 320, Math.PI);
    placePlayer(world, 1, 'MF', 7, 820, 440, Math.PI);
    placePlayer(world, 1, 'MF', 8, 760, 260, Math.PI);
    placePlayer(world, 1, 'FW', 9, 600, 380, Math.PI);
    // The ball sits in the net, and fresh confetti hangs in the air.
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.width + 14;
    world.ball.y = CENTRE.y - 8;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.ball.trail.length = 0;
    const colours = ['#f5a623', '#14b8a6', '#ffffff', '#ff6b6b', '#ffd93d', '#7ec8e3'];
    world.particles.length = 0;
    for (let i = 0; i < 70; i++) {
      world.particles.push({
        x: 480 + ((i * 97) % 560),
        y: 120 + ((i * 53) % 260),
        vx: 0,
        vy: 12,
        colour: colours[i % colours.length],
        life: 10, // staged confetti does not fade during the shot
        size: 5 + (i % 4),
      });
    }
    world.crowdExcitement = 1;
    world.phaseTime = 0.6;
    freeze(world, 'goal');
  },

  // Full time: the final whistle has gone, Senja take it 3–2.
  end(world) {
    resetKickoff(world, 0);
    setScore(world, 3, 2, 0);
    world.winner = 0;
    placePlayer(world, 0, 'FW', 9, 700, 330, 0);
    placePlayer(world, 0, 'MF', 7, 560, 260, 0);
    placePlayer(world, 0, 'MF', 8, 540, 460, 0);
    placePlayer(world, 0, 'DF', 2, 360, 360, 0);
    placePlayer(world, 0, 'GK', 1, 150, 360, 0);
    placePlayer(world, 1, 'GK', 1, 1130, 360, Math.PI);
    placePlayer(world, 1, 'DF', 2, 900, 300, Math.PI);
    placePlayer(world, 1, 'MF', 7, 700, 440, Math.PI);
    placePlayer(world, 1, 'MF', 8, 660, 260, Math.PI);
    placePlayer(world, 1, 'FW', 9, 500, 380, Math.PI);
    world.ball.owner = null;
    world.ball.x = CENTRE.x;
    world.ball.y = CENTRE.y;
    world.crowdExcitement = 0.5;
    freeze(world, 'fulltime');
  },
};

export const SHOT_NAMES = Object.keys(SCENES);

// Read ?shot= from the URL and stage that scene. Returns the scene name,
// or null when the page is opened for normal play.
export function applyShotFromUrl(world) {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (!name || !SCENES[name]) return null;
  SCENES[name](world);
  return name;
}

export { MATCH_SECONDS };
