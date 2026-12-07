// Senja Cup — everything the eye sees: dusk stands and a jumping crowd,
// the marked pitch, the goals and nets, the players and the ball, and the
// scoreboard, banners and screens drawn over the top.

import {
  BALL_RADIUS, CANVAS_HEIGHT, CANVAS_WIDTH, CENTRE, CROWD_COLOURS,
  GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER_RADIUS, TEAMS,
  WINNING_GOALS,
} from './config.js';

// A small deterministic random source so the crowd looks the same every
// time the page loads (and so screenshots are reproducible).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Crowd dots seated in the stands around the pitch, built once.
const CROWD = (() => {
  const rand = mulberry32(20261207);
  const dots = [];
  const band = (x0, y0, x1, y1, count) => {
    for (let i = 0; i < count; i++) {
      dots.push({
        x: x0 + rand() * (x1 - x0),
        y: y0 + rand() * (y1 - y0),
        colour: CROWD_COLOURS[Math.floor(rand() * CROWD_COLOURS.length)],
        phase: rand() * Math.PI * 2,
        size: 3.4 + rand() * 2.6,
        flag: rand() < 0.06, // a few fans wave little flags
      });
    }
  };
  band(8, 74, CANVAS_WIDTH - 8, PITCH.y - 12, 520); // north stand
  band(8, PITCH.y + PITCH.height + 12, CANVAS_WIDTH - 8, CANVAS_HEIGHT - 8, 520); // south stand
  band(8, PITCH.y - 12, PITCH.x - 14, PITCH.y + PITCH.height + 12, 150); // west stand
  band(PITCH.x + PITCH.width + 14, PITCH.y - 12, CANVAS_WIDTH - 8, PITCH.y + PITCH.height + 12, 150); // east stand
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(left / 60);
  const s = left % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, '#1b2340');
  sky.addColorStop(0.45, '#3a2b52');
  sky.addColorStop(1, '#5c2f45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // Floodlights: soft halos in the four corners.
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (const [x, y] of [[40, 26], [CANVAS_WIDTH - 40, 26], [40, CANVAS_HEIGHT - 26], [CANVAS_WIDTH - 40, CANVAS_HEIGHT - 26]]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 130);
    glow.addColorStop(0, '#fff7d6');
    glow.addColorStop(1, 'rgba(255, 247, 214, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 130, y - 130, 260, 260);
  }
  ctx.restore();
  void time;
}

function drawCrowd(ctx, world, time) {
  const excitement = world.crowdExcitement;
  for (const dot of CROWD) {
    // The crowd bounces higher the more excited it is; on a goal the whole
    // stand jumps, and flags wave above the heads.
    const jump = Math.abs(Math.sin(time * (2.5 + excitement * 6) + dot.phase)) * excitement * 11;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
    ctx.fill();
    if (dot.flag) {
      ctx.strokeStyle = dot.colour;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(dot.x, dot.y - jump - dot.size);
      ctx.lineTo(dot.x, dot.y - jump - dot.size - 12);
      ctx.stroke();
      ctx.fillStyle = '#ffd93d';
      ctx.fillRect(dot.x, dot.y - jump - dot.size - 12, 9, 6);
    }
  }
  // Stand boards: harbour-town adverts, drawn over the crowd's feet.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boards = [
    { text: 'SENJA CUP', x: 640, y: PITCH.y - 24, colour: '#f5a623' },
    { text: 'HARBOUR LIGHTS FERRY CO.', x: 320, y: PITCH.y + PITCH.height + 34, colour: '#7ec8e3' },
    { text: 'TELUK BAKERY — FRESH AT DUSK', x: 960, y: PITCH.y + PITCH.height + 34, colour: '#e8b4b8' },
  ];
  for (const board of boards) {
    ctx.fillStyle = 'rgba(10, 12, 24, 0.55)';
    roundRect(ctx, board.x - 150, board.y - 12, 300, 24, 6);
    ctx.fill();
    ctx.fillStyle = board.colour;
    ctx.fillText(board.text, board.x, board.y + 1);
  }
}

