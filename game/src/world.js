// Senja Cup — the match itself: players, the ball, the score and the clock.
// This file knows nothing about drawing or input; it only moves things and
// decides what happened (a pass, a shot, a steal, a goal).

import {
  BALL_BOUNCE, BALL_FRICTION, BALL_GRAVITY, BALL_RADIUS, CANVAS_HEIGHT,
  CANVAS_WIDTH, CENTRE, DRIBBLE_OFFSET, FORMATION, GOAL_DEPTH, GOAL_MOUTH,
  MATCH_SECONDS, PASS_SPEED, PICKUP_RADIUS, PITCH, PLAYER_RADIUS,
  PLAYER_SPEED, SHOT_LIFT, SHOT_SPEED, SPRINT_DRAIN, SPRINT_MULTIPLIER,
  STAMINA_FLOOR, STAMINA_RECOVER, STAMINA_REGEN, STEAL_COOLDOWN,
  STEAL_RADIUS, TEAMS, WINNING_GOALS, mirrorSpot,
} from './config.js';

export function createPlayer(team, spot) {
  return {
    team,
    role: spot.role,
    num: spot.num,
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    facing: TEAMS[team].attack > 0 ? 0 : Math.PI, // faces the goal it attacks
    stamina: 100,
    tired: false,
    sprinting: false,
    stealCooldown: 0,
    aiCooldown: 0,
    aiTarget: { x: spot.x, y: spot.y, sprint: false },
    controlled: false,
  };
}

export function createWorld() {
  const players = [];
  for (const spot of FORMATION) players.push(createPlayer(0, spot));
  for (const spot of FORMATION) players.push(createPlayer(1, mirrorSpot(spot)));
  return {
    players,
    ball: {
      x: CENTRE.x, y: CENTRE.y, z: 0,
      vx: 0, vy: 0, vz: 0,
      owner: null, trail: [],
    },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'title', // title | countdown | play | goal | fulltime
    phaseTime: 0, // seconds spent in the current phase
    countdown: 3,
    countdownTotal: 3, // how long the current countdown lasts
    kickoffTeam: 0,
    goalScorer: null,
    goalTeam: -1,
    crowdExcitement: 0.25, // 0 calm … 1 roaring
    particles: [], // confetti pieces, {x, y, vx, vy, colour, life, size}
    events: [], // one-frame notices for the loop: {type, ...}
    winner: -1, // -1 draw, otherwise the winning team index
    frozen: false, // screenshot staging: render, but do not advance play
  };
}

export function resetKickoff(world, kickoffTeam) {
  world.kickoffTeam = kickoffTeam;
  for (const player of world.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.stamina = 100;
    player.tired = false;
    player.stealCooldown = 0;
    player.facing = TEAMS[player.team].attack > 0 ? 0 : Math.PI;
  }
  const ball = world.ball;
  ball.x = CENTRE.x;
  ball.y = CENTRE.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.trail.length = 0;
  // The kickoff forward starts with the ball at his feet.
  const forward = world.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  ball.owner = forward;
  world.particles.length = 0;
}

export function resetMatch(world) {
  world.score = [0, 0];
  world.clock = MATCH_SECONDS;
  world.winner = -1;
  world.goalScorer = null;
  world.goalTeam = -1;
  world.crowdExcitement = 0.25;
  resetKickoff(world, 0);
  world.phase = 'countdown';
  world.phaseTime = 0;
  world.countdown = 3;
  world.countdownTotal = 3;
}

export function ballSpeed(world) {
  return Math.hypot(world.ball.vx, world.ball.vy);
}

export function nearestPlayerToBall(world, team) {
  let best = null;
  let bestDist = Infinity;
  for (const player of world.players) {
    if (team !== undefined && player.team !== team) continue;
    const d = Math.hypot(player.x - world.ball.x, player.y - world.ball.y);
    if (d < bestDist) { bestDist = d; best = player; }
  }
  return best;
}

export function playerSpeed(player) {
  return Math.hypot(player.vx, player.vy);
}

// Move one player toward a point, capped at the match running speed, and
// keep them on the pitch. Returns true when they are basically there.
export function movePlayerToward(player, tx, ty, dt, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) { player.vx = 0; player.vy = 0; return true; }
  let speed = PLAYER_SPEED * speedScale;
  if (player.sprinting) speed *= SPRINT_MULTIPLIER;
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facing = Math.atan2(dy, dx);
  player.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.width - PLAYER_RADIUS, player.x));
  player.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.height - PLAYER_RADIUS, player.y));
  return false;
}

export function updateStamina(player, sprinting, dt) {
  player.sprinting = sprinting && !player.tired;
  if (player.sprinting) {
    player.stamina -= SPRINT_DRAIN * dt;
    if (player.stamina <= STAMINA_FLOOR) { player.stamina = STAMINA_FLOOR; player.tired = true; }
  } else {
    player.stamina += STAMINA_REGEN * dt;
    if (player.stamina >= STAMINA_RECOVER) player.tired = false;
    if (player.stamina > 100) player.stamina = 100;
  }
}

// A pass: the ball leaves its owner toward a teammate's run, travelling
// along the ground so a receiver can take it first time.
export function tryPass(world, passer, targetX, targetY) {
  const ball = world.ball;
  if (ball.owner !== passer) return false;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 8) return false;
  ball.owner = null;
  ball.vx = (dx / dist) * PASS_SPEED;
  ball.vy = (dy / dist) * PASS_SPEED;
  ball.vz = 40;
  ball.trail.length = 0;
  world.events.push({ type: 'pass', team: passer.team });
  return true;
}

