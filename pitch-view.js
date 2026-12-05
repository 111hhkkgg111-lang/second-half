import {
  W, H, ACTIVE_ID, tickMatch, movePlayer, requestPass, kickBall, kickType, skipMatchInterval,
} from './match.js';

const FIELD_TILT = 0.88;
const FONT = 'Inter, Arial, sans-serif';
const COLORS = {
  lime: '#d9ff76',
  stripe: '#2a714f',
  stripeDark: '#246646',
  white: '#ebfbde',
};
const MATCH_EVENTS = {
  goal: 'ГОЛ', save: 'СЕЙВ', tackle: 'ОТБОР', miss: 'МИМО',
  offside: 'ВНЕ ИГРЫ', out: 'АУТ', corner: 'УГЛОВОЙ',
};
const CUES = {
  kick: [136, 0.08, 'triangle', 0.18],
  receive: [96, 0.055, 'sine', 0.12],
  tackle: [78, 0.085, 'triangle', 0.13],
  save: [102, 0.13, 'triangle', 0.19],
  miss: [128, 0.12, 'sine', 0.10],
  corner: [366, 0.13, 'sine', 0.105],
  offside: [710, 0.14, 'sine', 0.11],
  out: [450, 0.12, 'sine', 0.09],
  whistle: [1060, 0.22, 'sine', 0.14],
  call: [270, 0.08, 'sine', 0.09],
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
  for (let index = 0; index < 6300; index++) {
    seed = (seed * 16807) % 2147483647;
    const px = seed % 192;
    seed = (seed * 16807) % 2147483647;
    const py = seed % 192;
    ctx.fillStyle = index % 2 ? 'rgba(230,255,194,.10)' : 'rgba(7,25,19,.17)';
    ctx.fillRect(px, py, index % 4 ? 1 : 2, 1);
  }
  return tile;
}

class MatchAudio {
  enabled = false;
  audio = null;

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (Context && !this.audio) this.audio = new Context();
      this.audio?.resume().catch(() => {});
      this.play('call');
    }
    return this.enabled;
  }

  play(kind) {
    if (!this.enabled || this.audio?.state !== 'running') return;
    if (kind === 'goal') {
      [392, 523, 659, 784].forEach((note, index) => this.tone(note, .26, 'triangle', .17, index * .085));
      return;
    }
    if (CUES[kind]) this.tone(...CUES[kind]);
  }

  tone(freq, length, style, volume, delay = 0) {
    const start = this.audio.currentTime + delay;
    const oscillator = this.audio.createOscillator();
    const gain = this.audio.createGain();
    oscillator.type = style;
    oscillator.frequency.setValueAtTime(freq, start);
    oscillator.frequency.exponentialRampToValueAtTime(freq * .76, start + length);
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(volume * .24, start + .014);
    gain.gain.exponentialRampToValueAtTime(.001, start + length);
    oscillator.connect(gain).connect(this.audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length + .01);
  }

  dispose() {
    this.audio?.close().catch(() => {});
  }
}

function screenToField(camera, x, y) {
  return [
    (x - camera.width / 2) / camera.scale + camera.x,
    (y - camera.height / 2) / (camera.scale * FIELD_TILT) + camera.y,
  ];
}

function fieldToScreen(camera, x, y) {
  return [
    (x - camera.x) * camera.scale + camera.width / 2,
    (y - camera.y) * camera.scale * FIELD_TILT + camera.height / 2,
  ];
}

