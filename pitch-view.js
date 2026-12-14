import {
  W, H, ACTIVE_ID, tickMatch, requestPass, drivePlayer, kickAction, getKickTarget, pressPlayer, containPlayer, tacklePlayer,
  skipMatchInterval, choosePracticeStep, resetPracticeStep,
} from './match.js';
import { drawPlayerSprite, drawBallSprite, drawGoalArt, drawStadiumPerimeter, drawSupporterEnd } from './match-art.js';
import { MatchAudio } from './match-audio.js';

const FIELD_TILT = 0.81;
const STADIUM_MARGIN = 18;
const COLORS = {
  lime: '#d9ff76',
  stripe: '#2d785b',
  stripeDark: '#296d53',
  white: '#e5f7ea',
};
const MATCH_EVENTS = {
  goal: 'ГОЛ', save: 'ПОЙМАН', parry: 'ОТРАЖЁН', tackle: 'ОТБОР', miss: 'МИМО',
  offside: 'ВНЕ ИГРЫ', post: 'КАРКАС', out: 'АУТ', corner: 'УГЛОВОЙ', 'bad-touch': 'МЯЧ ОТСКОЧИЛ',
  throw: 'ВБРАСЫВАНИЕ', 'goal-kick': 'УДАР ОТ ВОРОТ', foul: 'НАРУШЕНИЕ', penalty: 'ПЕНАЛЬТИ',
  yellow: 'ЖЁЛТАЯ КАРТОЧКА', red: 'УДАЛЕНИЕ',
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const pos = (p) => Math.min(90, Math.floor(p || 0));
const safeColor = (value, fallback) => /^#[0-9a-f]{3,8}$/i.test(value ?? '') ? value : fallback;
const mainColor = (club, fallback) =>
  safeColor(club?.shirt ?? club?.color ?? club?.primary ?? club?.colors?.[0], fallback);
const clubInitials = (club) => club?.short || club?.shortName || club?.abbr ||
  (club?.name || 'ФК').split(/\s/).map((part) => part[0]).slice(0, 3).join('').toUpperCase();
const element = (root, selector) => root.querySelector(selector);
const setText = (node, text) => { if (node.textContent !== String(text)) node.textContent = text; };

function turfTexture() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const ctx = tile.getContext('2d');
  if (!ctx) return tile;
  let seed = 43;
  for (let index = 0; index < 4750; index++) {
    seed = (seed * 16807) % 2147483647;
    const px = seed % 192;
    seed = (seed * 16807) % 2147483647;
    const py = seed % 192;
    ctx.fillStyle = index % 2 ? 'rgba(224,251,204,.075)' : 'rgba(7,25,19,.13)';
    ctx.fillRect(px, py, index % 4 ? 1 : 2, 1);
  }
  return tile;
}

function fieldToScreen(camera, x, y) {
  return [
    (x - camera.x) * camera.scale + camera.width / 2,
    (y - camera.y) * camera.scale * FIELD_TILT + camera.height / 2,
  ];
}

function approachCamera(camera, match, user, dt, frozen, target = null, controls = {}) {
  if (!camera.width || !camera.height || frozen) return;
  const restScale = Math.min((camera.width - 22) / (W + 12), (camera.height - 18) / ((H + 10) * FIELD_TILT));
  let scale = restScale;
  let x = W / 2;
  let y = H / 2;
  if (match.phase === 'live' && user && match.ball) {
    const ball = match.ball;
    const options = match.players.filter((p) => p.side === user.side && p !== user && p.role !== 'gk');
    const distance = (p) => Math.hypot(p.x - user.x, p.y - user.y);
    const outlet = options.reduce((best, p) => {
      const score = distance(p) - (p.x - user.x) * match.attackDir * .32;
      return score < best[0] ? [score, p] : best;
    }, [Infinity, user])[1];
    const marker = match.players.reduce((best, p) => {
      if (p.side === user.side || p.role === 'gk') return best;
      const d = distance(p);
      return d < best[0] ? [d, p] : best;
    }, [Infinity, null]);
    const points = [user, ball];
    if (distance(outlet) < 29) points.push(outlet);
    if (target?.id && distance(target) < 33) points.push(target);
    if (marker[0] < 15) points.push(marker[1]);
    const goalDirection = match.episode?.defending ? -match.attackDir : match.attackDir;
    const goalX = goalDirection > 0 ? W : 0;
    const nearGoal = Math.abs(ball.x - goalX) < 25 && Math.abs(ball.y - H / 2) < 29;
    if (nearGoal) {
      const behindGoal = goalX + 4 * goalDirection;
      points.push({x:behindGoal, y:H / 2 - 5.2}, {x:behindGoal, y:H / 2 + 4.2});
    }
    const left = Math.min(...points.map(p => p.x));
    const right = Math.max(...points.map(p => p.x));
    const top = Math.min(...points.map(p => p.y));
    const bottom = Math.max(...points.map(p => p.y));
    const compact = camera.width < 600;
    const lowerHud = camera.height > 450 ? 100 : 65;
    const bottomSpace = Math.min(camera.height * .32, lowerHud + (controls.buttonsY || 0) + 35);
    const topSpace = Math.min(87, camera.height * .19);
    const fitWidth = Math.max(compact ? 34 : 43, (right - left) / .77);
    const fitHeight = Math.max(34, (bottom - top) / (1 - (bottomSpace + topSpace) / camera.height));
    scale = Math.max(restScale, Math.min(camera.width / fitWidth, camera.height / (fitHeight * FIELD_TILT)));
    const yScale = scale * FIELD_TILT;
    const halfWidth = camera.width / scale / 2;
    const halfHeight = camera.height / yScale / 2;
    x = clamp((left + right) / 2 + (nearGoal ? goalDirection * 3 : match.attackDir * 4),
      right - halfWidth * .78, left + halfWidth * .78);
    y = (top + bottom) / 2 + (bottomSpace - topSpace) / (2 * yScale);
    x = clamp(x, Math.min(W / 2, halfWidth - 12), Math.max(W / 2, W + 12 - halfWidth));
    const userScreenX = (user.x - x) * scale + camera.width / 2;
    const userScreenY = (user.y - y) * yScale + camera.height / 2;
    const nearControls = userScreenX < Math.min(196, camera.width * .32) ||
      userScreenX > camera.width - Math.min(205 + (controls.buttonsX || 0), camera.width * .35);
    if (nearControls) y += Math.max(0, userScreenY - (camera.height - bottomSpace - 26)) / yScale;
    y = clamp(y, Math.min(H / 2, halfHeight - 9), Math.max(H / 2, H + 17 - halfHeight));
  }
  const rate = camera.scale ? 1 - Math.exp(-dt * (match.phase === 'live' ? 5.2 : 3.8)) : 1;
  camera.x += (x - camera.x) * rate;
  camera.y += (y - camera.y) * rate;
  camera.scale += (scale - camera.scale) * rate;
}

