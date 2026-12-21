import {
  W, H, ACTIVE_ID, tickMatch, requestPass, drivePlayer, kickAction, getKickTarget, pressPlayer, containPlayer, tacklePlayer,
  slidePlayer, feintPlayer, supportRun, setAutopilot, skipMatchInterval, choosePracticeStep, resetPracticeStep,
} from './match.js';
import { drawPlayerSprite, drawBallSprite } from './match-art.js';
import { MatchAudio } from './match-audio.js';

import { fieldToScreen, approachCamera, depth, projectTurf, radar } from './camera.js';
import { stadiumSurface, drawVenueLife, drawWeather } from './venue.js';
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

// Keep the club's usual away kit whenever its brightness separates the teams.
// A light or dark alternate is only needed when both official colours clash.
export function awayKit(home, awayClub) {
  function luma(hex) {
    const rgb = parseInt(hex.slice(1),16);
    return .2126*(rgb>>16) + .7152*((rgb>>8)&255) + .0722*(rgb&255);
  }
  const light = luma(home);
  return [awayClub?.awayColor,awayClub?.color,awayClub?.secondary].find(
    hex => /^#[0-9a-f]{6}$/i.test(hex) && Math.abs(light-luma(hex))>=82
  ) || (light<135?'#f7faff':'#102043');
}

function drawAthlete(ctx, camera, p, user, elapsed, shirt, controlled, windingUp, carriesBall) {
  const [x, y] = fieldToScreen(camera, p.x, p.y);
  const r = playerRadius(camera, controlled,p.y);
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
    pose:windingUp && !p.pose ? {kind:'plant',time:1,duration:1} : p.pose,
    controlled,carriesBall, athlete:p, profile:controlled ? user : null, ball:camera.ball, scale:camera.scale*depth(camera,p.y), tilt:camera.tilt, shadows:camera.shadows,
    sprinting:p.sprinting,bootStyle:controlled ? user?.bootStyle : null,
    foot:controlled ? user?.foot : 'right',
  });
}

function playerRadius(camera, controlled, y = camera.y) {
  return clamp(camera.scale * depth(camera,y) * (controlled ? 1.04 : .98), 5.2, controlled ? 32 : 30);
}