function approachCamera(camera, match, user, dt, frozen) {
  if (!camera.width || !camera.height || frozen) return;
  const restScale = Math.min((camera.width - 22) / (W + 12), (camera.height - 18) / ((H + 10) * FIELD_TILT));
  let scale = restScale;
  let x = W / 2;
  let y = H / 2;
  if (match.phase === 'live' && user && match.ball) {
    const ball = match.ball;
    const options = match.players.filter((p) => p.side === user.side && p !== user && p.role !== 'gk');
    let nearest = options.find((p) => p.id === ball.ownerId) || options.reduce((best, p) => {
      const score = Math.hypot(p.x - user.x, p.y - user.y) + (p.x - user.x) * match.attackDir * -.23;
      return score < best[0] ? [score, p] : best;
    }, [Infinity, user])[1];
    if (Math.hypot(nearest.x - user.x, nearest.y - user.y) > 40) nearest = user;
    const left = Math.min(user.x, ball.x, nearest.x);
    const right = Math.max(user.x, ball.x, nearest.x);
    const top = Math.min(user.y, ball.y, nearest.y);
    const bottom = Math.max(user.y, ball.y, nearest.y);
    const nearGoal = (ball.x - W / 2) * match.attackDir > 26;
    const width = Math.max(camera.width < 560 ? 56 : 63, right - left + 27);
    const height = Math.max(41, bottom - top + 23);
    scale = Math.max(restScale, Math.min((camera.width - 4) / width, (camera.height - 8) / (height * FIELD_TILT)));
    const halfWidth = camera.width / scale / 2;
    const halfHeight = camera.height / (scale * FIELD_TILT) / 2;
    const look = (nearGoal ? 9 : 4.5) * match.attackDir;
    x = clamp((left + right) / 2 + look, right - halfWidth + 7, left + halfWidth - 7);
    y = (top + bottom) / 2;
    x = halfWidth < W / 2 ? clamp(x, halfWidth - 6, W + 6 - halfWidth) : W / 2;
    y = halfHeight < H / 2 ? clamp(y, halfHeight - 4.2, H + 4.2 - halfHeight) : H / 2;
  }
  const rate = camera.scale ? 1 - Math.exp(-dt * (match.phase === 'live' ? 5.2 : 3.8)) : 1;
  camera.x += (x - camera.x) * rate;
  camera.y += (y - camera.y) * rate;
  camera.scale += (scale - camera.scale) * rate;
}

function drawField(ctx, texture) {
  ctx.fillStyle = '#173d30';
  ctx.fillRect(-6, -6, W + 12, H + 12);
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
  for (const x of [-2.25, W]) drawGoal(ctx, x);
}