// A shot: the ball is driven at the goal mouth and rises off the turf,
// so its shadow separates from it while it flies.
export function tryShoot(world, shooter, targetX, targetY) {
  const ball = world.ball;
  if (ball.owner !== shooter) return false;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 8) return false;
  ball.owner = null;
  ball.vx = (dx / dist) * SHOT_SPEED;
  ball.vy = (dy / dist) * SHOT_SPEED;
  ball.vz = SHOT_LIFT;
  ball.trail.length = 0;
  world.events.push({ type: 'shoot', team: shooter.team });
  return true;
}

function spawnConfetti(world, x, y) {
  const colours = ['#f5a623', '#14b8a6', '#ffffff', '#ff6b6b', '#ffd93d', '#7ec8e3'];
  for (let i = 0; i < 90; i++) {
    world.particles.push({
      x: x + (Math.random() - 0.5) * 120,
      y: y + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 260,
      vy: -Math.random() * 260 - 40,
      colour: colours[i % colours.length],
      life: 1.6 + Math.random() * 0.8,
      size: 4 + Math.random() * 5,
    });
  }
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0 && p.y < CANVAS_HEIGHT + 20);
}

function goalMouthY() {
  return { top: CENTRE.y - GOAL_MOUTH / 2, bottom: CENTRE.y + GOAL_MOUTH / 2 };
}

// The ball's own physics: roll, bounce off the stands' boards, rise and
// fall, and cross a goal line. Returns the scoring team, or -1.
export function updateBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + Math.cos(owner.facing) * DRIBBLE_OFFSET;
    ball.y = owner.y + Math.sin(owner.facing) * DRIBBLE_OFFSET;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.trail.length = 0;
    return -1;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.max(0, 1 - BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;

  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL_GRAVITY * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.45 : 0;
    }
  }

  // The ball reads at speed: keep a short fading trail behind it.
  if (ballSpeed(world) > 220) {
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 9) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }

  const mouth = goalMouthY();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;

  // Goal lines: inside the mouth the ball flies into the net; anywhere
  // else the boards behind the goal bounce it back.
  if (ball.x < PITCH.x - BALL_RADIUS) {
    if (inMouth && ball.z < 60) return 1; // Teluk scores in the left goal
    ball.x = PITCH.x - BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * BALL_BOUNCE;
  }
  if (ball.x > PITCH.x + PITCH.width + BALL_RADIUS) {
    if (inMouth && ball.z < 60) return 0; // Senja scores in the right goal
    ball.x = PITCH.x + PITCH.width + BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * BALL_BOUNCE;
  }
  if (ball.y < PITCH.y + BALL_RADIUS) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * BALL_BOUNCE;
  }
  if (ball.y > PITCH.y + PITCH.height - BALL_RADIUS) {
    ball.y = PITCH.y + PITCH.height - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * BALL_BOUNCE;
  }
  return -1;
}

// Pressing: an opponent close to the ball carrier wins it, with a short
// cooldown so one tackle does not instantly chain into another.
export function updateSteals(world, dt) {
  const ball = world.ball;
  if (!ball.owner) return;
  for (const player of world.players) {
    player.stealCooldown = Math.max(0, player.stealCooldown - dt);
    if (player.team === ball.owner.team || player.stealCooldown > 0) continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < STEAL_RADIUS) {
      const previous = ball.owner;
      ball.owner = player;
      player.stealCooldown = STEAL_COOLDOWN;
      previous.stealCooldown = STEAL_COOLDOWN;
      world.events.push({ type: 'steal', team: player.team, player });
      return;
    }
  }
}

// A loose ball is picked up by the nearest player who can reach it while
// it is slow and on the ground.
export function updatePickups(world) {
  const ball = world.ball;
  if (ball.owner || ballSpeed(world) > 320 || ball.z > 30) return;
  const taker = nearestPlayerToBall(world);
  if (!taker) return;
  const d = Math.hypot(taker.x - ball.x, taker.y - ball.y);
  if (d < PICKUP_RADIUS) {
    ball.owner = taker;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.trail.length = 0;
    world.events.push({ type: 'pickup', team: taker.team, player: taker });
  }
}

export function onGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  world.goalTeam = scoringTeam;
  const scorer = world.ball.owner;
  world.goalScorer = scorer && scorer.team === scoringTeam ? scorer : nearestPlayerToBall(world, scoringTeam);
  world.crowdExcitement = 1;
  spawnConfetti(world, scoringTeam === 0 ? PITCH.x + PITCH.width : PITCH.x, CENTRE.y);
  world.events.push({ type: 'goal', team: scoringTeam });
  world.ball.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
}

export function matchIsOver(world) {
  return world.clock <= 0 || world.score[0] >= WINNING_GOALS || world.score[1] >= WINNING_GOALS;
}

export function decideWinner(world) {
  if (world.score[0] > world.score[1]) return 0;
  if (world.score[1] > world.score[0]) return 1;
  return -1;
}

// One physics step of a live match. The loop calls this only in 'play'.
export function updateWorld(world, dt) {
  updateParticles(world, dt);
  world.crowdExcitement = Math.max(0.25, world.crowdExcitement - dt * 0.22);
  const scorer = updateBall(world, dt);
  if (scorer !== -1) {
    onGoal(world, scorer);
    return;
  }
  updateSteals(world, dt);
  updatePickups(world);
  for (const player of world.players) {
    player.aiCooldown = Math.max(0, player.aiCooldown - dt);
  }
}

// Confetti and crowd calm-down also run during the goal celebration, when
// the ball itself is frozen.
export function updateCelebration(world, dt) {
  updateParticles(world, dt);
  world.crowdExcitement = Math.max(0.6, world.crowdExcitement - dt * 0.1);
}

export { GOAL_DEPTH, PITCH };