function drawPitch(ctx) {
  // Mowing stripes, then the white markings: boundary, halfway line,
  // centre circle and spot, penalty boxes and arcs, corner arcs.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 8, PITCH.y, PITCH.width / 8, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.y);
  ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  const boxW = 150;
  const boxH = 250;
  const boxY = CENTRE.y - boxH / 2;
  ctx.strokeRect(PITCH.x, boxY, boxW, boxH);
  ctx.strokeRect(PITCH.x + PITCH.width - boxW, boxY, boxW, boxH);
  const sixW = 62;
  const sixH = 150;
  const sixY = CENTRE.y - sixH / 2;
  ctx.strokeRect(PITCH.x, sixY, sixW, sixH);
  ctx.strokeRect(PITCH.x + PITCH.width - sixW, sixY, sixW, sixH);
  // Penalty spots and arcs.
  ctx.beginPath();
  ctx.arc(PITCH.x + 108, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.arc(PITCH.x + PITCH.width - 108, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(PITCH.x + 108, CENTRE.y, 52, -Math.PI / 3.2, Math.PI / 3.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width - 108, CENTRE.y, 52, Math.PI - Math.PI / 3.2, Math.PI + Math.PI / 3.2);
  ctx.stroke();
  // Corner arcs.
  ctx.lineWidth = 2;
  for (const [cx, cy, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, Math.PI * 1.5],
    [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a1);
    ctx.stroke();
  }
}

function drawGoal(ctx, left) {
  const gx = left ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
  const top = CENTRE.y - GOAL_MOUTH / 2;
  // Net, drawn as a loose grid, then bright white posts.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(gx, top, GOAL_DEPTH, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const y = top + (i * GOAL_MOUTH) / 6;
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + GOAL_DEPTH, y); ctx.stroke();
  }
  for (let i = 0; i <= 3; i++) {
    const x = gx + (i * GOAL_DEPTH) / 3;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top + GOAL_MOUTH); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, top); ctx.lineTo(gx, top + GOAL_MOUTH);
  ctx.moveTo(gx + GOAL_DEPTH, top); ctx.lineTo(gx + GOAL_DEPTH, top + GOAL_MOUTH);
  ctx.moveTo(gx, top); ctx.lineTo(gx + GOAL_DEPTH, top);
  ctx.moveTo(gx, top + GOAL_MOUTH); ctx.lineTo(gx + GOAL_DEPTH, top + GOAL_MOUTH);
  ctx.stroke();
}

function drawPlayer(ctx, player, world, time) {
  const team = TEAMS[player.team];
  // Soft shadow under the player.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The controlled player gets a bright ring so the eye finds them at once.
  if (player.controlled) {
    const pulse = 3 + Math.sin(time * 6) * 1.2;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + pulse + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt, trim ring, number, and a little facing tick.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#10131c';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), player.x, player.y + 0.5);
  ctx.strokeStyle = 'rgba(16, 19, 28, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(player.facing) * (PLAYER_RADIUS - 2), player.y + Math.sin(player.facing) * (PLAYER_RADIUS - 2));
  ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER_RADIUS + 5), player.y + Math.sin(player.facing) * (PLAYER_RADIUS + 5));
  ctx.stroke();
  // Stamina bar, shown when the player is tired or has just sprinted.
  if (player.controlled && player.stamina < 99) {
    const w = 44;
    const x = player.x - w / 2;
    const y = player.y - PLAYER_RADIUS - 13;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, x - 1, y - 1, w + 2, 7, 3);
    ctx.fill();
    ctx.fillStyle = player.stamina < 30 ? '#ff6b6b' : '#7ee787';
    roundRect(ctx, x, y, w * (player.stamina / 100), 5, 2);
    ctx.fill();
  }
  void world;
}

function drawBall(ctx, world) {
  const ball = world.ball;
  // The motion trail: fading dots so the ball reads at speed.
  ball.trail.forEach((point, i) => {
    const alpha = (i / ball.trail.length) * 0.35;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, BALL_RADIUS * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  });
  // Shadow stays on the turf while the ball itself rises and grows.
  const lift = ball.z;
  const scale = 1 + lift / 260;
  const shadowScale = Math.max(0.45, 1 - lift / 500);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22252e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#22252e';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.6;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5.4 * scale, by + Math.sin(a) * 5.4 * scale, 1.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, world) {
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.colour;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.life * 6);
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }
}

