// Senja Cup — the brains for every player the human is not controlling:
// teammates who support a move, opponents who press, and goalkeepers who
// hold their line. One function per idea, so the outline reads clearly.

import {
  ballSpeed, movePlayerToward, nearestPlayerToBall, tryPass, tryShoot,
  updateStamina,
} from './world.js';
import { CENTRE, GOAL_MOUTH, PITCH, PLAYER_SPEED, TEAMS } from './config.js';

function opponentGoalX(team) {
  // The goal the team attacks: right for Senja, left for Teluk.
  return TEAMS[team].attack > 0 ? PITCH.x + PITCH.width : PITCH.x;
}

function ownGoalX(team) {
  return TEAMS[team].attack > 0 ? PITCH.x : PITCH.x + PITCH.width;
}

function distanceToGoal(player, team) {
  return Math.hypot(opponentGoalX(team) - player.x, CENTRE.y - player.y);
}

function isPressed(world, carrier) {
  for (const player of world.players) {
    if (player.team === carrier.team) continue;
    if (Math.hypot(player.x - carrier.x, player.y - carrier.y) < 42) return true;
  }
  return false;
}

// Pick the teammate best placed to receive: furthest forward, and open.
function choosePassTarget(world, passer) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const forward = (mate.x - passer.x) * TEAMS[passer.team].attack;
    let nearestOpponent = Infinity;
    for (const foe of world.players) {
      if (foe.team === passer.team) continue;
      nearestOpponent = Math.min(nearestOpponent, Math.hypot(foe.x - mate.x, foe.y - mate.y));
    }
    const score = forward * 1.4 + nearestOpponent - Math.hypot(mate.x - passer.x, mate.y - passer.y) * 0.25;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// The carrier dribbles at goal, shoots when close, and lays the ball off
// when a presser gets tight — build-up play, not a solo run every time.
function aiWithBall(world, player, dt) {
  const ball = world.ball;
  const goalX = opponentGoalX(player.team);
  const dist = distanceToGoal(player, player.team);
  player.aiCooldown = Math.max(0, player.aiCooldown - dt);

  if (dist < 290 && player.aiCooldown <= 0) {
    const aimY = CENTRE.y + (player.y < CENTRE.y ? 34 : -34);
    if (tryShoot(world, player, goalX, aimY)) {
      player.aiCooldown = 1.4;
      return;
    }
  }
  if (isPressed(world, player) && player.aiCooldown <= 0) {
    const target = choosePassTarget(world, player);
    if (target && tryPass(world, player, target.x, target.y)) {
      player.aiCooldown = 1.0;
      return;
    }
  }
  // Dribble toward goal, drifting away from the nearest presser.
  let tx = goalX;
  let ty = CENTRE.y + (player.y - CENTRE.y) * 0.4;
  let nearestFoe = null;
  let nearestDist = Infinity;
  for (const foe of world.players) {
    if (foe.team === player.team) continue;
    const d = Math.hypot(foe.x - player.x, foe.y - player.y);
    if (d < nearestDist) { nearestDist = d; nearestFoe = foe; }
  }
  if (nearestFoe && nearestDist < 70) {
    ty += player.y < nearestFoe.y ? -55 : 55;
  }
  updateStamina(player, nearestDist < 60 && player.stamina > 30, dt);
  movePlayerToward(player, tx, ty, dt, 0.92);
}

// A goalkeeper holds the mouth, shuffling along the line with the ball,
// and rushes out only when a loose ball drops close.
function aiGoalkeeper(world, player, dt) {
  const ball = world.ball;
  const goalX = ownGoalX(player.team);
  const lineX = goalX + (TEAMS[player.team].attack > 0 ? 26 : -26);
  const looseClose = !ball.owner && Math.hypot(ball.x - player.x, ball.y - player.y) < 150;
  if (looseClose) {
    updateStamina(player, true, dt);
    movePlayerToward(player, ball.x, ball.y, dt, 1.05);
    return;
  }
  const targetY = Math.max(
    CENTRE.y - GOAL_MOUTH / 2 - 18,
    Math.min(CENTRE.y + GOAL_MOUTH / 2 + 18, ball.y),
  );
  updateStamina(player, false, dt);
  movePlayerToward(player, lineX, targetY, dt, 0.9);
}