function drawControlMarker(ctx, camera, active) {
  const [x, y] = fieldToScreen(camera, active.x, active.y);
  const markerY = y - playerRadius(camera, true,active.y) * 3.5 - 6;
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
  const radius = clamp(camera.scale * depth(camera,ball.y) * .405, 5, 12.5);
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
    vx:ball.vx,vy:ball.vy,age:ball.age,speed:Math.hypot(ball.vx,ball.vy),spin: (ball.age||0)*Math.min(16,Math.hypot(ball.vx,ball.vy)*1.3), elapsed, kind: ball.kind,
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
    const angle = Math.atan2(direction[1] * camera.tilt, direction[0]);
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
    const r = playerRadius(camera, false,target.y);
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
        ctx.strokeText(name, tx, ty - r * 3.52 - 4, 130);
        ctx.fillText(name, tx, ty - r * 3.52 - 4, 130);
      }
    }
  }
  if (aim.kind === 'shot') {
    if(target?.height){
      const [gx,gy]=fieldToScreen(camera,target.x,target.y);
      const lift=target.height*camera.scale*.8;
      ctx.globalAlpha=1;
      ctx.lineWidth=2;ctx.strokeStyle='#142838';
      ctx.fillStyle=target.height>2.42?'#ff633a':'#e3ff79';
      ctx.beginPath();ctx.arc(gx,gy-lift,8,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.strokeStyle='#fff';
      ctx.beginPath();ctx.arc(gx,gy-lift,14,0,Math.PI*2);ctx.stroke();
    }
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
  ctx.ellipse(x, y, radius + Math.sin(elapsed / 220) * 2.5, (radius + Math.sin(elapsed / 220) * 2.5) * camera.tilt, 0, 0, Math.PI * 2);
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
  camera.ball = state.ball;
  projectTurf(ctx,stadium,camera);
  drawVenueLife(ctx,stadium,state,elapsed,(x,y)=>fieldToScreen(camera,x,y),camera,camera.prefs);
  const active = state.players.find((p) => p.id === ACTIVE_ID);
  if (state.practice && !state.practice.stageComplete && !state.practice.completed) {
    if(state.practice.gates){
      for(const gate of state.practice.gates.slice(state.practice.index+1)){
        const [x,y]=fieldToScreen(camera,gate.x,gate.y);
        ctx.strokeStyle='#fbc045ba';ctx.lineWidth=2.5;
        ctx.beginPath();ctx.ellipse(x,y,gate.radius*scale,gate.radius*scale*camera.tilt,0,0,Math.PI*2);ctx.stroke();
      }
    }
    if(!['penalty','free-kick'].includes(state.practice.id))drawSpot(ctx,camera,state.practice.target,elapsed);
  }
  const players = [...state.players].sort((a, b) => a.y - b.y);
  // Fade a foreground body only when it actually masks the carrier in projection.
  const focus = active && state.onPitch && state.phase==='live' ? fieldToScreen(camera,active.x,active.y) : null;
  const radius = focus ? playerRadius(camera,true,active.y) : 1;
  for (const p of players) {
    if (focus && p!==active && p.y>=active.y && p.y-active.y<6 && Math.abs(p.x-active.x)<3) {
      const [x,y]=fieldToScreen(camera,p.x,p.y);
      const separation=Math.hypot((x-focus[0])/radius,(y-focus[1])/(radius*2.35));
      ctx.globalAlpha=clamp(.24+separation*.59,.42,1);
    }
    drawAthlete(ctx, camera, p, user, elapsed,
      p.side === 'home' ? teams.homeShirt : teams.awayShirt,p.id===ACTIVE_ID && state.onPitch,
      p.id===ACTIVE_ID && aim?.kind==='shot', state.ball?.ownerId===p.id);
    ctx.globalAlpha=1;
  }
  if (state.ball && state.phase === 'live') drawBall(ctx, camera, state.ball, elapsed);
  if (active && state.phase === 'live') drawControlMarker(ctx, camera, active);
  if (active && state.phase === 'live' && (state.ball?.ownerId === ACTIVE_ID || aim?.held)) drawAim(ctx, camera, active, aim);

  drawWeather(ctx,stadium,elapsed,camera,camera.prefs);
  radar(ctx,camera,state,teams);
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
  <button class="match-quiet match-auto" type="button" data-match="autopilot" hidden>Взять управление</button>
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
    <p class="match-ground" data-match="ground"></p>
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
    <div class="match-modifier" data-match="modifier" hidden></div>
    <div class="match-actions" aria-label="Действия">
      <button class="match-control match-feint" data-control="skill" type="button">
        ${ICON.sprint}<strong>Финт</strong><small class="match-key">F</small>
      </button>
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
        <label class="match-setting">Игра соперника
          <select data-pref="difficulty">
            <option value="beginner">Новичок</option>
            <option value="amateur">Любитель</option>
            <option value="normal">Профессионал</option>
            <option value="world">Мировой класс</option>
            <option value="legend">Легенда</option>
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
          <label class="match-setting">Ведущая рука <select data-pref="hand"><option value="right">Правая</option><option value="left">Левая</option></select></label>
          <label class="match-setting">Стик <select data-pref="stickMode"><option value="fixed">Закреплён</option><option value="floating">Плавающий</option></select></label>
          <label class="match-setting">Стик ближе к центру <input type="range" min="0" max="75" step="1" data-pref="stickX"></label>
          <label class="match-setting">Стик выше <input type="range" min="0" max="85" step="1" data-pref="stickY"></label>
          <label class="match-setting">Видимость стика <input type="range" min="35" max="100" step="1" data-pref="stickOpacity"></label>
          <label class="match-setting">Мёртвая зона <input type="range" min="2" max="32" step="1" data-pref="deadZone"></label>
          <label class="match-setting">Размер стика <input type="range" min="75" max="125" step="5" data-pref="stickSize"></label>
          <label class="match-setting">Чувствительность <input type="range" min="65" max="140" step="5" data-pref="sensitivity"></label>
          <label class="match-setting">Кнопки ближе к центру <input type="range" min="0" max="40" step="4" data-pref="buttonsX"></label>
          <label class="match-setting">Кнопки выше <input type="range" min="0" max="48" step="4" data-pref="buttonsY"></label>
          <label class="match-setting">Видимость кнопок <input type="range" min="40" max="100" step="5" data-pref="buttonsOpacity"></label>
        </div>
      </details>
      <details class="match-control-settings">
        <summary>Камера и мини-карта</summary>
        <div class="match-settings-fields">
          <label class="match-setting">Камера <select data-pref="camera">
            <option value="dynamic">Динамическая</option><option value="broadcast">Трансляция</option>
            <option value="close">У футболиста</option><option value="tactical">Тактическая</option>
            <option value="classic">Аркадная</option></select></label>
          <label class="match-setting">Приближение <input type="range" min="75" max="145" step="5" data-pref="zoom"></label>
          <label class="match-setting">Мини-карта · 0 выключает <input type="range" min="0" max="100" step="5" data-pref="radar"></label>
        </div>
      </details>
      <details class="match-control-settings">
        <summary>Графика и звук</summary>
        <div class="match-settings-fields">
          <label class="match-setting">Качество <select data-pref="quality"><option value="high">Высокое</option><option value="standard">Обычное</option><option value="eco">Энергосбережение</option></select></label>
          <label class="match-setting">Зрители <select data-pref="crowd"><option value="full">Все трибуны</option><option value="low">Упрощённо</option><option value="off">Без публики</option></select></label>
          <label class="match-setting">Кадров в секунду <select data-pref="fps"><option value="60">До 60</option><option value="30">До 30</option></select></label>
          <label class="match-setting">Тени <input type="checkbox" data-pref="shadows"></label>
          <label class="match-setting">Звук стадиона <input type="range" min="0" max="100" step="5" data-pref="stadiumVolume"></label>
          <label class="match-setting">Эффекты <input type="range" min="0" max="100" step="5" data-pref="fxVolume"></label>
          <label class="match-setting">Музыка меню <input type="range" min="0" max="100" step="1" data-pref="musicVolume"></label>
        </div>
      </details>
      <details class="match-control-settings">
        <summary>Жесты и приёмы</summary>
        <p>Настройка «Игра соперника» меняет скорость принятия решений и время до отбора. Она действует только при ручном управлении в матче.</p>
        <p>Легко наклони стик для ведения. На краю ускоряйся. Перед пасом укажи направление. Кольцо под партнёром показывает адресата.</p>
        <p>Удерживай удар для силы. Сдвинь палец с кнопки вверх для переброса, влево для подкрутки, вправо для сильного удара, вниз для точного. Уведи палец на два диаметра, чтобы отменить действие.</p>
        <p>Нажми «Финт» для обводки, удерживай для защиты корпусом, потяни вверх для прокидывания, в сторону для ложного замаха. Без мяча удерживай «Пас мне» для стенки. В защите удерживай «Назад», чтобы перекрыть линию паса.</p>
        <p>На клавиатуре движение WASD или стрелками, пробел для паса или отбора, X для удара или прессинга, Z для паса на ход или сдерживания, C для подачи или подката, F для финта или забегания, Shift для ускорения.</p>
      </details>
      <p class="match-modal-guide">
        <span>Стиком смени адресата передачи. «В ноги» и «На ход» — разные команды. Удерживай удар для силы. Стик у края включает спринт, если он включён в настройках.</span>
        <span class="match-key">Клавиши WASD или стрелки, пробел, Z, X, C и Shift.</span>
      </p>
    </form>
  </dialog>
</section>`;

const CONTROL_KEYS = {
  KeyF:'skill', Space: 'pass', KeyZ: 'through', KeyX: 'shot', KeyC: 'cross', ShiftLeft: 'sprint', ShiftRight: 'sprint',
};
const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyS: [0, 1], ArrowDown: [0, 1], KeyD: [1, 0], ArrowRight: [1, 0],
};
const PREF_KEY = 'extra-time-match-prefs';
const CONTROL_RANGES = {
  musicVolume:[28,0,100],zoom:[100,75,145], radar:[84,0,100], deadZone:[12,2,32],stickOpacity:[88,35,100],stickX:[14,0,75],stickY:[14,0,85],stadiumVolume:[76,0,100],fxVolume:[90,0,100],
  stickSize: [100, 75, 125], sensitivity: [100, 65, 140],
  buttonsX: [0, 0, 40], buttonsY: [0, 0, 48], buttonsOpacity: [90, 40, 100],
};
const POWER_TIME = 680;
const HAPTICS = { kick: 12, receive: 8, tackle: 16, shoulder: 10, save: 19, goal: [24, 34, 30], whistle: 15 };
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
    active: match.phase === 'live' && !match.episode?.outcome && !match.practice?.completed && !match.practice?.stageComplete && !match.practice?.retry,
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
  const prefs = {camera:"dynamic",quality:"standard",shadows:true,crowd:"full",fps:"60",hand:"right",stickMode:"fixed",audio:true, vibration:true, autosprint:true, ...saved};
  prefs.difficulty = ({learn:'beginner',press:'legend'})[saved.difficulty] ??
    (['beginner','amateur','normal','world','legend'].includes(saved.difficulty) ? saved.difficulty : 'normal');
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
  const teams = match.teamStats ?? {};
  const home = teams.home ?? {};
  const away = teams.away ?? {};
  const versus = key => `${home[key] || 0} — ${away[key] || 0}`;
  const passing = row => `${row.passesCompleted || 0}/${row.passesAttempted || 0}`;
  const lines = [
    ['Команды · голы', versus('goals')],
    ['Удары', versus('shots')],
    ['В створ', versus('shotsOnTarget')],
    ['Точные пасы', `${passing(home)} — ${passing(away)}`],
    ['Отборы', versus('tackles')],
    ['Перехваты', versus('interceptions')],
    ['Сейвы', versus('saves')],
    ['Блоки', versus('blocks')],
    ['Угловые', versus('corners')],
    ['Твои минуты', match.minutesPlayed],
    ['Твои точные пасы', (match.stats.passes || 0) + '/' + (match.stats.passAttempts || 0)],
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
  const awayShirt = awayKit(homeShirt,awayClub);
  const teams = {homeClub,awayClub,homeShirt, awayShirt, venue:(homeClub?.strength ?? 65) >= 66 ? 'arena' : 'local'};
  const lookup = (name) => element(root, '[data-match="' + name + '"]');
  const view = element(root, '.match-view');
  const canvas = lookup('canvas');
  const ctx = canvas.getContext('2d', {alpha:false});
  const prefs = preferences();
  let stadium = ctx && stadiumSurface(teams,match,prefs);
  const audio = new MatchAudio();
  const venue=stadium?.venue;
  if (venue) setText(lookup('ground'),[venue.label, venue.attendance.toLocaleString('ru-RU')+' зрителей',
    ({clear:'Ясно',rain:'Дождь',cloudy:'Облачно',snow:'Снег'})[venue.weather],
    ({morning:'Утро',day:'День',evening:'Вечер',night:'Ночь'})[venue.light]].join(' · '));
  const camera = { x: W / 2, y: H / 2, scale: 0, width: 0, height: 0, dpr: 1 };
  const keyInputs = new Set();
  const controlButtons = Object.fromEntries([...root.querySelectorAll('[data-control]')].map(button => [button.dataset.control, button]));
  const holds = new Map();
  const cleanup = [];
  const ui = Object.fromEntries([
    'status', 'score', 'clock', 'direction', 'rating', 'episode', 'action', 'feed', 'flash', 'stats',
    'deck', 'intermission', 'intermission-label', 'intermission-title', 'drill', 'drill-title', 'drill-step',
    'drill-hint', 'drill-next', 'retry', 'panel', 'stick', 'knob', 'action-icon', 'action-label',
    'stamina', 'modal', 'audio', 'vibration', 'events', 'fullscreen', 'modal-title',
    'modifier','autopilot','autosprint','restart','replay','replay-title','replay-skip',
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
    const dpr = Math.min(prefs.quality==='eco'?1:2, window.devicePixelRatio || 1, Math.sqrt((prefs.quality==='high'?3300000:1800000) / Math.max(1, width * height)));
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
    const active = state.active && !match.autopilot && replay?.started == null;
    const canKick = state.own || Boolean(state.incoming);
    const currentAction = canKick ? 'pass' : state.teammate ? 'request' : 'tackle';
    const feedToken = [match.events.length, match.events.at(-1)?.text].join('\0');
    if (previousFeed !== feedToken && !ui.panel.hidden) {
      previousFeed = feedToken;
      updateFeed(ui.feed, match);
    }
    const teamValues = ['home','away'].flatMap(side => Object.values(match.teamStats?.[side] ?? {}));
    const statsToken = [match.minutesPlayed, ...(match.stats ? Object.values(match.stats) : []), ...teamValues].join('\0');
    if (previousStats !== statsToken && !ui.panel.hidden) {
      previousStats = statsToken;
      updateStats(ui.stats, match);
    }
    const status = practice ? 'Тренировка' : match.phase === 'fulltime' ? 'Матч завершён' :
      match.phase === 'halftime' ? 'Перерыв' : match.phase === 'live' ?
        (state.own ? 'Мяч у вас' : state.incoming ? 'Пас к вам' : 'Вы на поле') :
        match.onPitch ? 'Идёт матч' : match.sentOff != null ? 'Вы удалены' :
          match.selection.role === 'unavailable' ? 'Вы вне заявки' : 'Вы в запасе';
    const alert = flash && ts - flash.at < (flash.kind==='goal'?2500:1250) ?
      (flash.kind==='goal' && match.goals.length ? 'ГОЛ · '+match.goals.at(-1).minute+'′ '+match.goals.at(-1).scorerName : MATCH_EVENTS[flash.kind] || '') : '';
    const clock = practice ? '' : pos(match.minute) + '′';
    const rating = Number(match.rating || 6).toFixed(1);
    const score = (match.homeScore || 0) + ':' + (match.awayScore || 0);
    const entryHint = match.quick && match.episode?.elapsed < 3.4 && match.episodeCount === 1 && !match.episode?.controlled;
    const hasEvent = Boolean(match.episode?.notice || entryHint);
    const stamina = Math.round(match.stamina ?? 100);
    const episode = match.episode?.notice || (entryHint ? 'Откройся за спину крайнему защитнику' : '');
    const canDefend = state.opponent && !state.setPiece;
    const canSlide=canDefend && activePlayer() && Math.hypot(activePlayer().x-match.ball.x,activePlayer().y-match.ball.y)<=7;
    const token = [canSlide,match.autopilot,state.setPiece,status, score, clock, rating, active, match.phase, alert, match.attackDir, currentAction, canKick, canDefend,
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

    ui.autopilot.hidden = !['auto','full'].includes(match.mode) || match.phase!=='live' || !match.onPitch;
    setText(ui.autopilot,match.autopilot?'Взять управление':'Автоигра');
    ui.deck.hidden = !active;
    setText(controlButtons.through.querySelector('strong'),state.teammate?'На ход мне':'На ход');
    setText(controlButtons.cross.querySelector('strong'),canDefend?'Подкат':state.teammate?'Навес мне':'Навес');
    setText(controlButtons.skill.querySelector('strong'),canDefend?'Назад':state.teammate?'Рывок':'Финт');
    controlButtons.skill.hidden=Boolean(state.setPiece)||!(canDefend||state.teammate||state.own);
    updatePassIcon(currentAction);
    controlButtons.sprint.hidden = prefs.autosprint;
    controlButtons.through.hidden = !canKick && !state.teammate;
    controlButtons.contain.hidden = !canDefend;
    controlButtons.shot.hidden = !canKick;
    controlButtons.cross.hidden = !state.own && !state.teammate && !canSlide;
    controlButtons.press.hidden = !canDefend;
    const penalty=state.setPiece==='penalty'&&state.own;
    if(penalty)controlButtons.cross.hidden=controlButtons.through.hidden=true;
    const canUsePrimary = (canKick || state.teammate || canDefend)&&!penalty;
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
      if(practice.retry)ui.deck.hidden=true;
      const stages = practice.total || practice.passed?.length || 8;
      setText(ui['drill-step'], onPracticeStep ? 'ПЕРСОНАЛЬНАЯ ТРЕНИРОВКА' : practice.completed ? 'ТРЕНИРОВКА' : 'УПРАЖНЕНИЕ ' + (practice.step + 1) + ' / ' + stages);
      setText(ui['drill-title'], practice.completed ? 'Тренировка завершена' : practice.label || 'Управление футболистом');
      setText(ui['drill-hint'], practice.feedback || practice.instruction || '');
      ui['drill-next'].hidden = !(practice.stageComplete || practice.completed);
      setText(ui['drill-next'], onPracticeStep ? 'Завершить занятие' : practice.completed ? 'Вернуться в карьеру' : 'Дальше →');
    }
  }

  function updateDrive() {
    const active = !paused && !match.autopilot && replay?.started == null && !document.hidden && flags(match).active;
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
    ui.stick.style.transform='';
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
    ui.modifier.hidden=true;
    charge = null;
    queuedKick = null;
    const user = activePlayer();
    if (user) user.target = null;
    updateDrive();
  }

  function startHold(action, identity) {
    const state = flags(match);
    if (paused || match.autopilot || replay?.started != null || !state.active || holds.has(action)) return;
    const canKick = state.own || Boolean(state.incoming);
    const kind = action==='skill' ? (state.own?'feint':state.teammate?'run':state.opponent?'home':null) :
      action==='cross' && state.opponent?'slide':
      state.teammate && (action==='cross'||action==='through') ? 'request' :
      action === 'pass' && !canKick ? (state.teammate ? 'request' : state.opponent ? 'tackle' : null) :
      action === 'shot' && state.opponent ? 'press' : action;
    if(state.setPiece==='penalty'&&state.own&&kind!=='shot')return;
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
    ui.modifier.hidden=true;
    if(hold.cancel)return;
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
      if (requestPass(match, action==='pass' && now()-hold.at>360 ? 'return' : action)) checkpoint();
      return;
    }
    if (hold.kind==='feint') {
      feintPlayer(match,hold.modifier||(now()-hold.at>360?'shield':'cut'));return;
    }
    if (hold.kind==='run'||hold.kind==='home') {
      supportRun(match, hold.kind==='home'&&now()-hold.at>360?'cover':hold.kind);return;
    }
    if (hold.kind==='slide') {slidePlayer(match);return;}
    if (hold.kind === 'tackle' || hold.kind === 'press') {
      (hold.kind === 'tackle' ? tacklePlayer : pressPlayer)(match);
      return;
    }
    if (!state.own && !state.incoming) return;
    const power = actionPower(hold,now());
    const kind = hold.kind;
    const releaseDirection = inputDirection();
    const hasAim = Math.hypot(...releaseDirection) >= .16;
    const shot = { kind, power, modifier:hold.modifier, direction: hasAim ? releaseDirection : [0, 0], expires: now() + 225 };
    if (kickAction(match, shot.kind, ...shot.direction, shot.power,shot.modifier)) checkpoint();
    else if (state.own) queuedKick = shot;
  }

  function actionPower(hold,ts) {
    if (hold.kind === 'pass') return .34;
    if (hold.kind === 'through') return clamp(.5+(ts-hold.at)/POWER_TIME*.30,.50,.80);
    return clamp(.2+(ts-hold.at)/POWER_TIME*.8,.2,1);
  }

  let lastRender = 0;
  function frame(ts) {
    if (disposed) return;
    const targetInterval = 1000/(prefs.quality==='eco'?30:Number(prefs.fps)||60);
    if (ts-lastRender < targetInterval-1) { raf=requestAnimationFrame(frame);return; }
    lastRender = ts - Math.min(targetInterval/2,Math.max(0,ts-lastRender-targetInterval));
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
        else if (kickAction(match, shot.kind, ...shot.direction, shot.power,shot.modifier)) {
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
    const intent = [...holds.values()].find(v=>v.kind!=='sprint');
    if (intent) {
      const elapsed=ts-intent.at;
      const hint=intent.cancel?'Отмена':({curl:'Подкрутка',chip:'Переброс',power:'Силовой',precision:'На точность',push:'Прокинуть',fake:'Ложный замах'})[intent.modifier]||
        (intent.kind==='shot'?'↑ Переброс   ← Кручёный   ↓ Точный   → Сильный':
          elapsed>360?({feint:'Защита корпусом',home:'Закрыть пас',request:intent===holds.get('pass')?'Стенка':''})[intent.kind]:'');
      ui.modifier.hidden=!hint;
      if(hint)setText(ui.modifier,hint);
    }
    if (charge && !charge.cancel) {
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
    const dead=prefs.deadZone/100;
    const throttle = (capped < dead ? 0 : (capped - dead) / (1-dead)) ** (100 / prefs.sensitivity);
    const factor = capped ? throttle / capped : 0;
    stickVector = [x * factor, y * factor];
    ui.knob.style.transform = 'translate(' + (x * radius * .85) + 'px,' + (y * radius * .85) + 'px)';
    event.preventDefault();
  }

  listen(view, 'pointerdown', (event) => {
    if (ui.deck.hidden || event.target.closest('button,dialog,.match-panel') || match.autopilot) return;
    if (prefs.stickMode==='fixed' && !ui.stick.contains(event.target))return;
    if (prefs.stickMode==='floating' && (event.clientY<camera.height*.48 ||
      (prefs.hand==='left'?camera.width-event.clientX:event.clientX)>camera.width*.44))return;
    if (stickId !== null || event.button > 0 || paused || !flags(match).active) return;
    if(prefs.stickMode==='floating'){
      const b=ui.stick.getBoundingClientRect();
      ui.stick.style.transform='translate('+(event.clientX-b.left-b.width/2)+'px,'+(event.clientY-b.top-b.height/2)+'px)';
    }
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
      const held=holds.get(action);
      if(held?.id===event.pointerId){held.x=event.clientX;held.y=event.clientY;held.size=button.offsetWidth;}
      capture(button, event);
    }, { passive: false });
    listen(button, 'pointermove', (event)=>{
      const held=holds.get(action);
      if(!held || held.id!==event.pointerId)return;
      const dx=event.clientX-held.x, dy=event.clientY-held.y;
      const displacement=Math.hypot(dx,dy)/held.size;
      held.cancel=displacement>1.65;
      const vertical=Math.abs(dy)>Math.abs(dx);
      held.modifier=displacement<.36?null:held.kind==='shot'?
        (vertical?(dy<0?'chip':'precision'):(dx<0?'curl':'power')):
        held.kind==='feint'?(vertical&&dy<0?'push':'fake'):null;
    });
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
    match.difficulty = prefs.difficulty;
    view.style.setProperty('--stick-size', (prefs.stickSize / 100).toFixed(2));
    view.style.setProperty('--buttons-x', prefs.buttonsX + 'px');
    view.style.setProperty('--buttons-y', prefs.buttonsY + 'px');
    view.style.setProperty('--buttons-opacity', prefs.buttonsOpacity / 100);
    view.dataset.hand=prefs.hand;
    view.style.setProperty('--stick-opacity',prefs.stickOpacity/100);
    view.style.setProperty('--stick-x',prefs.stickX+'px');
    view.style.setProperty('--stick-y',prefs.stickY+'px');
    audio.setLevels?.(prefs,match.weather,stadium?.venue);
    for(const field of prefFields) {
      if(field.type==='checkbox')field.checked=Boolean(prefs[field.dataset.pref]);
      else if(field.value!==String(prefs[field.dataset.pref]))field.value=prefs[field.dataset.pref];
    }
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

  listen(ui.autopilot,'click',()=>{
    resetInputs();
    setAutopilot(match,!match.autopilot);
    checkpoint();updateUi(now());
  });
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
      prefs[field.dataset.pref] = field.type === 'checkbox' ? field.checked : field.type === 'range' ? Number(field.value) : field.value;
      if(['quality','crowd'].includes(field.dataset.pref)) {
        stadium=stadiumSurface(teams,match,prefs);resize();
      }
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

  if (prefs.audio && !audio.activate) {
    const armAudio = () => {
      if (prefs.audio && !audio.enabled) audio.toggle();
    };
    listen(view, 'pointerdown', armAudio, { once: true });
    listen(document, 'keydown', armAudio, { once: true });
  }
  refreshSettings();
  if(prefs.audio)audio.activate?.();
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