function drawScoreboard(ctx, world) {
  const w = 470;
  const h = 56;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(8, 10, 20, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SENJA FC', x + 132, y + h / 2);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.textAlign = 'left';
  ctx.fillText('TELUK FC', x + w - 132, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, x + w / 2, y + h / 2 - 7);
  ctx.fillStyle = '#ffd93d';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${formatClock(world.clock)}  •  FIRST TO ${WINNING_GOALS}`, x + w / 2, y + h - 12);
}

function drawGoalBanner(ctx, world, time) {
  const scorer = world.goalTeam >= 0 ? TEAMS[world.goalTeam] : null;
  const pop = 1 + Math.sin(Math.min(world.phaseTime * 4, Math.PI)) * 0.12;
  ctx.save();
  ctx.translate(CENTRE.x, 250);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#ffd93d';
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.lineWidth = 6;
  const scorerText = scorer
    ? `${scorer.name} ${world.score[0]} – ${world.score[1]}${world.goalScorer ? `  •  #${world.goalScorer.num} scores` : ''}`
    : '';
  ctx.strokeText(scorerText, 0, 58);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scorerText, 0, 58);
  ctx.restore();
  void time;
}

function drawCountdown(ctx, world) {
  const n = Math.max(1, Math.ceil(world.countdown));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.strokeText(String(n), CENTRE.x, CENTRE.y - 20);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(n), CENTRE.x, CENTRE.y - 20);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd93d';
  ctx.fillText('KICK OFF SOON — GET READY', CENTRE.x, CENTRE.y + 60);
  ctx.restore();
}

function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(8, 10, 22, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bob = Math.sin(time * 1.6) * 4;
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.strokeText('SENJA CUP', CENTRE.x, 190 + bob);
  ctx.fillStyle = '#f5a623';
  ctx.fillText('SENJA CUP', CENTRE.x, 190 + bob);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Street soccer at dusk in a harbour town', CENTRE.x, 258);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd93d';
  ctx.fillText('SENJA FC  vs  TELUK FC   •   5-a-side   •   2 minutes, first to 3', CENTRE.x, 296);
  ctx.fillStyle = '#dfe6ee';
  ctx.font = '18px system-ui, sans-serif';
  const lines = [
    'Move: WASD or arrow keys      Sprint: Shift (watch stamina)',
    'Pass: Space or left-click (aim with the mouse)',
    'Shoot: J or right-click (aim with the mouse)      Switch player: Q',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CENTRE.x, 360 + i * 30));
  const blink = 0.55 + Math.sin(time * 4) * 0.45;
  ctx.globalAlpha = blink;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#7ee787';
  ctx.fillText('Press ENTER or click to kick off', CENTRE.x, 480);
  ctx.restore();
  void world;
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8, 10, 22, 0.78)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const w = 620;
  const h = 330;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = (CANVAS_HEIGHT - h) / 2;
  ctx.fillStyle = 'rgba(16, 19, 32, 0.96)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#f5a623';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd93d';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CENTRE.x, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].short}  ${world.score[0]} – ${world.score[1]}  ${TEAMS[1].short}`, CENTRE.x, y + 122);
  let result;
  if (world.winner === -1) result = 'A draw under the harbour lights — honours even.';
  else result = `${TEAMS[world.winner].name} win the Senja Cup!`;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = world.winner === -1 ? '#dfe6ee' : TEAMS[world.winner].shirt;
  ctx.fillText(result, CENTRE.x, y + 178);
  ctx.fillStyle = '#9aa5b1';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Passing, pressing and stamina rewarded the patient build-up.', CENTRE.x, y + 216);
  ctx.fillStyle = '#7ee787';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', CENTRE.x, y + 268);
  ctx.restore();
}

function drawHintBar(ctx, world) {
  ctx.fillStyle = 'rgba(8, 10, 20, 0.6)';
  ctx.fillRect(0, CANVAS_HEIGHT - 26, CANVAS_WIDTH, 26);
  ctx.fillStyle = '#c7d0dc';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move  •  Shift sprint  •  Space / click pass  •  J / right-click shoot  •  Q switch  •  R restart', 14, CANVAS_HEIGHT - 12);
  ctx.textAlign = 'right';
  const stamina = world.players.find((p) => p.controlled);
  if (stamina) {
    ctx.fillText(`Stamina ${Math.round(stamina.stamina)}%`, CANVAS_WIDTH - 14, CANVAS_HEIGHT - 12);
  }
}

// One full frame. `time` is seconds since the page loaded and drives the
// crowd bounce and banner pops; the world itself holds the match.
export function render(ctx, world, time) {
  drawSky(ctx, time);
  drawPitch(ctx);
  drawGoal(ctx, true);
  drawGoal(ctx, false);
  drawCrowd(ctx, world, time);
  // Players sort by y so nearer ones draw over further ones.
  const players = [...world.players].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, player, world, time);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world, time);
  if (world.phase === 'countdown') drawCountdown(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world, time);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  if (world.phase === 'play' || world.phase === 'goal') drawHintBar(ctx, world);
}

export { formatClock, MATCH_SECONDS };
