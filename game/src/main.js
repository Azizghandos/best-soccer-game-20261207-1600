// Senja Cup — the game loop and match flow: title, countdown, play, goal
// celebration and full time. This is the only file that touches the input,
// the sound effects and the AI together; the world, the AI and the renderer
// each do their own job underneath it.

import { CANVAS_HEIGHT, CANVAS_WIDTH, CENTRE, GOAL_MOUTH, PITCH, TEAMS } from './config.js';
import { Input } from './input.js';
import { SoundFX } from './audio.js';
import {
  ballSpeed, createWorld, decideWinner, matchIsOver, movePlayerToward,
  nearestPlayerToBall, resetKickoff, resetMatch, tryPass, tryShoot,
  updateCelebration, updateStamina, updateWorld,
} from './world.js';
import { updateAI, updateKeeperDives } from './ai.js';
import { render } from './render.js';
import { applyShotFromUrl } from './shots.js';

const GOAL_CELEBRATION_SECONDS = 2.6;
const COUNTDOWN_SECONDS = 3;
const KICKOFF_PAUSE_SECONDS = 1.2;

const canvas = document.getElementById('game');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const sounds = new SoundFX();
const world = createWorld();
world.phase = 'title';

let lastTime = performance.now();
let shotScene = null;

// Pick the player the human drives: the outfield Senja player nearest the
// ball. Goalkeepers stay AI — a human keeper would leave the goal empty.
function chooseControlledPlayer() {
  for (const player of world.players) player.controlled = false;
  const candidates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
  let best = candidates[0];
  let bestDist = Infinity;
  for (const player of candidates) {
    const d = Math.hypot(player.x - world.ball.x, player.y - world.ball.y);
    if (d < bestDist) { bestDist = d; best = player; }
  }
  if (best) best.controlled = true;
  return best;
}

function controlledPlayer() {
  return world.players.find((p) => p.controlled) || chooseControlledPlayer();
}