function drawField(ctx, texture) {
  ctx.fillStyle = '#173d30';
  ctx.fillRect(-9, -9, W + 18, H + 18);
  ctx.strokeStyle = '#e6f4d0';
  ctx.globalAlpha = .12;
  ctx.lineWidth = .30;
  ctx.strokeRect(-3.55, -3.55, W + 7.1, H + 7.1);
  ctx.globalAlpha = 1;

  for (let index = 0; index < 12; index++) {
    ctx.fillStyle = index % 2 ? COLORS.stripe : COLORS.stripeDark;
    ctx.fillRect(index * W / 12, 0, W / 12 + .01, H);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.scale(.095, .095);
  ctx.fillStyle = texture || 'transparent';
  ctx.fillRect(0, 0, W / .095, H / .095);
  ctx.restore();

  const lights = ctx.createLinearGradient(0, 0, 0, H);
  lights.addColorStop(0, '#a3dedb22');
  lights.addColorStop(.24, '#c6f4ce14');
  lights.addColorStop(.66, '#12324400');
  lights.addColorStop(1, '#132c461f');
  ctx.fillStyle = lights;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = COLORS.white;
  ctx.globalAlpha = .68;
  ctx.lineWidth = .22;
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.moveTo(W / 2, 0);
  ctx.lineTo(W / 2, H);
  ctx.moveTo(W / 2 + 9.15, H / 2);
  ctx.arc(W / 2, H / 2, 9.15, 0, Math.PI * 2);
  ctx.rect(0, (H - 40.3) / 2, 16.5, 40.3);
  ctx.rect(0, (H - 18.3) / 2, 5.5, 18.3);
  ctx.rect(W - 16.5, (H - 40.3) / 2, 16.5, 40.3);
  ctx.rect(W - 5.5, (H - 18.3) / 2, 5.5, 18.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11, H / 2, 9.15, -.925, .925);
  ctx.moveTo(W - 11 - 9.15 * Math.cos(.925), H / 2 + 9.15 * Math.sin(.925));
  ctx.arc(W - 11, H / 2, 9.15, Math.PI - .925, Math.PI + .925);
  ctx.stroke();

  for (const [x, y, start] of [[0, 0, 0], [W, 0, .5], [W, H, 1], [0, H, 1.5]]) {
    ctx.beginPath();
    ctx.arc(x, y, 1.1, Math.PI * start, Math.PI * (start + .5));
    ctx.stroke();
    ctx.fillStyle = '#f6d873';
    ctx.fillRect(x - .11, y - .11, .33, .33);
  }
  ctx.fillStyle = COLORS.white;
  for (const x of [11, W / 2, W - 11]) {
    ctx.beginPath();
    ctx.arc(x, H / 2, .28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function stadiumSurface(teams) {
  const field = document.createElement('canvas');
  const precision = 15;
  const margin = STADIUM_MARGIN;
  field.width = (W + margin * 2) * precision;
  field.height = (H + margin * 2) * precision;
  const ctx = field.getContext('2d', {alpha:false});
  if (!ctx) return field;
  ctx.fillStyle = '#101b26';
  ctx.fillRect(0, 0, field.width, field.height);
  ctx.setTransform(precision, 0, 0, precision, margin * precision, margin * precision);
  drawField(ctx, ctx.createPattern(turfTexture(), 'repeat'));
  drawStadiumPerimeter(ctx, {width:W, height:H, homeKit:teams.homeShirt, awayKit:teams.awayShirt, venue:teams.venue});
  return field;
}

function drawAthlete(ctx, camera, p, user, elapsed, shirt, controlled, windingUp, carriesBall) {
  const [x, y] = fieldToScreen(camera, p.x, p.y);
  const r = playerRadius(camera, controlled);
  if (x < -r * 3 || y < -r * 3 || x > camera.width + r * 3 || y > camera.height + r * 3) return;
  if (controlled) {
    ctx.strokeStyle = COLORS.lime;
    ctx.fillStyle = '#d9ff7619';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + r * .26, r * 1.13, r * .69, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  }
  const athleteSkin = ['#dcb48a', '#b57c58', '#8e5939', '#ecbf91'][(p.number || 0) % 4];
  const appearance = String(user?.appearance || '');
  const skin = controlled && /dark|tan|03|3|4|5/.test(appearance) ? '#a96944' : athleteSkin;
  const heading = Number.isFinite(p.heading) ? p.heading : p.side === 'home' ? 0 : Math.PI;
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  drawPlayerSprite(ctx, {
    x, y, r, heading, speed, elapsed, number: p.number,
    kit: shirt, skin, goalkeeper: p.role === 'gk', side: p.side, paleKit: p.side === 'away' && p.role !== 'gk',
    pose:windingUp && speed < 3.2 && !p.pose ? {kind:'plant',time:1,duration:1} : p.pose,
    controlled,carriesBall,
    sprinting:p.sprinting,bootStyle:controlled ? user?.bootStyle : null,
    foot:controlled ? user?.foot : 'right',
  });
}

function playerRadius(camera, controlled) {
  return clamp(camera.scale * (controlled ? 1.21 : 1.06), 5.5, controlled ? 24 : 22);
}

function drawControlMarker(ctx, camera, active) {
  const [x, y] = fieldToScreen(camera, active.x, active.y);
  const markerY = y - playerRadius(camera, true) * 1.69 - 6;
  ctx.fillStyle = COLORS.lime;
  ctx.strokeStyle = '#0a2b20';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, markerY + 7);
  ctx.lineTo(x - 6, markerY - 1);
  ctx.lineTo(x + 6, markerY - 1);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

function drawBall(ctx, camera, ball, elapsed) {
  const [x, y] = fieldToScreen(camera, ball.x, ball.y);
  const trail = ball.trail || [];
  const radius = clamp(camera.scale * .46, 5, 9.2);
  if (!ball.ownerId && trail.length > 1) {
    for (let index = 1; index < trail.length; index++) {
      const [x1, y1] = fieldToScreen(camera, trail[index - 1].x, trail[index - 1].y);
      const [x2, y2] = fieldToScreen(camera, trail[index].x, trail[index].y);
      const z1 = (trail[index - 1].z || 0) * camera.scale * .64;
      const z2 = (trail[index].z || 0) * camera.scale * .64;
      const alpha = 1 - index / (trail.length + 1);
      ctx.lineWidth = radius * .55 * alpha;
      ctx.strokeStyle = ball.kind === 'shot' ? 'rgba(252,237,157,' + alpha * .72 + ')' : 'rgba(255,255,214,' + alpha * .40 + ')';
      ctx.beginPath();
      ctx.moveTo(x1, y1 - z1);
      ctx.lineTo(x2, y2 - z2);
      ctx.stroke();
    }
  }
  if ((ball.kind === 'receive' || ball.kind === 'save' || ball.kind === 'block') && ball.age < .27) {
    const fade = 1 - ball.age / .27;
    ctx.strokeStyle = ball.kind === 'receive'
      ? 'rgba(230,255,191,' + (fade * .76) + ')'
      : 'rgba(255,218,139,' + (fade * .84) + ')';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, radius + 1 + (1 - fade) * 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawBallSprite(ctx, {
    x, y, r: radius, z: (ball.z || 0) * camera.scale * .64,
    spin: ball.ownerId ? 0 : elapsed / 90, elapsed, kind: ball.kind,
  });
  if (ball.landing && (ball.z > .18 || ball.vz > 0) && !ball.ownerId) {
    const [lx, ly] = fieldToScreen(camera, ball.landing.x, ball.landing.y);
    ctx.strokeStyle = '#ffe197a9';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 7, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAim(ctx, camera, user, aim) {
  if (!user || !aim) return;
  const [x, y] = fieldToScreen(camera, user.x, user.y);
  const target = aim.target;
  const direction = target ? [target.x-user.x,target.y-user.y] :
    aim.direction || [Math.cos(user.heading),Math.sin(user.heading)];
  const color = aim.kind === 'shot' ? '#ffd695' : aim.kind === 'cross' ? '#a8e8fd' : '#f1fadb';
  ctx.save();
  if (aim.mode === 'guide' || aim.kind === 'shot') {
    const angle = Math.atan2(direction[1] * FIELD_TILT, direction[0]);
    const length = (aim.kind === 'shot' ? 3.8 + aim.power * 2.5 :
      clamp(Math.hypot(...direction) - 1.6, 2.8, 8.5)) * camera.scale;
    const start = camera.scale * 1.8;
    const tipX = x + Math.cos(angle) * length;
    const tipY = y + Math.sin(angle) * length;
    ctx.strokeStyle = color;
    ctx.globalAlpha = aim.kind === 'shot' ? .86 : .60;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * start, y + Math.sin(angle) * start);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(tipX - 7 * Math.cos(angle - .66), tipY - 7 * Math.sin(angle - .66));
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX - 7 * Math.cos(angle + .66), tipY - 7 * Math.sin(angle + .66));
    ctx.stroke();
  }
  if (target?.id && aim.mode !== 'off') {
    const [tx, ty] = fieldToScreen(camera, target.x, target.y);
    const r = playerRadius(camera, false);
    ctx.globalAlpha = aim.mode === 'guide' || aim.held ? .91 : .65;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(tx, ty + r * .27, r * 1.12, r * .63, 0, .28, 1.11);
    ctx.moveTo(tx + Math.cos(2.03) * r * 1.12, ty + r * .27 + Math.sin(2.03) * r * .63);
    ctx.ellipse(tx, ty + r * .27, r * 1.12, r * .63, 0, 2.03, 2.86);
    ctx.stroke();
    if (aim.held || aim.mode === 'guide') {
      ctx.globalAlpha = 1;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = '#12261de8';
      ctx.fillStyle = '#faffed';
      const name = target.name?.split(' ').at(-1);
      if (name) {
        ctx.strokeText(name, tx, ty - r * 1.6 - 4, 130);
        ctx.fillText(name, tx, ty - r * 1.6 - 4, 130);
      }
    }
  }
  if (aim.kind === 'shot') {
    const gaugeY = y + playerRadius(camera, true) * .95 + 7;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0f241ee8';
    ctx.fillRect(x - 24, gaugeY, 48, 7);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = aim.power >= (i + 1) / 5 ? (i > 3 ? '#ffb987' : '#ffe4ab') : '#738775';
      ctx.fillRect(x - 22 + i * 9, gaugeY + 2, 7, 3);
    }
  }
  ctx.restore();
}

function drawSpot(ctx, camera, position, elapsed) {
  if (!position) return;
  const [x, y] = fieldToScreen(camera, position.x, position.y);
  const radius = Math.max(12, (position.radius || 2.1) * camera.scale);
  ctx.fillStyle = '#d9ff762d';
  ctx.strokeStyle = '#d9ff76b5';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.ellipse(x, y, radius + Math.sin(elapsed / 220) * 2.5, (radius + Math.sin(elapsed / 220) * 2.5) * FIELD_TILT, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
}

function paint(ctx, stadium, camera, state, teams, user, aim, elapsed, flash) {
  const { width, height, scale, dpr } = camera;
  if (!width || !height || !scale) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#101b26';
  ctx.fillRect(0, 0, width, height);
  const [originX, originY] = fieldToScreen(camera, 0, 0);
  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(scale, scale * FIELD_TILT);
  const margin = STADIUM_MARGIN;
  ctx.drawImage(stadium, -margin, -margin, W + margin * 2, H + margin * 2);
  for (const [x, direction] of [[0, -1], [W, 1]]) {
    const [screenX, screenY] = fieldToScreen(camera, x, H / 2);
    if (screenX < -9 * scale || screenX > width + 9 * scale || screenY < -7 * scale || screenY > height + 7 * scale) continue;
    const net = state.ball?.net?.from === x ? state.ball.net : null;
    if (net) drawSupporterEnd(ctx, {x:x + direction * 8.5, y:H/2-15, width:30, direction, elapsed,energy:1,
      color:x === 0 ? teams.homeShirt : teams.awayShirt,venue:teams.venue});
    drawGoalArt(ctx, {x,y:H/2-3.66,depth:2.45,width:7.32,direction,impact:net});
  }
  ctx.restore();

  const active = state.players.find((p) => p.id === ACTIVE_ID);
  if (state.practice && !state.practice.stageComplete && !state.practice.completed) drawSpot(ctx, camera, state.practice.target, elapsed);
  const players = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of players) {
    drawAthlete(ctx, camera, p, user, elapsed,
      p.side === 'home' ? teams.homeShirt : teams.awayShirt,p.id===ACTIVE_ID && state.onPitch,
      p.id===ACTIVE_ID && aim?.kind==='shot', state.ball?.ownerId===p.id);
  }
  if (state.ball && state.phase === 'live') drawBall(ctx, camera, state.ball, elapsed);
  if (active && state.phase === 'live') drawControlMarker(ctx, camera, active);
  if (active && state.phase === 'live' && (state.ball?.ownerId === ACTIVE_ID || aim?.held)) drawAim(ctx, camera, active, aim);

  if (flash?.kind === 'goal' && elapsed - flash.at < 920) {
    ctx.strokeStyle = 'rgba(220,255,140,' + (1 - (elapsed - flash.at) / 920) * .65 + ')';
    ctx.lineWidth = 8;
    ctx.strokeRect(0, 0, width, height);
  }
}

const ICON = {
  pause: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 5v14m6-14v14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  events: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sprint: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m13 3-7 11h6l-1 7 7-11h-6l1-7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  pass: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 18 18 5m-8 0h8v8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shot: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="6.5" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v4m0 11v4m-9.5-9.5h4m11 0h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  cross: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2.5 18c4-8 9-12 18-12m-5-3 5.5 3-4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  tackle: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 4 7 3v5c0 3-3 6-7 8-4-2-7-5-7-8V7l7-3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const MARKUP = `
<section class="match-view" aria-label="Матч">
  <canvas aria-label="Интерактивное футбольное поле" data-match="canvas"></canvas>
  <div class="match-hud">
    <button class="match-icon match-pause" type="button" data-match="pause" aria-label="Пауза">${ICON.pause}</button>
    <div class="match-scoreboard" aria-label="Счёт">
      <span class="match-team"><i data-match="home-badge" aria-hidden="true"></i><strong data-match="home-name"></strong></span>
      <span class="match-score" data-match="score"></span>
      <span class="match-team match-team-away"><i data-match="away-badge" aria-hidden="true"></i><strong data-match="away-name"></strong></span>
      <span class="match-clock" data-match="clock"></span>
    </div>
    <button class="match-icon match-events-toggle" type="button" data-match="events" aria-expanded="false" aria-label="Ход матча и статистика">${ICON.events}</button>
  </div>
  <div class="match-context">
    <div class="match-pill"><span data-match="status"></span><span class="match-direction" data-match="direction"></span></div>
    <div class="match-player-readout"><b data-match="rating">6.2</b><span data-match="player-name"></span></div>
  </div>
  <div class="match-field-flash" data-match="flash" hidden></div>
  <div class="match-drill" data-match="drill" hidden>
    <div class="match-drill-step" data-match="drill-step"></div>
    <h2 data-match="drill-title"></h2>
    <p data-match="drill-hint"></p>
    <div class="match-drill-buttons">
      <button class="match-quiet" data-match="retry" type="button">Заново</button>
      <button class="match-action" data-match="drill-next" type="button" hidden>Дальше</button>
    </div>
  </div>
  <div class="match-episode" data-match="episode" hidden></div>
  <div class="match-replay" data-match="replay" hidden><span data-match="replay-title">Повтор</span><button class="match-quiet" data-match="replay-skip" type="button">Пропустить</button></div>
  <aside class="match-panel" data-match="panel" aria-label="Ход матча и статистика" hidden>
    <header><h2>Ход матча</h2><button class="match-quiet" type="button" data-match="close-events" aria-label="Закрыть ход матча">×</button></header>
    <ol class="match-feed" data-match="feed"></ol>
    <dl class="match-mini-stats" data-match="stats"></dl>
  </aside>
  <div class="match-intermission" data-match="intermission" hidden>
    <span class="match-intermission-label" data-match="intermission-label"></span>
    <strong data-match="intermission-title"></strong>
    <button class="match-action" type="button" data-match="action"></button>
  </div>
  <div class="match-deck" data-match="deck" hidden>
    <div class="match-stick-zone">
      <div class="match-stamina" aria-label="Выносливость"><i data-match="stamina"></i></div>
      <div class="match-stick" data-match="stick" role="group" aria-label="Джойстик движения">
        <span class="match-stick-guides" aria-hidden="true"></span>
        <span class="match-stick-knob" data-match="knob" aria-hidden="true"></span>
      </div>
      <span class="match-key match-stick-key" aria-hidden="true">W A S D</span>
      <button class="match-control match-sprint" data-control="sprint" type="button" aria-label="Спринт">
        ${ICON.sprint}<strong>Спринт</strong><small class="match-key">Shift</small>
      </button>
    </div>
    <div class="match-actions" aria-label="Действия">
      <button class="match-control match-through" data-control="through" type="button">
        ${ICON.arrow}<strong>На ход</strong><small class="match-key">Z</small>
      </button>
      <button class="match-control match-cross" data-control="cross" type="button">
        ${ICON.cross}<strong>Подача</strong><small class="match-key">C</small>
      </button>
      <button class="match-control match-shot" data-control="shot" type="button">
        ${ICON.shot}<strong>Удар</strong><small class="match-key">X</small>
      </button>
      <button class="match-control match-pass" data-control="pass" type="button">
        <span class="match-action-icon" data-match="action-icon">${ICON.pass}</span><strong data-match="action-label">Пас</strong><small class="match-key">Пробел</small>
      </button>
      <button class="match-control match-press" data-control="press" type="button" hidden>
        ${ICON.arrow}<strong>Сблизиться</strong><small class="match-key">X</small>
      </button>
      <button class="match-control match-contain" data-control="contain" type="button" hidden>
        ${ICON.tackle}<strong>Сдержать</strong><small class="match-key">Z</small>
      </button>
    </div>
  </div>
  <dialog class="match-modal" data-match="modal">
    <form method="dialog">
      <p class="match-modal-kicker">ПАУЗА</p>
      <h2 data-match="modal-title">Пауза</h2>
      <div class="match-modal-actions">
        <button class="match-action" type="button" data-match="resume">Продолжить</button>
        <button class="match-quiet" type="button" data-match="audio" aria-pressed="false"></button>
        <button class="match-quiet" type="button" data-match="autosprint" aria-pressed="true"></button>
        <button class="match-quiet" type="button" data-match="restart" hidden>Переиграть матч</button>
        <label class="match-setting">Подсказка передачи
          <select data-pref="aim">
            <option value="target">Адресат</option>
            <option value="guide">Адресат и направление</option>
            <option value="off">Выключена</option>
          </select>
        </label>
        <button class="match-quiet" type="button" data-match="vibration" aria-pressed="true"></button>
        <button class="match-quiet" type="button" data-match="fullscreen" hidden>На весь экран</button>
        <button class="match-quiet" type="button" data-match="exit">Сохранить и выйти</button>
      </div>
      <details class="match-control-settings">
        <summary>Настроить управление</summary>
        <div class="match-settings-fields">
          <div class="match-settings-preview" aria-hidden="true">
            <i class="match-settings-stick"></i>
            <i class="match-settings-buttons"></i>
          </div>
          <label class="match-setting">Размер стика <input type="range" min="75" max="125" step="5" data-pref="stickSize"></label>
          <label class="match-setting">Чувствительность <input type="range" min="65" max="140" step="5" data-pref="sensitivity"></label>
          <label class="match-setting">Кнопки ближе к центру <input type="range" min="0" max="40" step="4" data-pref="buttonsX"></label>
          <label class="match-setting">Кнопки выше <input type="range" min="0" max="48" step="4" data-pref="buttonsY"></label>
          <label class="match-setting">Видимость кнопок <input type="range" min="40" max="100" step="5" data-pref="buttonsOpacity"></label>
        </div>
      </details>
      <p class="match-modal-guide">
        <span>Стиком смени адресата передачи. «В ноги» и «На ход» — разные команды. Удерживай удар для силы. Стик у края включает спринт, если он включён в настройках.</span>
        <span class="match-key">Клавиши WASD или стрелки, пробел, Z, X, C и Shift.</span>
      </p>
    </form>
  </dialog>
</section>`;

const CONTROL_KEYS = {
  Space: 'pass', KeyZ: 'through', KeyX: 'shot', KeyC: 'cross', ShiftLeft: 'sprint', ShiftRight: 'sprint',
};
const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyS: [0, 1], ArrowDown: [0, 1], KeyD: [1, 0], ArrowRight: [1, 0],
};
const PREF_KEY = 'extra-time-match-prefs';
const CONTROL_RANGES = {
  stickSize: [100, 75, 125], sensitivity: [100, 65, 140],
  buttonsX: [0, 0, 40], buttonsY: [0, 0, 48], buttonsOpacity: [90, 40, 100],
};
const POWER_TIME = 680;
const HAPTICS = { kick: 12, receive: 8, tackle: 16, save: 19, goal: [24, 34, 30], whistle: 15 };
const normalized = (x, y) => {
  const size = Math.max(1, Math.hypot(x, y));
  return [x / size, y / size];
};

function flags(match) {
  const ball = match.ball;
  const owner = match.players.find((line) => line.id === ball?.ownerId);
  const flight = !owner && ball?.flight?.targetId === ACTIVE_ID && ball.flight.side === match.ownSide ? ball.flight : null;
  const user = flight && match.players.find((line) => line.id === ACTIVE_ID);
  const incoming = user && Math.hypot(ball.x - user.x, ball.y - user.y) < 6.8 &&
    (ball.x - user.x) * ball.vx + (ball.y - user.y) * ball.vy < 0 && !flight.offside?.includes(ACTIVE_ID);
  return {
    owner: owner?.id ?? null,
    active: match.phase === 'live' && !match.episode?.outcome && !match.practice?.completed && !match.practice?.stageComplete,
    own: owner?.id === ACTIVE_ID,
    teammate: Boolean(owner && owner.id !== ACTIVE_ID && owner.side === match.ownSide),
    opponent: Boolean(owner && owner.side !== match.ownSide),
    setPiece: match.episode?.setPiece?.kind ?? null,
    incoming: incoming ? flight : null,
  };
}

function preferences() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(PREF_KEY)) || {};
  } catch { /* Invalid preferences can be replaced while playing. */ }
  const prefs = {audio:true, vibration:true, autosprint:true, ...saved};
  prefs.aim = ['target','guide','off'].includes(saved.aim) ? saved.aim : saved.assistance === false ? 'off' : 'target';
  for (const [key, [initial, min, max]] of Object.entries(CONTROL_RANGES)) {
    prefs[key] = Number.isFinite(saved[key]) ? clamp(saved[key], min, max) : initial;
  }
  return prefs;
}

function persistPreferences(prefs) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch { /* Playback is independent of access to browser preferences. */ }
}

function fullScreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}

function updateFeed(feed, match) {
  const events = match.events.slice(-8).reverse();
  if (!events.length) {
    const placeholder = document.createElement('li');
    placeholder.textContent = 'Первый свисток';
    feed.replaceChildren(placeholder);
    return;
  }
  feed.replaceChildren(...events.map(({ minute, type, text }) => {
    const li = document.createElement('li');
    const clock = document.createElement('time');
    const description = document.createElement('span');
    if (MATCH_EVENTS[type]) li.dataset.event = type;
    clock.textContent = pos(minute) + '′';
    description.textContent = text;
    li.append(clock, description);
    return li;
  }));
}

function updateStats(stats, match) {
  const lines = [
    ['Минуты', match.minutesPlayed],
    ['Точные пасы', (match.stats.passes || 0) + '/' + (match.stats.passAttempts || 0)],
    ['Удары', match.stats.shots],
    ['Отборы', match.stats.tackles],
    ['Перехваты', match.stats.interceptions],
  ];
  if (match.stats.fouls) lines.push(['Нарушения',match.stats.fouls]);
  if (match.stats.yellowCards) lines.push(['Жёлтые карточки',match.stats.yellowCards]);
  if (match.stats.redCards) lines.push(['Удаления',match.stats.redCards]);
  stats.replaceChildren(...lines.flatMap(([label, count]) => {
    const name = document.createElement('dt');
    const value = document.createElement('dd');
    name.textContent = label;
    value.textContent = count || 0;
    return [name, value];
  }));
}