// Support a move: take a spot up the pitch, shifted toward the ball, so a
// pass always has somewhere to go.
function aiSupport(world, player, dt) {
  const ball = world.ball;
  const attack = TEAMS[player.team].attack;
  const tx = player.homeX + (ball.x - CENTRE.x) * 0.3 + attack * 60;
  const ty = player.homeY + (ball.y - CENTRE.y) * 0.25;
  updateStamina(player, false, dt);
  movePlayerToward(player, tx, ty, dt, 0.85);
}

// Press the carrier: the two nearest outfielders chase, the rest hold a
// goal-side shape between their mark and their own goal.
function aiDefend(world, player, dt) {
  const ball = world.ball;
  const carrier = ball.owner;
  const foes = world.players
    .filter((p) => p.team === player.team && p.role !== 'GK')
    .sort((a, b) =>
      Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const pressing = foes.slice(0, 2).includes(player);
  if (pressing && carrier) {
    const sprint = player.stamina > 25;
    updateStamina(player, sprint, dt);
    movePlayerToward(player, carrier.x, carrier.y, dt, sprint ? 1.0 : 0.95);
    return;
  }
  // Goal-side: stand between the nearest opponent and our own goal.
  let mark = null;
  let markDist = Infinity;
  for (const foe of world.players) {
    if (foe.team === player.team) continue;
    const d = Math.hypot(foe.x - player.x, foe.y - player.y);
    if (d < markDist) { markDist = d; mark = foe; }
  }
  const goalX = ownGoalX(player.team);
  if (mark) {
    const tx = mark.x + (goalX - mark.x) * 0.22;
    const ty = mark.y + (CENTRE.y - mark.y) * 0.22;
    updateStamina(player, false, dt);
    movePlayerToward(player, tx, ty, dt, 0.9);
  } else {
    aiSupport(world, player, dt);
  }
}

// Chase a loose ball: only the nearest player on each side sprints for it,
// the others hold their shape so the pitch never empties.
function aiChaseLoose(world, player, dt) {
  const ball = world.ball;
  const nearest = nearestPlayerToBall(world, player.team);
  if (nearest === player) {
    const sprint = player.stamina > 20;
    updateStamina(player, sprint, dt);
    movePlayerToward(player, ball.x, ball.y, dt, 1.0);
  } else {
    aiSupport(world, player, dt);
  }
}

// Decide one frame of movement for every player the human is not driving.
// The human's controlled player is skipped; their stamina is handled by
// the input code in main.js.
export function updateAI(world, dt) {
  const ball = world.ball;
  for (const player of world.players) {
    if (player.controlled) continue;
    if (player.role === 'GK') { aiGoalkeeper(world, player, dt); continue; }
    if (ball.owner && ball.owner.team === player.team) {
      if (ball.owner === player) aiWithBall(world, player, dt);
      else aiSupport(world, player, dt);
    } else if (ball.owner) {
      aiDefend(world, player, dt);
    } else {
      aiChaseLoose(world, player, dt);
    }
  }
}

// The keeper's dive: when a shot is flying at goal, the keeper throws
// themselves across the mouth. Called from the loop while the ball is free.
export function updateKeeperDives(world, dt) {
  const ball = world.ball;
  if (ball.owner || ball.z > 40) return;
  for (const keeper of world.players.filter((p) => p.role === 'GK')) {
    const goalX = ownGoalX(keeper.team);
    const headingAtGoal = TEAMS[keeper.team].attack > 0
      ? ball.vx < -260 && ball.x < PITCH.x + 320
      : ball.vx > 260 && ball.x > PITCH.x + PITCH.width - 320;
    if (!headingAtGoal) continue;
    const reach = Math.abs(ball.y - keeper.y) < 58 && Math.abs(ball.x - keeper.x) < 90;
    if (reach && ballSpeed(world) > 300) {
      // A fingertip save: kill the shot and send the ball spinning wide.
      ball.vx = -ball.vx * 0.25;
      ball.vy = (ball.y < CENTRE.y ? -1 : 1) * 260;
      ball.vz = 120;
      ball.trail.length = 0;
      world.events.push({ type: 'save', team: keeper.team, player: keeper });
      keeper.stealCooldown = 0.5;
    }
  }
}

export { PLAYER_SPEED };