function drawGoal(ctx, x) {
  const depth = 2.25;
  const y = H / 2 - 3.66;
  ctx.fillStyle = '#10342a';
  ctx.globalAlpha = .65;
  ctx.fillRect(x + .18, y + .42, depth, 7.4);
  ctx.fillStyle = '#d7e8d1';
  ctx.globalAlpha = .18;
  ctx.fillRect(x, y, depth, 7.32);
  ctx.strokeStyle = COLORS.white;
  ctx.lineWidth = .07;
  ctx.globalAlpha = .48;
  ctx.beginPath();
  for (let by = y + .45; by < y + 7.32; by += .45) {
    ctx.moveTo(x, by);
    ctx.lineTo(x + depth, by);
  }
  for (let bx = x + .45; bx < x + depth; bx += .45) {
    ctx.moveTo(bx, y);
    ctx.lineTo(bx, y + 7.32);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = .24;
  ctx.strokeRect(x, y, depth, 7.32);
}

function circle(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function pill(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawAthlete(ctx, camera, p, user, elapsed, shirt, controlled) {
  const [x, y] = fieldToScreen(camera, p.x, p.y);
  const r = clamp(camera.scale * 1.36, 4.6, 12.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = '#071d14a8';
  ctx.beginPath();
  ctx.ellipse(.44, .42, 1.02, .54, .23, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = controlled ? '#e2ff9d28' : '#f7fff01f';
  ctx.beginPath();
  ctx.ellipse(0, .3, 1.17, .72, 0, 0, Math.PI * 2);
  ctx.fill();
  if (controlled) {
    ctx.strokeStyle = COLORS.lime;
    ctx.lineWidth = .13;
    ctx.beginPath();
    ctx.ellipse(0, .3, 1.25, .79, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const heading = Number.isFinite(p.heading) ? p.heading : p.side === 'home' ? 0 : Math.PI;
  const speed = Math.min(1, Math.hypot(p.vx || 0, p.vy || 0) / 6);
  const step = Math.sin(elapsed / (134 - speed * 50) + p.number) * .28 * speed;
  const appearance = String(user?.appearance || '');
  const skinTone = controlled ? (['#dcb48a', '#b57c58', '#ecbf91'][Number(appearance)] || '#dcb48a') : ['#dcb48a', '#b57c58', '#8e5939', '#ecbf91'][(p.number || 0) % 4];
  ctx.rotate(heading + Math.PI / 2);
  ctx.lineCap = 'round';
  ctx.strokeStyle = p.role === 'gk' ? '#1b293c' : '#10201c';
  ctx.lineWidth = .31;
  ctx.beginPath();
  ctx.moveTo(-.30, .20);
  ctx.lineTo(-.35, .77 + step);
  ctx.moveTo(.30, .20);
  ctx.lineTo(.35, .77 - step);
  ctx.stroke();
  ctx.lineWidth = .23;
  ctx.strokeStyle = '#e9ecdf';
  ctx.beginPath();
  ctx.moveTo(-.35, .76 + step);
  ctx.lineTo(-.38, .90 + step);
  ctx.moveTo(.35, .76 - step);
  ctx.lineTo(.38, .90 - step);
  ctx.stroke();
  ctx.strokeStyle = '#13291f';
  ctx.lineWidth = .16;
  ctx.fillStyle = p.role === 'gk' ? (p.side === 'home' ? '#e1be56' : '#b0a7f0') : shirt;
  pill(ctx, -.68, -.42, 1.36, .94, .31);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.62)';
  ctx.lineWidth = .09;
  ctx.beginPath();
  ctx.moveTo(-.56, -.20);
  ctx.lineTo(-.47, -.33);
  ctx.moveTo(.56, -.20);
  ctx.lineTo(.47, -.33);
  ctx.stroke();
  circle(ctx, -.72, .12 + step / 2, .16, skinTone);
  circle(ctx, .72, .12 - step / 2, .16, skinTone);
  circle(ctx, 0, -.52, .33, '#13211e');
  circle(ctx, .01, -.57, .26, skinTone);
  ctx.restore();

  if (!controlled && r >= 6.6 && p.number) {
    const paleKit = p.side === 'away' && p.role !== 'gk';
    ctx.fillStyle = paleKit ? '#332c45' : '#ffffffde';
    ctx.font = '800 ' + Math.max(6, r * .79) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#001609';
    ctx.shadowBlur = paleKit ? 0 : 2;
    ctx.fillText(p.number, x, y + r * .10);
    ctx.shadowBlur = 0;
  }
  if (controlled) {
    const markerY = y - r - 6;
    ctx.fillStyle = COLORS.lime;
    ctx.beginPath();
    ctx.moveTo(x, markerY + 6);
    ctx.lineTo(x - 5.2, markerY - 1);
    ctx.lineTo(x + 5.2, markerY - 1);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBall(ctx, camera, ball, elapsed) {
  const [x, y] = fieldToScreen(camera, ball.x, ball.y);
  const trail = ball.trail || [];
  const radius = clamp(camera.scale * .53, 2.8, 5.4);
  if (!ball.ownerId && trail.length > 1) {
    for (let index = 1; index < trail.length; index++) {
      const [x1, y1] = fieldToScreen(camera, trail[index - 1].x, trail[index - 1].y);
      const [x2, y2] = fieldToScreen(camera, trail[index].x, trail[index].y);
      const alpha = 1 - index / (trail.length + 1);
      ctx.lineWidth = radius * .55 * alpha;
      ctx.strokeStyle = ball.kind === 'shot' ? 'rgba(252,237,157,' + alpha * .9 + ')' : 'rgba(255,255,214,' + alpha * .72 + ')';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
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
  circle(ctx, x + 1.7, y + 2.8, radius * 1.07, '#071c16aa');
  circle(ctx, x, y, radius, '#fcfae9');
  circle(ctx, x - radius * .04, y + radius * .14, radius * .32, '#333e33');
  const angle = ball.ownerId ? 0 : elapsed / 75;
  circle(ctx, x + Math.cos(angle) * radius * .68, y + Math.sin(angle) * radius * .65, radius * .16, '#455447');
}

function drawAim(ctx, camera, state, user, gesture) {
  if (!user || !gesture || gesture.distance < 6) return;
  const [startX, startY] = fieldToScreen(camera, user.x, user.y);
  const { dx, dy, power } = gesture;
  const norm = Math.hypot(dx, dy) || 1;
  const isShot = kickType(state, dx, dy, power) === 'shot';
  const length = 11 + power * 30;
  const [rawX, rawY] = fieldToScreen(camera, user.x + dx / norm * length, user.y + dy / norm * length);
  const rayX = rawX - startX;
  const rayY = rawY - startY;
  const limitX = rayX > 0 ? (camera.width - 6 - startX) / rayX : (6 - startX) / rayX;
  const limitY = rayY > 0 ? (camera.height - 6 - startY) / rayY : (6 - startY) / rayY;
  const visible = clamp(Math.min(1, rayX ? limitX : 1, rayY ? limitY : 1), 0, 1);
  const endX = startX + rayX * visible;
  const endY = startY + rayY * visible;
  const color = isShot ? '#ffe095' : COLORS.lime;
  const angle = Math.atan2(endY - startY, endX - startX);
  ctx.save();
  ctx.shadowColor = '#0b2414';
  ctx.shadowBlur = 6;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - 11 * Math.cos(angle - .50), endY - 11 * Math.sin(angle - .50));
  ctx.lineTo(endX - 11 * Math.cos(angle + .50), endY - 11 * Math.sin(angle + .50));
  ctx.closePath();
  ctx.fill();
  const barW = 48;
  const barX = clamp(startX + 13, 9, camera.width - barW - 9);
  const barY = clamp(startY - 28, 8, camera.height - 15);
  pill(ctx, barX, barY, barW, 6, 3);
  ctx.fillStyle = '#10281f';
  ctx.fill();
  pill(ctx, barX + 1, barY + 1, (barW - 2) * power, 4, 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.font = '800 10px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(isShot ? 'УДАР' : 'ПАС', barX, barY - 3);
  ctx.restore();
}

function paint(ctx, texture, camera, state, teams, user, gesture, target, elapsed, flash) {
  const { width, height, scale, dpr } = camera;
  if (!width || !height || !scale) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0c211a';
  ctx.fillRect(0, 0, width, height);
  const [originX, originY] = fieldToScreen(camera, 0, 0);
  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(scale, scale * FIELD_TILT);
  drawField(ctx, texture);
  ctx.restore();

  const active = state.players.find((p) => p.id === ACTIVE_ID);
  const players = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of players) {
    drawAthlete(ctx, camera, p, user, elapsed,
      p.side === 'home' ? teams.homeShirt : teams.awayShirt, p.id === ACTIVE_ID && state.onPitch);
  }
  if (state.ball && state.phase === 'live') drawBall(ctx, camera, state.ball, elapsed);
  if (active && state.phase === 'live') {
    // The target marker goes under the aim graphic so the held gesture stays legible.
    if (target && !gesture) {
      const [tx, ty] = fieldToScreen(camera, target.x, target.y);
      const [x, y] = fieldToScreen(camera, active.x, active.y);
      ctx.strokeStyle = '#d9ff76ba';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(tx, ty, 5 + Math.sin(elapsed / 120) * 1.1, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (gesture?.canKick && state.ball?.ownerId === ACTIVE_ID) drawAim(ctx, camera, state, active, gesture);
  }

  const vignette = ctx.createRadialGradient(width / 2, height / 2, height * .32, width / 2, height / 2, width * .67);
  vignette.addColorStop(0, '#00150a00');
  vignette.addColorStop(1, '#06181155');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  if (flash?.kind === 'goal' && elapsed - flash.at < 920) {
    ctx.strokeStyle = 'rgba(220,255,140,' + (1 - (elapsed - flash.at) / 920) * .65 + ')';
    ctx.lineWidth = 8;
    ctx.strokeRect(0, 0, width, height);
  }
}

const MARKUP = `
<section class="match-view" aria-label="Матч">
  <header class="match-toolbar">
    <button class="match-link" type="button" data-match="exit"><span aria-hidden="true">←</span> Карьера</button>
    <div class="match-competition" data-match="competition"></div>
    <button class="match-link match-audio" type="button" data-match="audio" aria-pressed="false">Звук выкл.</button>
  </header>
  <div class="match-scoreboard" aria-label="Счёт">
    <div class="match-team match-team-home">
      <span class="match-shirt" data-match="home-badge" aria-hidden="true"></span>
      <span><strong data-match="home-name"></strong><small>ДОМА</small></span>
    </div>
    <div class="match-score-box">
      <div class="match-score" data-match="score"></div>
      <div class="match-clock" data-match="clock"></div>
    </div>
    <div class="match-team match-team-away">
      <span><strong data-match="away-name"></strong><small>В ГОСТЯХ</small></span>
      <span class="match-shirt" data-match="away-badge" aria-hidden="true"></span>
    </div>
  </div>
  <div class="match-columns">
    <div class="match-field-card">
      <div class="match-field-header">
        <span class="match-live" data-match="status"></span>
        <span class="match-direction" data-match="direction"></span>
      </div>
      <div class="match-surface" data-match="surface">
        <canvas aria-label="Интерактивное футбольное поле" data-match="canvas"></canvas>
        <div class="match-field-flash" data-match="flash" hidden></div>
      </div>
      <div class="match-controls">
        <div class="match-player-readout">
          <span class="match-rating" data-match="rating">6.0</span>
          <div><strong data-match="player-name"></strong><small data-match="rating-label">ОЦЕНКА</small></div>
        </div>
        <button class="match-action" type="button" data-match="action"></button>
      </div>
    </div>
    <aside class="match-aside">
      <section class="match-note" aria-label="Ситуация на поле">
        <div class="match-note-kicker" data-match="note-kicker"></div>
        <h2 data-match="episode"></h2>
        <p data-match="hint"></p>
        <div class="match-notice" data-match="notice" hidden></div>
      </section>
      <section class="match-feed-panel" aria-label="События матча">
        <h2>Ход матча</h2>
        <ol class="match-feed" data-match="feed"></ol>
      </section>
    </aside>
  </div>
</section>`;

function gameStatus(match, ownsBall) {
  if (match.phase === 'fulltime') return ['Финальный свисток', 'Матч завершён', 'Итоги матча и оценка доступны в отчёте.'];
  if (match.phase === 'halftime') return ['Перерыв', 'Первый тайм окончен', 'После паузы команды меняются сторонами.'];
  if (match.phase === 'live') {
    return ['Вы на поле', ownsBall ? 'Мяч у вас' : 'Игра без мяча',
      ownsBall ? 'Коснитесь поля, чтобы повести мяч. Свайп от игрока задаёт направление и силу.' :
        'Коснитесь свободной зоны, чтобы открыться или перекрыть линию паса.'];
  }
  if (!match.onPitch) return ['Вы в запасе', 'Смотрите с бровки', 'Тренер решит, когда выпустить вас. Можно перейти к выходу или финальному свистку.'];
  return ['Матч идёт', 'Между эпизодами', 'Время ускорено. Камера приблизится, когда вы сможете повлиять на игру.'];
}

function updateFeed(feed, match) {
  const events = match.events.slice(-5).reverse();
  if (!events.length) {
    const placeholder = document.createElement('li');
    placeholder.className = 'match-feed-empty';
    placeholder.textContent = 'Первый свисток';
    feed.replaceChildren(placeholder);
    return;
  }
  feed.replaceChildren(...events.map(({ minute, type, text }) => {
    const li = document.createElement('li');
    const clock = document.createElement('time');
    const description = document.createElement('span');
    const category = MATCH_EVENTS[type];
    li.className = 'match-feed-item';
    if (category) li.dataset.event = type;
    clock.textContent = pos(minute) + '′';
    description.textContent = text;
    li.append(clock, description);
    return li;
  }));
}

export function mountMatchView(root, { match, clubs, player, onCheckpoint, onFinish, onExit, onComplete }) {
  root.innerHTML = MARKUP;
  const ownIsHome = match.clubId === (match.home?.id ?? match.home);
  const home = ownIsHome ? clubs?.own : clubs?.opp;
  const away = ownIsHome ? clubs?.opp : clubs?.own;
  const homeClub = home || match.home;
  const awayClub = away || match.away;
  const homeShirt = mainColor(homeClub, '#f0f3db');
  const awayShirt = safeColor(awayClub?.awayColor, '#f3edc6');
  const teams = { homeShirt, awayShirt };
  const lookup = (name) => element(root, '[data-match="' + name + '"]');
  const view = element(root, '.match-view');
  const canvas = lookup('canvas');
  const ctx = canvas.getContext('2d');
  const texture = ctx?.createPattern(turfTexture(), 'repeat');
  const audio = new MatchAudio();
  const camera = { x: W / 2, y: H / 2, scale: 0, width: 0, height: 0, dpr: 1 };
  const ui = {
    status: lookup('status'), score: lookup('score'), clock: lookup('clock'),
    direction: lookup('direction'), rating: lookup('rating'), ratingLabel: lookup('rating-label'),
    kicker: lookup('note-kicker'), episode: lookup('episode'), hint: lookup('hint'),
    notice: lookup('notice'), action: lookup('action'), feed: lookup('feed'), flash: lookup('flash'),
  };
  const now = () => performance.now();
  let flash = null;
  let target = null;
  let gesture = null;
  let raf = 0;
  let lastTime = now();
  let previousVisuals = '';
  let previousFeed = '';
  let activeAction = '';
  let completed = false;
  let disposed = false;

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    if (width <= 0 || height <= 0 || (width === camera.width && height === camera.height && dpr === camera.dpr)) return;
    Object.assign(camera, { width, height, dpr });
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    approachCamera(camera, match, activePlayer(), .18, false);
  }
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(canvas);
  window.addEventListener('resize', resize);

  setText(lookup('home-name'), homeClub?.name || homeClub?.label || 'Хозяева');
  setText(lookup('away-name'), awayClub?.name || awayClub?.label || 'Гости');
  setText(lookup('home-badge'), clubInitials(homeClub));
  setText(lookup('away-badge'), clubInitials(awayClub));
  lookup('home-badge').style.setProperty('--team-shirt', homeShirt);
  lookup('away-badge').style.setProperty('--team-shirt', awayShirt);
  setText(lookup('competition'), 'Северная лига' + (Number.isFinite(match.round) ? ' · Тур ' + (match.round + 1) : ''));
  setText(lookup('player-name'), player?.name || 'Ваш футболист');

  function activePlayer() {
    return match.players.find((p) => p.id === ACTIVE_ID);
  }

  function checkpoint() {
    onCheckpoint?.(match);
    if (match.phase === 'fulltime' && !completed) {
      completed = true;
      onComplete?.(match);
    }
  }

  function cue(kind) {
    audio.play(kind);
    if (MATCH_EVENTS[kind]) flash = { kind, at: now() };
  }
  const hooks = { checkpoint, cue };

  function updateUi(ts) {
    const ownsBall = match.ball?.ownerId === ACTIVE_ID;
    const matchOwns = match.players.find((line) => line.id === match.ball?.ownerId)?.side === (ownIsHome ? 'home' : 'away');
    const feedToken = [match.events.length, match.events.at(-1)?.text].join('\0');
    if (previousFeed !== feedToken) {
      previousFeed = feedToken;
      updateFeed(ui.feed, match);
    }
    const [phaseLabel, fallbackTitle, fallbackHint] = gameStatus(match, ownsBall);
    const active = match.phase === 'live';
    const status = active && ownsBall ? 'Мяч у вас' : phaseLabel;
    const title = active ? match.episode?.title || fallbackTitle : fallbackTitle;
    const hint = active && !ownsBall ? match.episode?.hint || fallbackHint : fallbackHint;
    const notice = active ? match.episode?.notice || '' : '';
    const action = match.phase === 'fulltime' ? 'report' :
      (match.phase === 'halftime' || match.phase === 'sim') ? 'skip' :
        (active && matchOwns && !ownsBall) ? 'request' : 'waiting';
    const alert = flash && ts - flash.at < 1130 ? MATCH_EVENTS[flash.kind] || '' : '';
    const minute = pos(match.minute) + '′';
    const rating = Number(match.rating || 6).toFixed(1);
    const scores = (match.homeScore || 0) + ' : ' + (match.awayScore || 0);
    const token = [status, title, hint, notice, action, alert, minute, rating, scores, match.attackDir, match.onPitch].join('\0');
    if (token === previousVisuals) return;
    previousVisuals = token;
    view.dataset.phase = match.phase;
    setText(ui.status, status);
    setText(ui.score, scores);
    setText(ui.clock, minute);
    setText(ui.rating, rating);
    setText(ui.ratingLabel, match.onPitch ? 'ОЦЕНКА' : 'В ЗАПАСЕ');
    setText(ui.direction, active ? (match.attackDir > 0 ? 'Атака вправо →' : '← Атака влево') : '');
    setText(ui.kicker, active ? 'ИГРОВОЙ ЭПИЗОД' : match.phase === 'fulltime' ? 'ФИНАЛ' : 'СОСТАВ');
    setText(ui.episode, title);
    setText(ui.hint, hint);
    setText(ui.notice, notice);
    ui.notice.hidden = !notice;
    setText(ui.flash, alert);
    ui.flash.hidden = !alert;
    ui.flash.dataset.kind = flash?.kind || '';
    activeAction = action;
    ui.action.disabled = action === 'waiting';
    setText(ui.action, {
      report: 'К отчёту →',
      skip: match.phase === 'halftime' ? 'Второй тайм →' : match.onPitch ? 'Следующий эпизод →' : 'К выходу или финалу →',
      request: 'Попросить пас',
      waiting: ownsBall ? 'Свайп для удара или паса' : 'Коснитесь поля',
    }[action]);
  }

  function frame(ts) {
    if (disposed) return;
    const dt = clamp((ts - lastTime) / 1000, 0, .066);
    lastTime = ts;
    if (!document.hidden && match.phase !== 'fulltime') {
      const aims = gesture?.canKick && match.ball?.ownerId === ACTIVE_ID;
      tickMatch(match, dt * (aims ? .27 : 1), hooks);
    }
    const active = activePlayer();
    approachCamera(camera, match, active, dt, Boolean(gesture));
    if (target && (ts - target.at > 4000 || match.phase !== 'live' || !active ||
      Math.hypot(active.x - target.x, active.y - target.y) < 1.15)) target = null;
    if (ctx) paint(ctx, texture, camera, match, teams, player, gesture, target, ts, flash);
    updateUi(ts);
    raf = requestAnimationFrame(frame);
  }

  function pointerPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    return { x, y, field: screenToField(camera, x, y) };
  }

  function beginPointer(event) {
    if (match.phase !== 'live' || event.button > 0 || gesture) return;
    const active = activePlayer();
    if (!active) return;
    const start = pointerPosition(event);
    const [px, py] = fieldToScreen(camera, active.x, active.y);
    const canKick = match.ball?.ownerId === ACTIVE_ID &&
      Math.hypot(start.x - px, start.y - py) <= (event.pointerType === 'touch' ? 45 : 30);
    gesture = { id: event.pointerId, start, distance: 0, dx: 0, dy: 0, power: 0, canKick };
    try { canvas.setPointerCapture(event.pointerId); } catch { /* Safari may have released a canceled touch. */ }
    event.preventDefault();
  }

  function trackPointer(event) {
    if (gesture?.id !== event.pointerId) return;
    const end = pointerPosition(event);
    const dx = end.field[0] - gesture.start.field[0];
    const dy = end.field[1] - gesture.start.field[1];
    const distance = Math.hypot(end.x - gesture.start.x, end.y - gesture.start.y);
    Object.assign(gesture, { dx, dy, distance, power: clamp(Math.hypot(dx, dy) / 24, .12, 1) });
    event.preventDefault();
  }

  function endPointer(event) {
    if (gesture?.id !== event.pointerId) return;
    trackPointer(event);
    const shot = gesture;
    gesture = null;
    if (match.phase !== 'live') return;
    if (shot.canKick && shot.distance >= 10 && match.ball?.ownerId === ACTIVE_ID) {
      if (kickBall(match, shot.dx, shot.dy, shot.power)) {
        target = null;
        checkpoint();
      }
      return;
    }
    if (shot.distance >= 14) return;
    const [x, y] = pointerPosition(event).field;
    const active = activePlayer();
    if (!active) return;
    if (movePlayer(match, x, y)) {
      target = { x: clamp(x, 1, W - 1), y: clamp(y, 1, H - 1), at: now() };
    }
  }

  function cancelPointer(event) {
    if (gesture?.id === event.pointerId) gesture = null;
  }

  function handleAction() {
    if (activeAction === 'report') onFinish?.(match);
    if (activeAction === 'skip') {
      skipMatchInterval(match, hooks);
      if (match.phase === 'live') flash = null;
    }
    if (activeAction === 'request' && requestPass(match)) checkpoint();
    updateUi(now());
  }

  function handleExit() {
    checkpoint();
    onExit?.();
  }

  function onVisibility() {
    if (document.hidden) checkpoint();
    lastTime = now();
  }

  const audioButton = lookup('audio');
  const exitButton = lookup('exit');
  function handleAudio() {
    const enabled = audio.toggle();
    audioButton.setAttribute('aria-pressed', String(enabled));
    setText(audioButton, enabled ? 'Звук вкл.' : 'Звук выкл.');
  }

  canvas.addEventListener('pointerdown', beginPointer, { passive: false });
  canvas.addEventListener('pointermove', trackPointer, { passive: false });
  canvas.addEventListener('pointerup', endPointer, { passive: false });
  canvas.addEventListener('pointercancel', cancelPointer);
  canvas.addEventListener('lostpointercapture', cancelPointer);
  ui.action.addEventListener('click', handleAction);
  exitButton.addEventListener('click', handleExit);
  audioButton.addEventListener('click', handleAudio);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', checkpoint);

  resize();
  updateUi(now());
  if (match.phase === 'fulltime') checkpoint();
  raf = requestAnimationFrame(frame);

  return () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    resizeObserver?.disconnect();
    canvas.removeEventListener('pointerdown', beginPointer);
    canvas.removeEventListener('pointermove', trackPointer);
    canvas.removeEventListener('pointerup', endPointer);
    canvas.removeEventListener('pointercancel', cancelPointer);
    canvas.removeEventListener('lostpointercapture', cancelPointer);
    ui.action.removeEventListener('click', handleAction);
    exitButton.removeEventListener('click', handleExit);
    audioButton.removeEventListener('click', handleAudio);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', checkpoint);
    audio.dispose();
  };
}