export function mountMatchView(root, { match, clubs, player, onCheckpoint, onFinish, onExit, onComplete, onPracticeStep, onRestart }) {
  root.innerHTML = MARKUP;
  const ownIsHome = match.clubId === (match.home?.id ?? match.home);
  const homeClub = (ownIsHome ? clubs?.own : clubs?.opp) || match.home;
  const awayClub = (ownIsHome ? clubs?.opp : clubs?.own) || match.away;
  const homeShirt = mainColor(homeClub, '#6dba42');
  const awayShirt = safeColor(awayClub?.awayColor, '#f3edc6');
  const teams = {homeShirt, awayShirt, venue:(homeClub?.strength ?? 65) >= 66 ? 'arena' : 'local'};
  const lookup = (name) => element(root, '[data-match="' + name + '"]');
  const view = element(root, '.match-view');
  const canvas = lookup('canvas');
  const ctx = canvas.getContext('2d', {alpha:false});
  const stadium = ctx && stadiumSurface(teams);
  const audio = new MatchAudio();
  const camera = { x: W / 2, y: H / 2, scale: 0, width: 0, height: 0, dpr: 1 };
  const prefs = preferences();
  const keyInputs = new Set();
  const controlButtons = Object.fromEntries([...root.querySelectorAll('[data-control]')].map(button => [button.dataset.control, button]));
  const holds = new Map();
  const cleanup = [];
  const ui = Object.fromEntries([
    'status', 'score', 'clock', 'direction', 'rating', 'episode', 'action', 'feed', 'flash', 'stats',
    'deck', 'intermission', 'intermission-label', 'intermission-title', 'drill', 'drill-title', 'drill-step',
    'drill-hint', 'drill-next', 'retry', 'panel', 'stick', 'knob', 'action-icon', 'action-label',
    'stamina', 'modal', 'audio', 'vibration', 'events', 'fullscreen', 'modal-title',
    'autosprint','restart','replay','replay-title','replay-skip',
  ].map(name => [name, lookup(name)]));
  const prefFields = [...view.querySelectorAll('[data-pref]')];
  const now = () => performance.now();
  let flash = null;
  let stickId = null;
  let stickVector = [0, 0];
  let stickTravel = 0;
  let sprintSince = null;
  let autoSprinting = false;
  let direction = null;
  let charge = null;
  let queuedKick = null;
  let raf = 0;
  let lastTime = now();
  let paused = false;
  let previousVisuals = '';
  let previousFeed = '';
  let previousStats = '';
  let previousPassMode = '';
  let completed = false;
  let disposed = false;
  let practiceAttempts = 1;
  let drillReported = false;
  let previousOwner = match.ball?.ownerId ?? null;
  let frames = [];
  let recordedEpisode = null;
  let lastCaptureAt = 0;
  let lastCrowdSync = 0;
  let replay = null;

  function snapshot() {
    return {
      phase:'live',onPitch:match.onPitch,attackDir:match.attackDir,
      players:match.players.map(p=>({...p,pose:p.pose && {...p.pose}})),
      ball:{...match.ball,net:match.ball.net && {...match.ball.net},trail:match.ball.trail?.map(point=>({...point}))},
      episode:{defending:match.episode?.defending},
    };
  }

  function captureFrame(ts) {
    if (match.phase !== 'live' || match.practice || replay) return;
    if (match.episode !== recordedEpisode) {
      recordedEpisode = match.episode;
      frames = [];
    }
    if (ts - lastCaptureAt < 32) return;
    lastCaptureAt = ts;
    frames.push({at:ts,state:snapshot()});
    if (frames.length > 78) frames.shift();
  }

  function endReplay(skip = false) {
    if (skip && match.episode?.outcome === 'goal') {
      match.episode.endDelay = Math.min(match.episode.endDelay, .12);
      flash = null;
    }
    replay = null;
    ui.replay.hidden = true;
    lastTime = now();
  }

  function listen(node, type, handler, options) {
    node.addEventListener(type, handler, options);
    cleanup.push(() => node.removeEventListener(type, handler, options));
  }

  function activePlayer() {
    return match.players.find((line) => line.id === ACTIVE_ID);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const { width, height } = bounds;
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2700000 / Math.max(1, width * height)));
    if (width <= 0 || height <= 0 || (width === camera.width && height === camera.height && dpr === camera.dpr)) return;
    if (camera.width && (Math.abs(width-camera.width)>2 || Math.abs(height-camera.height)>2)) resetInputs();
    Object.assign(camera, { width, height, dpr });
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    approachCamera(camera, match, activePlayer(), .18, false, null, prefs);
  }
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(canvas);
  listen(window, 'resize', resize);
  if (window.visualViewport) listen(window.visualViewport, 'resize', resize);

  setText(lookup('home-name'), clubInitials(homeClub));
  setText(lookup('away-name'), clubInitials(awayClub));
  lookup('home-name').title = homeClub?.name || '';
  lookup('away-name').title = awayClub?.name || '';
  lookup('home-badge').style.setProperty('--team-shirt', homeShirt);
  lookup('away-badge').style.setProperty('--team-shirt', awayShirt);
  setText(lookup('player-name'), player?.name || match.player?.name || 'Ваш футболист');
  match.aimAssist = prefs.aim !== 'off';
  ui.restart.hidden = !onRestart;
  resetInputs();

  function checkpoint() {
    onCheckpoint?.(match);
    if (match.phase === 'fulltime' && !completed) {
      completed = true;
      onComplete?.(match);
    }
  }

  function cue(kind) {
    audio.play(kind);
    if (prefs.vibration && HAPTICS[kind] && typeof navigator.vibrate === 'function') navigator.vibrate(HAPTICS[kind]);
    if (MATCH_EVENTS[kind]) flash = { kind, at: now() };
    if (kind === 'goal' && match.phase === 'live' && !match.practice && frames.length >= 8) {
      const ending = now();
      replay = {when:ending+930,frames:[...frames,{at:ending,state:snapshot()}],started:null};
      const scorer = match.goals?.at(-1)?.scorerName;
      setText(ui['replay-title'], scorer ? 'Гол · ' + scorer : 'Гол');
      ui.replay.hidden = false;
    }
  }
  const hooks = { checkpoint, cue };

  function updatePassIcon(mode) {
    if (mode === previousPassMode) return;
    previousPassMode = mode;
    const [label, icon] = mode === 'tackle' ? ['Отбор', ICON.tackle] :
      mode === 'request' ? ['Пас мне', ICON.pass] : ['В ноги', ICON.pass];
    setText(ui['action-label'], label);
    ui['action-icon'].innerHTML = icon;
  }

  function updateUi(ts) {
    const state = flags(match);
    const practice = match.practice;
    const active = state.active && replay?.started == null;
    const canKick = state.own || Boolean(state.incoming);
    const currentAction = canKick ? 'pass' : state.teammate ? 'request' : 'tackle';
    const feedToken = [match.events.length, match.events.at(-1)?.text].join('\0');
    if (previousFeed !== feedToken && !ui.panel.hidden) {
      previousFeed = feedToken;
      updateFeed(ui.feed, match);
    }
    const statsToken = [match.minutesPlayed, ...(match.stats ? Object.values(match.stats) : [])].join('\0');
    if (previousStats !== statsToken && !ui.panel.hidden) {
      previousStats = statsToken;
      updateStats(ui.stats, match);
    }
    const status = practice ? 'Тренировка' : match.phase === 'fulltime' ? 'Матч завершён' :
      match.phase === 'halftime' ? 'Перерыв' : match.phase === 'live' ?
        (state.own ? 'Мяч у вас' : state.incoming ? 'Пас к вам' : 'Вы на поле') :
        match.onPitch ? 'Идёт матч' : match.sentOff != null ? 'Вы удалены' :
          match.selection.role === 'unavailable' ? 'Вы вне заявки' : 'Вы в запасе';
    const alert = flash && ts - flash.at < 1250 ? MATCH_EVENTS[flash.kind] || '' : '';
    const clock = practice ? '' : pos(match.minute) + '′';
    const rating = Number(match.rating || 6).toFixed(1);
    const score = (match.homeScore || 0) + ':' + (match.awayScore || 0);
    const entryHint = match.quick && match.episode?.elapsed < 3.4 && match.episodeCount === 1 && !match.episode?.controlled;
    const hasEvent = Boolean(match.episode?.notice || entryHint);
    const stamina = Math.round(match.stamina ?? 100);
    const episode = match.episode?.notice || (entryHint ? 'Откройся за спину крайнему защитнику' : '');
    const canDefend = state.opponent && !state.setPiece;
    const token = [status, score, clock, rating, active, match.phase, alert, match.attackDir, currentAction, canKick, canDefend,
      hasEvent, episode, stamina, practice?.step, practice?.stageComplete, practice?.completed, practice?.feedback].join('\0');
    if (token === previousVisuals) return;
    previousVisuals = token;
    view.dataset.phase = match.phase;
    view.dataset.practice = String(Boolean(practice));
    setText(ui.status, status);
    setText(ui.score, score);
    setText(ui.clock, clock);
    ui.clock.hidden = Boolean(practice);
    setText(ui.rating, rating);
    setText(ui.direction, match.phase === 'live' ? (match.attackDir > 0 ? 'Атака →' : '← Атака') : '');
    setText(ui.episode, episode);
    ui.episode.hidden = !hasEvent || Boolean(practice) || Boolean(alert);
    setText(ui.flash, alert);
    ui.flash.hidden = !alert;
    ui.flash.dataset.kind = flash?.kind || '';
    ui.stamina.style.width = stamina + '%';
    ui.stamina.parentElement.dataset.low = String(stamina < 26);

    ui.deck.hidden = !active;
    updatePassIcon(currentAction);
    controlButtons.sprint.hidden = prefs.autosprint;
    controlButtons.through.hidden = !canKick;
    controlButtons.contain.hidden = !canDefend;
    controlButtons.shot.hidden = !canKick;
    controlButtons.cross.hidden = !state.own;
    controlButtons.press.hidden = !canDefend;
    const canUsePrimary = canKick || state.teammate || canDefend;
    controlButtons.pass.disabled = !canUsePrimary;
    controlButtons.pass.hidden = !canUsePrimary;
    ui['intermission'].hidden = Boolean(practice) || match.phase === 'live';
    if (!ui['intermission'].hidden) {
      const isFinished = match.phase === 'fulltime';
      const isHalf = match.phase === 'halftime';
      setText(ui['intermission-label'], isFinished ? 'ФИНАЛЬНЫЙ СВИСТОК' : isHalf ? 'ПЕРЕРЫВ' : status);
      setText(ui['intermission-title'], isFinished ? (match.quick ? 'Матч завершён' : 'Отчёт о матче') : isHalf ? 'Команды меняются сторонами' :
        match.onPitch ? 'Между эпизодами' : 'Следите за матчем с бровки');
      setText(ui.action, isFinished ? (match.quick ? 'Переиграть с 72′' : 'К отчёту →') : isHalf ? 'Второй тайм →' :
        match.onPitch ? 'Следующий эпизод →' : match.sentOff != null || match.selection.role === 'unavailable' ?
          'К финалу →' : 'К выходу или финалу →');
    }
    ui.drill.hidden = !practice;
    if (practice) {
      const stages = practice.total || practice.passed?.length || 8;
      setText(ui['drill-step'], onPracticeStep ? 'ПЕРСОНАЛЬНАЯ ТРЕНИРОВКА' : practice.completed ? 'ТРЕНИРОВКА' : 'УПРАЖНЕНИЕ ' + (practice.step + 1) + ' / ' + stages);
      setText(ui['drill-title'], practice.completed ? 'Тренировка завершена' : practice.label || 'Управление футболистом');
      setText(ui['drill-hint'], practice.feedback || practice.instruction || '');
      ui['drill-next'].hidden = !(practice.stageComplete || practice.completed);
      setText(ui['drill-next'], onPracticeStep ? 'Завершить занятие' : practice.completed ? 'Вернуться в карьеру' : 'Дальше →');
    }
  }

  function updateDrive() {
    const active = !paused && replay?.started == null && !document.hidden && flags(match).active;
    direction = active ? inputDirection() : [0, 0];
    const own = match.ball?.ownerId === ACTIVE_ID;
    const threshold = own ? .97 : .91;
    if (!active || !prefs.autosprint || stickTravel < threshold - (autoSprinting ? .09 : 0)) {
      autoSprinting = false;
      sprintSince = null;
    } else {
      sprintSince ??= now();
      autoSprinting ||= now() - sprintSince > (own ? 155 : 75);
    }
    const sprinting = active && (autoSprinting || holds.has('sprint'));
    ui.stick.dataset.sprinting = String(sprinting);
    containPlayer(match,active && holds.has('contain'));
    drivePlayer(match, direction[0], direction[1], sprinting);
    controlButtons.sprint.dataset.engaged = String(sprinting);
  }

  function inputDirection() {
    const dx = Number(keyInputs.has('KeyD') || keyInputs.has('ArrowRight')) - Number(keyInputs.has('KeyA') || keyInputs.has('ArrowLeft'));
    const dy = Number(keyInputs.has('KeyS') || keyInputs.has('ArrowDown')) - Number(keyInputs.has('KeyW') || keyInputs.has('ArrowUp'));
    return normalized(stickVector[0] + dx, stickVector[1] + dy);
  }

  function resetStick() {
    stickId = null;
    stickVector = [0, 0];
    stickTravel = 0;
    sprintSince = null;
    autoSprinting = false;
    ui.knob.style.transform = 'translate(0px,0px)';
    ui.stick.dataset.engaged = 'false';
  }

  function resetInputs() {
    resetStick();
    keyInputs.clear();
    for (const action of holds.keys()) {
      controlButtons[action].style.removeProperty('--charge');
      controlButtons[action].dataset.engaged = 'false';
    }
    holds.clear();
    charge = null;
    queuedKick = null;
    const user = activePlayer();
    if (user) user.target = null;
    updateDrive();
  }

  function startHold(action, identity) {
    const state = flags(match);
    if (paused || replay?.started != null || !state.active || holds.has(action)) return;
    const canKick = state.own || Boolean(state.incoming);
    const kind = action === 'pass' && !canKick ? (state.teammate ? 'request' : state.opponent ? 'tackle' : null) :
      action === 'shot' && state.opponent ? 'press' : action;
    if (!kind || state.setPiece && !canKick && !state.teammate && action !== 'sprint' ||
      (['shot','through'].includes(kind) && !canKick) || (kind === 'cross' && !state.own) ||
      (['press','contain'].includes(kind) && !state.opponent)) return;
    const armed = {id:identity,at:now(),kind,owner:state.owner,
      incoming:state.incoming, armed:canKick && ['shot','pass','through','cross'].includes(kind)};
    holds.set(action, armed);
    controlButtons[action].dataset.engaged = 'true';
    if (armed.armed) charge = armed;
    if (kind === 'contain') updateDrive();
  }

  function finishHold(action, identity, cancelled = false) {
    const hold = holds.get(action);
    if (!hold || hold.id !== identity) return;
    holds.delete(action);
    controlButtons[action].dataset.engaged = 'false';
    controlButtons[action].style.removeProperty('--charge');
    if (charge === hold) charge = null;
    if (hold.kind === 'contain') {
      updateDrive();
      return;
    }
    const state = flags(match);
    if (cancelled || paused || replay?.started != null || !state.active) return;
    if (hold.kind === 'sprint') {
      updateDrive();
      return;
    }
    if (hold.incoming ? !state.own && state.incoming !== hold.incoming : hold.owner !== state.owner) return;
    if (hold.kind === 'request') {
      if (requestPass(match)) checkpoint();
      return;
    }
    if (hold.kind === 'tackle' || hold.kind === 'press') {
      (hold.kind === 'tackle' ? tacklePlayer : pressPlayer)(match);
      return;
    }
    if (!state.own && !state.incoming) return;
    const power = actionPower(hold,now());
    const kind = hold.kind;
    const releaseDirection = inputDirection();
    const hasAim = Math.hypot(...releaseDirection) >= .16;
    const shot = { kind, power, direction: hasAim ? releaseDirection : [0, 0], expires: now() + 225 };
    if (kickAction(match, shot.kind, ...shot.direction, shot.power)) checkpoint();
    else if (state.own) queuedKick = shot;
  }

  function actionPower(hold,ts) {
    if (hold.kind === 'pass') return .34;
    if (hold.kind === 'through') return clamp(.5+(ts-hold.at)/POWER_TIME*.30,.50,.80);
    return clamp(.2+(ts-hold.at)/POWER_TIME*.8,.2,1);
  }

  function frame(ts) {
    if (disposed) return;
    const dt = clamp((ts - lastTime) / 1000, 0, .066);
    lastTime = ts;
    if (replay && replay.started == null && ts >= replay.when && !paused && !document.hidden) {
      replay.started = ts;
      const scorer = match.goals?.at(-1)?.scorerName;
      setText(ui['replay-title'], scorer ? 'Повтор · ' + scorer : 'Повтор');
      resetInputs();
    }
    if (!document.hidden && !paused && replay?.started == null && match.phase !== 'fulltime') {
      updateDrive();
      const shot = queuedKick;
      if (shot) {
        if (ts > shot.expires || !flags(match).own) queuedKick = null;
        else if (kickAction(match, shot.kind, ...shot.direction, shot.power)) {
          checkpoint();
          queuedKick = null;
        }
      }
      const receivingFlight = match.ball?.flight;
      tickMatch(match, dt, hooks);
      const owner = match.ball?.ownerId ?? null;
      if (owner !== previousOwner) {
        for (const [action,hold] of holds) {
          if (hold.kind === 'sprint') continue;
          if (hold.incoming && hold.incoming === receivingFlight && owner === ACTIVE_ID &&
              previousOwner === null && match.ball?.kind === 'receive') {
            hold.owner = owner;
            hold.incoming = null;
          } else {
            finishHold(action,hold.id,true);
          }
        }
        queuedKick = null;
        previousOwner = owner;
      }
      if (!owner && receivingFlight !== match.ball?.flight) {
        for (const [action, hold] of holds) {
          if (hold.incoming && hold.incoming !== match.ball?.flight) finishHold(action,hold.id,true);
        }
      }
    }
    captureFrame(ts);
    let visualState = match;
    if (replay?.started != null) {
      const playedAt = replay.frames[0].at + (ts-replay.started)*.86;
      visualState = replay.frames.find(frame => frame.at>=playedAt)?.state || replay.frames.at(-1).state;
      if (playedAt > replay.frames.at(-1).at + 360) endReplay();
    }
    const active = visualState.players.find(p=>p.id === ACTIVE_ID);
    let aim = null;
    const vector = direction && Math.hypot(...direction) >= .16 ? direction : null;
    if (charge) {
      const power = actionPower(charge,ts);
      const key = charge.kind;
      controlButtons[key].style.setProperty('--charge', Math.round(power * 100) + '%');
      aim = {kind:key,power,direction:vector,target:getKickTarget(match,key,...(vector || [0,0]),power),
        held:true,mode:prefs.aim};
    } else if (flags(match).own && prefs.aim !== 'off' && replay?.started == null) {
      const target = getKickTarget(match,'pass',...(vector || [0,0]),.34);
      if (target?.id) aim = {kind:'pass',power:.34,direction:vector,target,mode:prefs.aim};
    }
    approachCamera(camera,visualState,active,dt,paused,aim?.target,prefs);
    if (ts - lastCrowdSync > 180) {
      lastCrowdSync = ts;
      const goalDanger = 1 - Math.min(visualState.ball?.x ?? W/2, W - (visualState.ball?.x ?? W/2)) / (W/2);
      audio.crowd?.(visualState.phase === 'live' && !paused ? goalDanger ** 2 * .64 + (visualState.ball?.net ? .36 : 0) : .10);
    }
    if (ctx) paint(ctx,stadium,camera,visualState,teams,player || match.player,aim,ts,replay?.started != null ? null : flash);
    updateUi(ts);
    raf = requestAnimationFrame(frame);
  }

  function capture(node, event) {
    try { node.setPointerCapture(event.pointerId); } catch { /* The system may have canceled this touch. */ }
    event.preventDefault();
  }

  function moveStick(event) {
    if (stickId !== event.pointerId) return;
    const { left, top, width, height } = ui.stick.getBoundingClientRect();
    const radius = width * .39;
    const rawX = (event.clientX - left - width / 2) / radius;
    const rawY = (event.clientY - top - height / 2) / radius;
    const [x, y] = normalized(rawX, rawY);
    const capped = Math.min(Math.hypot(x, y), 1);
    stickTravel = capped;
    const throttle = (capped < .13 ? 0 : (capped - .13) / .87) ** (100 / prefs.sensitivity);
    const factor = capped ? throttle / capped : 0;
    stickVector = [x * factor, y * factor];
    ui.knob.style.transform = 'translate(' + (x * radius * .85) + 'px,' + (y * radius * .85) + 'px)';
    event.preventDefault();
  }

  listen(ui.stick, 'pointerdown', (event) => {
    if (stickId !== null || event.button > 0 || paused || !flags(match).active) return;
    stickId = event.pointerId;
    ui.stick.dataset.engaged = 'true';
    capture(ui.stick, event);
    moveStick(event);
  }, { passive: false });
  listen(ui.stick, 'pointermove', moveStick, { passive: false });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    listen(ui.stick, name, (event) => {
      if (stickId === event.pointerId) { resetStick(); updateDrive(); }
    });
  }

  for (const [action, button] of Object.entries(controlButtons)) {
    listen(button, 'pointerdown', (event) => {
      if (event.button > 0 || button.disabled) return;
      startHold(action, event.pointerId);
      capture(button, event);
    }, { passive: false });
    listen(button, 'pointerup', (event) => finishHold(action, event.pointerId));
    for (const name of ['pointercancel', 'lostpointercapture']) {
      listen(button, name, (event) => finishHold(action, event.pointerId, true));
    }
    // A keyboard-activated native button does not produce pointer events.
    listen(button, 'click', (event) => {
      if (event.detail !== 0 || action === 'sprint') return;
      startHold(action, 'button-key');
      finishHold(action, 'button-key');
    });
  }

  function refreshSettings() {
    for (const [name, title, enabled] of [
      ['audio', 'Звук', prefs.audio],
      ['vibration', 'Вибрация', prefs.vibration], ['autosprint','Спринт на краю стика',prefs.autosprint],
    ]) {
      setText(ui[name], title + ' · ' + (enabled ? 'вкл.' : 'выкл.'));
      ui[name].setAttribute('aria-pressed', String(enabled));
    }
    controlButtons.sprint.hidden = prefs.autosprint;
    ui.vibration.hidden = typeof navigator.vibrate !== 'function';
    ui.fullscreen.hidden = !(view.requestFullscreen || view.webkitRequestFullscreen);
    setText(ui.fullscreen, fullScreenElement() ? 'Выйти из полного экрана' : 'На весь экран');
    match.aimAssist = prefs.aim !== 'off';
    view.style.setProperty('--stick-size', (prefs.stickSize / 100).toFixed(2));
    view.style.setProperty('--buttons-x', prefs.buttonsX + 'px');
    view.style.setProperty('--buttons-y', prefs.buttonsY + 'px');
    view.style.setProperty('--buttons-opacity', prefs.buttonsOpacity / 100);
    for (const field of prefFields) if (field.value !== String(prefs[field.dataset.pref])) field.value = prefs[field.dataset.pref];
  }

  function closePanel() {
    ui.panel.hidden = true;
    ui.events.setAttribute('aria-expanded', 'false');
  }

  function setPause(value) {
    paused = value;
    if (value) {
      resetInputs();
      checkpoint();
      closePanel();
      if (!ui.modal.open) {
        if (typeof ui.modal.showModal === 'function') ui.modal.showModal();
        else ui.modal.setAttribute('open', '');
      }
    } else if (ui.modal.open) {
      if (typeof ui.modal.close === 'function') ui.modal.close();
      else ui.modal.removeAttribute('open');
    }
    lastTime = now();
  }

  function actionFromKey(event) {
    const action = CONTROL_KEYS[event.code];
    return flags(match).opponent ? ({shot:'press',through:'contain'})[action] || action : action;
  }

  listen(document, 'keydown', (event) => {
    if (['Escape', 'KeyP'].includes(event.code)) {
      if (event.repeat) return;
      event.preventDefault();
      setPause(!paused);
      return;
    }
    if (paused || !flags(match).active || event.metaKey || event.ctrlKey || event.altKey) return;
    if (MOVE_KEYS[event.code]) {
      event.preventDefault();
      keyInputs.add(event.code);
      return;
    }
    const action = actionFromKey(event);
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) startHold(action, event.code);
  });
  listen(document, 'keyup', (event) => {
    if (MOVE_KEYS[event.code]) {
      keyInputs.delete(event.code);
      return;
    }
    const action = [...holds.keys()].find((key) => holds.get(key)?.id === event.code);
    if (action) finishHold(action, event.code);
  });
  listen(window, 'blur', resetInputs);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) {
      resetInputs();
      checkpoint();
    }
    lastTime = now();
  });
  listen(window, 'pagehide', checkpoint);

  listen(view,'contextmenu',event=>event.preventDefault());
  listen(window,'orientationchange',resetInputs);
  listen(ui.restart,'click',()=>onRestart?.());
  listen(ui['replay-skip'],'click',()=>endReplay(true));
  listen(lookup('pause'), 'click', () => setPause(true));
  listen(lookup('resume'), 'click', () => setPause(false));
  listen(ui.modal, 'cancel', (event) => { event.preventDefault(); setPause(false); });
  listen(lookup('exit'), 'click', () => {
    checkpoint();
    if (onPracticeStep) onExit?.(match, { passed: Boolean(match.practice?.stageComplete), attempts: practiceAttempts });
    else onExit?.();
  });
  listen(ui.events, 'click', () => {
    if (!ui.panel.hidden) { closePanel(); return; }
    ui.panel.hidden = false;
    ui.events.setAttribute('aria-expanded', 'true');
    updateUi(now());
  });
  listen(lookup('close-events'), 'click', closePanel);
  listen(ui.action, 'click', () => {
    if (match.phase === 'fulltime') onFinish?.(match);
    else skipMatchInterval(match, hooks);
    updateUi(now());
  });
  listen(ui.retry, 'click', () => {
    resetInputs();
    if (resetPracticeStep(match) && onPracticeStep) practiceAttempts += 1;
  });
  listen(ui['drill-next'], 'click', () => {
    resetInputs();
    if (onPracticeStep) {
      if (match.practice.stageComplete && !drillReported) {
        drillReported = true;
        onPracticeStep(match, { passed: true, attempts: practiceAttempts });
      }
      return;
    }
    if (match.practice.completed) onFinish?.(match);
    else choosePracticeStep(match, match.practice.step + 1);
  });

  listen(ui.audio, 'click', () => {
    prefs.audio = audio.toggle();
    persistPreferences(prefs);
    refreshSettings();
  });
  for (const field of prefFields) {
    listen(field, 'input', () => {
      prefs[field.dataset.pref] = field.type === 'range' ? Number(field.value) : field.value;
      persistPreferences(prefs);
      refreshSettings();
    });
  }
  for (const name of ['vibration', 'autosprint']) {
    listen(ui[name], 'click', () => {
      prefs[name] = !prefs[name];
      persistPreferences(prefs);
      refreshSettings();
    });
  }
  listen(ui.fullscreen, 'click', () => {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    const enter = view.requestFullscreen || view.webkitRequestFullscreen;
    Promise.resolve(fullScreenElement() ? exit?.call(document) : enter?.call(view)).catch(() => {}).finally(refreshSettings);
  });
  for (const name of ['fullscreenchange', 'webkitfullscreenchange']) listen(document, name, refreshSettings);

  if (prefs.audio) {
    const armAudio = () => {
      if (prefs.audio && !audio.enabled) audio.toggle();
    };
    listen(view, 'pointerdown', armAudio, { once: true });
    listen(document, 'keydown', armAudio, { once: true });
  }
  refreshSettings();
  resize();
  updateUi(now());
  if (match.phase === 'fulltime') checkpoint();
  raf = requestAnimationFrame(frame);

  return () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    resizeObserver?.disconnect();
    resetInputs();
    cleanup.forEach(remove => remove());
    audio.dispose();
    if (fullScreenElement() === view) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      Promise.resolve(exit?.call(document)).catch(() => {});
    }
  };
}