// A pass goes to the teammate nearest the mouse, or — with no mouse aim —
// the most forward open teammate. The receiver's run is led slightly.
function passTargetFor(passer) {
  const mates = world.players.filter((p) => p.team === passer.team && p !== passer);
  if (input.mouse.used) {
    let best = mates[0];
    let bestDist = Infinity;
    for (const mate of mates) {
      const d = Math.hypot(mate.x - input.mouse.x, mate.y - input.mouse.y);
      if (d < bestDist) { bestDist = d; best = mate; }
    }
    return best;
  }
  let best = mates[0];
  let bestScore = -Infinity;
  for (const mate of mates) {
    const forward = (mate.x - passer.x) * TEAMS[passer.team].attack;
    const score = forward - Math.hypot(mate.x - passer.x, mate.y - passer.y) * 0.2;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// A shot is aimed at the goal mouth: at the mouse height when the player
// is aiming, otherwise at the far corner from the shooter.
function shootTargetFor(shooter) {
  const goalX = TEAMS[shooter.team].attack > 0 ? PITCH.x + PITCH.width : PITCH.x;
  let aimY;
  if (input.mouse.used) {
    aimY = Math.max(CENTRE.y - GOAL_MOUTH / 2 + 12, Math.min(CENTRE.y + GOAL_MOUTH / 2 - 12, input.mouse.y));
  } else {
    aimY = CENTRE.y + (shooter.y < CENTRE.y ? 34 : -34);
  }
  return { x: goalX, y: aimY };
}

function startMatch() {
  resetMatch(world);
  chooseControlledPlayer();
  sounds.ensure();
  sounds.whistle(1);
}

function endMatch() {
  world.winner = decideWinner(world);
  world.phase = 'fulltime';
  world.phaseTime = 0;
  sounds.whistle(3);
}

// The score, confetti and crowd roar already happened inside updateWorld's
// onGoal; this only flips the match into its celebration phase. The team
// that scored stays in world.goalTeam until the kickoff after the banner.
function handleGoal() {
  world.phase = 'goal';
  world.phaseTime = 0;
  sounds.cheer();
  sounds.whistle(1);
}

function drainEvents() {
  for (const event of world.events) {
    if (event.type === 'pass') sounds.passBlip();
    if (event.type === 'shoot') sounds.thump(1.15);
    if (event.type === 'steal') sounds.thump(0.8);
    if (event.type === 'save') sounds.thump(1.3);
    if (event.type === 'pickup' && event.player && event.player.team === 0) sounds.thump(0.6);
  }
  world.events.length = 0;
}

function updateTitle(dt) {
  void dt;
  if (input.pressedStart) startMatch();
}

function updateCountdown(dt) {
  world.phaseTime += dt;
  world.countdown = world.countdownTotal - world.phaseTime;
  if (world.phaseTime >= world.countdownTotal) {
    world.phase = 'play';
    world.phaseTime = 0;
    sounds.whistle(1);
  }
}

function updatePlay(dt) {
  world.clock -= dt;
  const player = controlledPlayer();

  // The human's movement: WASD or arrows, Shift to sprint on stamina.
  const move = input.moveVector();
  const wantSprint = input.sprinting() && (move.x !== 0 || move.y !== 0);
  updateStamina(player, wantSprint, dt);
  if (move.x !== 0 || move.y !== 0) {
    const speedScale = player.sprinting ? 1.45 : 1;
    movePlayerToward(player, player.x + move.x * 60, player.y + move.y * 60, dt, speedScale);
  } else {
    player.vx = 0;
    player.vy = 0;
  }

  // Switch to the teammate nearest the ball, and pass or shoot on demand.
  if (input.pressedSwitch) chooseControlledPlayer();
  if (input.pressedPass && world.ball.owner === player) {
    const target = passTargetFor(player);
    if (target) tryPass(world, player, target.x + target.vx * 0.25, target.y + target.vy * 0.25);
  }
  if (input.pressedShoot && world.ball.owner === player) {
    const target = shootTargetFor(player);
    tryShoot(world, player, target.x, target.y);
  }

  updateAI(world, dt);
  updateKeeperDives(world, dt);
  updateWorld(world, dt);
  drainEvents();

  // The goal event is raised inside updateWorld; the phase flips here.
  if (world.goalTeam !== -1 && world.phase === 'play') {
    handleGoal();
    return;
  }

  // The crowd stirs when a shot flies toward either goal.
  if (!world.ball.owner && ballSpeed(world) > 500) {
    const nearGoal = world.ball.x < PITCH.x + 260 || world.ball.x > PITCH.x + PITCH.width - 260;
    if (nearGoal) world.crowdExcitement = Math.max(world.crowdExcitement, 0.7);
  }

  // Control follows the ball: when Senja win it back, the nearest player
  // to the ball takes over.
  const owner = world.ball.owner;
  if (!owner || owner.team === 0) {
    const nearest = nearestPlayerToBall(world, 0);
    if (nearest && nearest.role !== 'GK' && nearest !== player) {
      for (const p of world.players) p.controlled = false;
      nearest.controlled = true;
    }
  }

  if (matchIsOver(world)) endMatch();
}

function updateGoal(dt) {
  updateCelebration(world, dt);
  world.phaseTime += dt;
  if (world.phaseTime >= GOAL_CELEBRATION_SECONDS) {
    if (matchIsOver(world)) {
      endMatch();
    } else {
      // The team that conceded kicks off again.
      const conceding = world.goalTeam === 0 ? 1 : 0;
      world.goalTeam = -1;
      resetKickoff(world, conceding);
      chooseControlledPlayer();
      world.phase = 'countdown';
      world.phaseTime = 0;
      world.countdownTotal = KICKOFF_PAUSE_SECONDS;
      world.countdown = KICKOFF_PAUSE_SECONDS;
    }
  }
}

function updateFullTime() {
  if (input.pressedRestart || input.pressedStart) startMatch();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  if (!world.frozen) {
    if (world.phase === 'title') updateTitle(dt);
    else if (world.phase === 'countdown') updateCountdown(dt);
    else if (world.phase === 'play') updatePlay(dt);
    else if (world.phase === 'goal') updateGoal(dt);
    else if (world.phase === 'fulltime') updateFullTime(dt);
  }

  render(ctx, world, time);
  input.consume();
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=cover (or play, goal, end) freezes one moment
// of the match so the screenshots are the same every time.
shotScene = applyShotFromUrl(world);
if (shotScene) chooseControlledPlayer();
document.title = shotScene ? `Senja Cup — ${shotScene}` : 'Senja Cup — street soccer at dusk';

// A read-only handle for play-testing in the browser console.
window.__senja = world;

requestAnimationFrame(frame);
