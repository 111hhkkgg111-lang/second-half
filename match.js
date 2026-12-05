export const W = 105;
export const H = 68;
export const ACTIVE_ID = 'career-player';
const GOAL_TOP = H / 2 - 3.66;
const GOAL_BOTTOM = H / 2 + 3.66;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const opposite = side => side === 'home' ? 'away' : 'home';
const actor = (match, id) => match.players.find(player => player.id === id);
const skill = (match, key) => (match.player.skills?.[key] ?? 58) / 100;
const eventMinute = match => clamp(Math.floor(match.minute), 1, 90);
const scaledX = (dir, x) => dir > 0 ? x : W - x;
const nextRandom = match => {
  match.seed = (Math.imul(match.seed, 1664525) + 1013904223) >>> 0;
  return match.seed / 4294967296;
};

const ROLES = [
  ['gk', 'gk', 1], ['back', 'cb', 4], ['cover', 'cb', 5],
  ['mid', 'cm', 8], ['support', 'cm', 10],
  ['wing', 'rw', 7], ['far', 'rw', 11], ['striker', 'st', 9],
];
const ATTACK = [
  [5, 34], [39, 43], [42, 24], [61, 33], [69, 24], [69, 54], [78, 17], [82, 36],
];
const AGAINST = [
  [102.1, 34], [78, 45], [87, 30], [68, 28], [76, 23], [61, 50], [62, 18], [48, 34],
];
const DEFEND = [
  [4, 34], [28, 37], [23, 24], [48, 47], [46, 20], [40, 56], [41, 12], [52, 39],
];
const PRESS = [
  [100, 34], [66, 42], [67, 25], [42, 33], [48, 45], [44, 50], [42, 19], [27, 35],
];
const BUILD = [
  [5, 34], [25, 38], [23, 22], [39, 38], [43, 24], [37, 55], [41, 12], [53, 34],
];
const HIGH_PRESS = [
  [100, 34], [58, 49], [60, 25], [35, 34], [41, 50], [34, 57], [40, 16], [33, 42],
];
const MIDFIELD = [
  [5, 34], [23, 45], [22, 23], [37, 34], [40, 24], [45, 54], [46, 15], [52, 36],
];
const POSITION_SLOT = { rw: 'wing', st: 'striker', cm: 'mid', cb: 'back' };
const TITLES = {
  rw: ['Свободный фланг', 'Откройся у линии и реши, куда продолжить атаку.'],
  st: ['Рывок за спину', 'Подстройся под передачу и выбери угол удара.'],
  cm: ['Между линиями', 'Дай партнёру вариант паса и разверни атаку.'],
  cb: ['Выход из-под прессинга', 'Найди свободного полузащитника или переведи мяч на другой край.'],
  defend: ['Атака соперника', 'Закрой линию передачи или сблизься с игроком с мячом.'],
};
const STATS = [
  'goals', 'assists', 'shots', 'passAttempts', 'passes', 'chances', 'runs', 'tackles',
  'interceptions', 'losses', 'positionErrors',
];

function clubFor(match, side) {
  return side === 'home' ? match.home : match.away;
}

function fieldPlayers(match, side, coords, dir) {
  const club = clubFor(match, side);
  const used = new Set();
  return ROLES.map(([slot, position, number], index) => {
    const isUser = side === match.ownSide && match.onPitch && POSITION_SLOT[match.player.position] === slot;
    const replacement = match.substitutions?.[side]?.[slot];
    const person = replacement ?? club.roster?.find(candidate => candidate.position === position && !used.has(candidate.id));
    if (person) used.add(person.id);
    const x = scaledX(dir, coords[index][0]);
    const y = coords[index][1];
    return {
      id: isUser ? ACTIVE_ID : person?.id ?? side + '-' + slot,
      name: isUser ? match.player.name : person?.name ?? club.name,
      side, role: position === 'cb' ? 'def' : ({ cm: 'mid', rw: 'wing' })[position] ?? position,
      number: isUser ? match.player.number ?? number : number, slot,
      level: person?.level ?? club.strength, x, y, vx: 0, vy: 0,
      heading: dir > 0 ? 0 : Math.PI, anchorX: x, anchorY: y, target: null,
    };
  });
}

function formation(match, placement = 'sim') {
  const dir = match.attackDir;
  let own = MIDFIELD;
  let other = MIDFIELD;
  let otherDir = -dir;
  if (placement === 'attack') {
    own = ATTACK;
    other = AGAINST;
    otherDir = dir;
  }
  if (placement === 'defend') {
    own = DEFEND;
    other = PRESS;
    otherDir = dir;
  }
  if (placement === 'build') {
    own = BUILD;
    other = HIGH_PRESS;
    otherDir = dir;
  }
  match.players = [
    ...fieldPlayers(match, match.ownSide, own, dir),
    ...fieldPlayers(match, opposite(match.ownSide), other, otherDir),
  ];
  if (placement !== 'sim') {
    for (const player of match.players) {
      if (player.role === 'gk') continue;
      player.x = clamp(player.x + (nextRandom(match) - 0.5) * 5, 2, W - 2);
      player.y = clamp(player.y + (nextRandom(match) - 0.5) * 5, 3, H - 3);
      player.anchorX = player.x;
      player.anchorY = player.y;
    }
  }
}

function ballAt(x, y, ownerId = null) {
  return {
    x, y, vx: 0, vy: 0, ownerId, kind: 'settled', trail: [], flight: null,
    lastTouchId: ownerId, age: 0, trap: 0, ignoreId: null, ignoreTime: 0,
  };
}

export function createMatch({ home, away, clubId, player, selection, round = 1, season = 1, seed = Date.now(), fixtureId }) {
  const ownSide = clubId === home.id ? 'home' : 'away';
  const starting = selection.role === 'starter';
  const match = {
    home, away, clubId, player, selection, round, season, fixtureId,
    seed: Number(seed) >>> 0, ownSide, minute: 0, phase: 'sim', onPitch: starting, activeId: ACTIVE_ID,
    homeScore: 0, awayScore: 0, attackDir: ownSide === 'home' ? 1 : -1,
    minutesPlayed: 0, rating: 6.2, events: [], goals: [], players: [],
    stats: Object.fromEntries(STATS.map(stat => [stat, 0])), episode: null,
    ball: ballAt(W / 2, H / 2), episodeCount: 0, halfPlayed: false, halfTimer: 0,
    nextAttack: 6, nextEpisode: starting ? 10 : selection.entryMinute,
    entryMinute: starting ? 0 : selection.entryMinute, pendingCue: null, actions: [],
    substitutions: { home: {}, away: {} },
  };
  match.nextAttack += Math.floor(nextRandom(match) * 3);
  if (starting) match.nextEpisode += Math.floor(nextRandom(match) * 5);
  formation(match);
  addEvent(match, 'kickoff', 'Стартовый свисток', null, 0);
  return match;
}

function addEvent(match, type, text, side = null, minute = eventMinute(match)) {
  const event = { type, text, side, minute };
  match.events.push(event);
  return event;
}

function action(match, stat, delta, text, type = 'action') {
  match.stats[stat]++;
  match.rating = Math.round(clamp(match.rating + delta, 3.6, 10) * 100) / 100;
  if (text) {
    match.actions.unshift({ minute: eventMinute(match), text, type });
    addEvent(match, type, text, match.ownSide);
  }
}

function score(match, side, scorer, assist, hooks) {
  if (side === 'home') match.homeScore++;
  else match.awayScore++;
  match.goals.push({
    minute: eventMinute(match), clubId: clubFor(match, side).id,
    scorerId: scorer.id, scorerName: scorer.name,
    assistId: assist?.id ?? null, assistName: assist?.name ?? null,
  });
  const result = 'Гол! ' + scorer.name;
  addEvent(match, 'goal', result, side);
  if (scorer.id === ACTIVE_ID) action(match, 'goals', 0.88, 'Завершил атаку ударом в створ.');
  if (assist?.id === ACTIVE_ID) action(match, 'assists', 0.75, 'Вывел партнёра на голевой удар.');
  if (match.phase === 'live') endSoon(match, result, 'goal', 1.65);
  hooks.cue?.('goal');
  hooks.checkpoint?.(match);
}

function simulatedAttack(match, hooks) {
  const homeMomentum = (match.home.strength - match.away.strength) / 105 + 0.045;
  const side = nextRandom(match) < clamp(0.5 + homeMomentum, 0.23, 0.77) ? 'home' : 'away';
  const club = clubFor(match, side);
  const opponent = clubFor(match, opposite(side));
  const conversion = clamp(0.23 + (club.strength - opponent.strength) / 245, 0.12, 0.36);
  const roll = nextRandom(match);
  if (roll < conversion) {
    const candidates = match.players.filter(person => person.side === side && person.id !== ACTIVE_ID &&
      ['st', 'wing', 'mid'].includes(person.role));
    const scorer = candidates[Math.floor(nextRandom(match) * candidates.length)] ?? { id: club.id, name: club.name };
    const assists = candidates.filter(person => person.id !== scorer.id);
    const assist = nextRandom(match) < 0.72 ? assists[Math.floor(nextRandom(match) * assists.length)] : null;
    score(match, side, scorer, assist, hooks);
  } else if (roll < conversion + 0.32) {
    const description = roll < conversion + 0.13 ? 'Вратарь отражает удар' : 'Удар проходит рядом со штангой';
    addEvent(match, 'chance', club.name + ' · ' + description, side);
  } else if (roll < conversion + 0.43 && match.minute > 52) {
    const canReplace = side !== match.ownSide || match.player.position !== 'st';
    const current = match.players.find(person => person.side === side && person.slot === 'striker');
    const reserve = club.roster?.filter(person => person.position === 'st')[1];
    if (canReplace && reserve && !match.substitutions?.[side]?.striker) {
      match.substitutions ??= { home: {}, away: {} };
      match.substitutions[side].striker = reserve;
      formation(match);
      addEvent(match, 'substitution', reserve.name + ' меняет ' + current.name, side);
    }
  }
}

function updateMinutes(match) {
  match.minutesPlayed = match.onPitch ? clamp(Math.round(match.minute - match.entryMinute), 0, 90) : 0;
}

function isDefensiveEpisode(match) {
  const own = match.ownSide === 'home' ? match.homeScore : match.awayScore;
  const against = match.ownSide === 'home' ? match.awayScore : match.homeScore;
  if (match.player.position === 'cb') return own > against || match.episodeCount % 2 === 0;
  if (match.player.position === 'cm') return (match.minute > 72 && own > against) || match.episodeCount % 3 === 2;
  return false;
}

function startEpisode(match, hooks) {
  const defend = isDefensiveEpisode(match);
  const [baseTitle, hint] = TITLES[defend ? 'defend' : match.player.position] ?? TITLES.rw;
  const userSide = match.ownSide;
  const possessing = defend ? opposite(userSide) : userSide;
  const userOpens = !defend && match.player.position === 'cm' && match.episodeCount % 2 === 1;
  const builds = !defend && match.player.position === 'cb';
  formation(match, defend ? 'defend' : builds ? 'build' : 'attack');
  const user = actor(match, ACTIVE_ID);
  const ballOwner = builds ? user : match.players.find(player => player.side === possessing &&
    player.slot === (userOpens ? 'support' : 'mid'));
  if (userOpens) {
    user.x = scaledX(match.attackDir, 59);
    user.y = 36;
  }
  match.phase = 'live';
  match.episodeCount++;
  const ownGoals = match.ownSide === 'home' ? match.homeScore : match.awayScore;
  const opponentGoals = match.ownSide === 'home' ? match.awayScore : match.homeScore;
  const chasing = ownGoals < opponentGoals;
  let title = baseTitle;
  if (match.minute > 79 && defend && ownGoals > opponentGoals) title = 'Удержать преимущество';
  if (match.minute > 79 && !defend && chasing) title = 'Шанс сравнять счёт';
  const opponent = clubFor(match, opposite(userSide));
  const style = clubFor(match, userSide).style ?? '';
  const pressure = clamp((opponent.strength - 60) / 28 + (opponent.style === 'Высокий прессинг' ? 0.19 : 0), -0.5, 0.93);
  if (!defend && style === 'Быстрые фланги') {
    for (const winger of match.players.filter(player => player.side === userSide && player.role === 'wing')) {
      winger.y += winger.y > H / 2 ? 3 : -3;
      winger.anchorY = winger.y;
    }
  }
  match.episode = {
    title, hint, kind: defend ? 'defend' : 'attack', elapsed: 0, defending: defend, started: match.minute,
    notice: null, outcome: null, endDelay: 0, pressure, style,
    highRisk: chasing && match.minute > 72 || style === 'Быстрые контратаки',
    opponentHold: 0, callTimer: 0, aiDecision: defend ? 1.62 : 1.15, settledFor: 0, runRated: false,
    cornerTaken: false, lastPasser: null, controlled: false, release: 0, marked: false, type: 'live',
    trailTimer: 0,
  };
  match.nextEpisode = Math.floor(match.minute) + (match.selection.role === 'starter' ? 12 : 7) + Math.floor(nextRandom(match) * 3);
  match.ball = ballAt(ballOwner.x, ballOwner.y, ballOwner.id);
  if (ballOwner.id === ACTIVE_ID) match.episode.controlled = true;
  hooks.checkpoint?.(match);
}

function endSoon(match, notice, outcome, delay = 1.2) {
  Object.assign(match.episode, { notice, outcome, endDelay: delay });
}

function finishEpisode(match, hooks) {
  if (match.episode.defending && !match.episode.controlled && match.episode.marked) {
    action(match, 'positionErrors', -0.24, 'Оставил сопернику пространство перед штрафной.');
  }
  match.phase = 'sim';
  match.episode = null;
  match.ball = ballAt(W / 2, H / 2);
  formation(match);
  updateMinutes(match);
  hooks.checkpoint?.(match);
}

function stopForHalf(match, hooks) {
  match.minute = 45;
  match.phase = 'halftime';
  match.halfTimer = 1.9;
  addEvent(match, 'halftime', 'Перерыв', null, 45);
  updateMinutes(match);
  hooks.cue?.('whistle');
  hooks.checkpoint?.(match);
}

function startSecondHalf(match, hooks) {
  match.halfPlayed = true;
  match.phase = 'sim';
  match.attackDir *= -1;
  formation(match);
  addEvent(match, 'kickoff', 'Второй тайм', null, 46);
  hooks.checkpoint?.(match);
}

function fullTime(match, hooks) {
  match.minute = 90;
  match.phase = 'fulltime';
  updateMinutes(match);
  addEvent(match, 'fulltime', 'Финальный свисток', null, 90);
  hooks.cue?.('whistle');
  hooks.checkpoint?.(match);
}

function simulate(match, target, hooks) {
  while (match.phase === 'sim') {
    const remaining = !match.halfPlayed ? 45 : 90;
    const entry = match.onPitch ? Infinity : match.entryMinute;
    const episode = match.onPitch ? match.nextEpisode : Infinity;
    const stop = Math.min(remaining, entry, episode, match.nextAttack);
    if (stop > target) {
      match.minute = target;
      updateMinutes(match);
      return;
    }
    match.minute = Math.max(match.minute, stop);
    updateMinutes(match);
    if (stop === remaining) {
      if (remaining === 45) stopForHalf(match, hooks);
      else fullTime(match, hooks);
    } else if (stop === entry) {
      match.onPitch = true;
      const competitor = match.selection.competitor?.name;
      addEvent(match, 'substitution', match.player.name + ' выходит на поле' +
        (competitor ? ' вместо ' + competitor : ''), match.ownSide);
      startEpisode(match, hooks);
    } else if (stop === episode) {
      startEpisode(match, hooks);
    } else {
      match.nextAttack = Math.floor(match.minute) + 5 + Math.floor(nextRandom(match) * 7);
      simulatedAttack(match, hooks);
      hooks.checkpoint?.(match);
    }
  }
}

export function movePlayer(match, x, y) {
  const user = actor(match, ACTIVE_ID);
  if (!user || match.phase !== 'live' || match.episode.outcome) return false;
  user.target = { x: clamp(x, 1, W - 1), y: clamp(y, 1, H - 1) };
  user.targetStart = { x: user.x, y: user.y };
  return true;
}

export function requestPass(match) {
  if (match.phase !== 'live' || match.episode.outcome) return false;
  const owner = actor(match, match.ball.ownerId);
  if (!owner || owner.side !== match.ownSide || owner.id === ACTIVE_ID) return false;
  match.episode.callTimer = 2.4;
  match.episode.aiDecision = Math.min(match.episode.aiDecision, 0.12);
  match.pendingCue = 'call';
  return true;
}

function relativeX(match, x) {
  return scaledX(match.attackDir, x);
}

function attackFor(match, side) {
  return side === match.ownSide ? match.attackDir : -match.attackDir;
}

function aimAtGoal(player, dir, dx, dy) {
  if (dx * dir <= 0.04) return Infinity;
  return player.y + dy * ((dir > 0 ? W : 0) - player.x) / dx;
}

export function kickType(match, dx, dy, power) {
  const user = actor(match, ACTIVE_ID);
  const magnitude = Math.hypot(dx, dy);
  if (!user || magnitude < 0.01) return 'pass';
  const aim = aimAtGoal(user, match.attackDir, dx / magnitude, dy / magnitude);
  const depth = relativeX(match, user.x);
  return depth > 65 && power > (depth > 89 ? 0.27 : 0.43) &&
    Math.abs(aim - H / 2) < 14 ? 'shot' : 'pass';
}

function consideredOffside(match, passer) {
  const dir = attackFor(match, passer.side);
  const depth = x => scaledX(dir, x);
  const defenders = match.players.filter(player => player.side !== passer.side)
    .map(player => depth(player.x)).sort((a, b) => b - a);
  const line = Math.max(defenders[1] ?? W, depth(match.ball.x), W / 2);
  return match.players.filter(player => player.side === passer.side && player.id !== passer.id &&
    depth(player.x) > line + 0.22).map(player => player.id);
}

function playerKick(match, passer, dx, dy, speed, kind, targetId = null, applyOffside = true) {
  const ball = match.ball;
  const previous = match.episode.lastPasser;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const previousPasser = previous?.to === passer.id && match.episode.elapsed - previous.time < 8
    ? previous.from : null;
  if (length < 0.01) return;
  ball.flight = {
    from: passer.id, side: passer.side, kind, targetId, originX: passer.x, originY: passer.y,
    assistId: previousPasser, offside: applyOffside ? consideredOffside(match, passer) : [],
  };
  Object.assign(ball, {
    x: passer.x + Math.cos(angle) * 0.7, y: passer.y + Math.sin(angle) * 0.7,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ownerId: null,
    kind, lastTouchId: passer.id, trail: [], age: 0, trap: 0, ignoreId: passer.id, ignoreTime: 0.24,
  });
  if (kind === 'shot' && previousPasser === ACTIVE_ID && !previous?.chance) {
    previous.chance = true;
    action(match, 'chances', 0.24, 'Вывел партнёра на удар между защитниками.');
  }
  passer.heading = angle;
  passer.slow = 0.14;
  match.pendingCue = 'kick';
}

export function kickBall(match, dx, dy, power) {
  if (match.phase !== 'live' || match.episode.outcome || match.ball.ownerId !== ACTIVE_ID ||
      match.ball.trap > 0.12 || Math.hypot(dx, dy) < 0.01) return false;
  const user = actor(match, ACTIVE_ID);
  const kind = kickType(match, dx, dy, power);
  const technique = skill(match, kind === 'shot' ? 'shooting' : 'passing');
  const angle = Math.atan2(dy, dx);
  const bodyAngle = Math.abs(Math.atan2(Math.sin(angle - user.heading), Math.cos(angle - user.heading)));
  const pressureDistance = Math.min(...match.players.filter(player => player.side !== user.side)
    .map(player => distance(player, user)));
  const pressure = clamp((5 - pressureDistance) / 5, 0, 1);
  const footSide = Math.sin(angle - user.heading) * (match.player.foot === 'left' ? -1 : 1);
  const weakFoot = Math.max(0, -footSide) * (1 - skill(match, 'weakFoot'));
  const mobility = Math.hypot(user.vx, user.vy) / 9;
  const error = (1 - technique) * (0.03 + pressure * 0.22 + bodyAngle * 0.025 + mobility * 0.045) + weakFoot * 0.03;
  const adjustedAngle = angle + (nextRandom(match) * 2 - 1) * error;
  const force = clamp(power, 0.04, 1);
  const velocity = kind === 'shot' ? 21 + force * 25 + technique * 5 : 6 + force * 30 + technique * 3;
  user.target = null;
  action(match, kind === 'shot' ? 'shots' : 'passAttempts', 0, null);
  playerKick(match, user, Math.cos(adjustedAngle), Math.sin(adjustedAngle), velocity, kind);
  return true;
}

function laneClearance(match, passer, target) {
  const dx = target.x - passer.x;
  const dy = target.y - passer.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 0.1) return 0;
  let gap = Infinity;
  for (const opponent of match.players) {
    if (opponent.side === passer.side) continue;
    const projected = clamp(((opponent.x - passer.x) * dx + (opponent.y - passer.y) * dy) / lengthSquared, 0, 1);
    gap = Math.min(gap, Math.hypot(opponent.x - passer.x - projected * dx, opponent.y - passer.y - projected * dy));
  }
  return gap;
}

function passOptions(match, passer) {
  const side = passer.side;
  const dir = attackFor(match, side);
  const offside = consideredOffside(match, passer);
  return match.players.filter(player => player.id !== passer.id && player.side === side &&
    player.role !== 'gk' && distance(passer, player) < 40 && distance(passer, player) > 4)
    .map(player => {
      const advance = (player.x - passer.x) * dir;
      const gap = laneClearance(match, passer, player);
      const movingUser = player.id === ACTIVE_ID && player.target;
      const callBonus = player.id === ACTIVE_ID && match.episode.callTimer > 0 ? 6.5 : 0;
      const teammateBonus = movingUser ? 2.3 : 0;
      const returnBonus = movingUser && match.episode.lastPasser?.from === ACTIVE_ID ? 2.6 : 0;
      const verticalCounter = match.episode.defending && player.side !== match.ownSide && player.role === 'st';
      const risk = match.episode.highRisk ? 0.15 : 0;
      const runBias = verticalCounter ? 4 : 0;
      const style = player.side === match.ownSide ? match.episode.style : clubFor(match, player.side).style;
      const wingBias = player.role === 'wing' && style === 'Быстрые фланги' ? 1.25 : 0;
      const centerBias = player.role === 'mid' && style === 'Игра через центр' ? 1.25 : 0;
      return {
        player, gap, offside: offside.includes(player.id),
        value: Math.min(gap, 4) * 2.1 + advance * (0.21 + risk) - distance(player, passer) * 0.055 +
          callBonus + teammateBonus + returnBonus + wingBias + centerBias + runBias - (offside.includes(player.id) ? 16 : 0),
      };
    }).sort((a, b) => b.value - a.value);
}

function leadPass(match, passer, receiver) {
  const gap = distance(passer, receiver);
  const pace = clamp(14 + gap * 0.61, 15, 36);
  const drag = -Math.log(0.62);
  const prediction = { x: receiver.x, y: receiver.y };
  for (let iteration = 0; iteration < 3; iteration++) {
    const travel = -Math.log(Math.max(0.29, 1 - distance(passer, prediction) * drag / pace)) / drag;
    prediction.x = clamp(receiver.x + receiver.vx * travel, 1, W - 1);
    prediction.y = clamp(receiver.y + receiver.vy * travel, 1, H - 1);
    if (receiver.target && distance(receiver, receiver.target) < Math.hypot(receiver.vx, receiver.vy) * travel) {
      prediction.x = receiver.target.x;
      prediction.y = receiver.target.y;
    }
  }
  playerKick(match, passer, prediction.x - passer.x, prediction.y - passer.y, pace, 'pass', receiver.id);
}

function automatedKick(match, owner) {
  const e = match.episode;
  if (e.cornerFor === owner.id) {
    const striker = match.players.find(player => player.side === owner.side && player.slot === 'striker');
    const user = actor(match, ACTIVE_ID);
    const target = e.callTimer > 0 && distance(user, owner) < 36 && laneClearance(match, owner, user) > 2
      ? user : striker;
    e.cornerFor = null;
    const dx = target.x + target.vx * 0.46 - owner.x;
    const dy = target.y + target.vy * 0.46 - owner.y;
    playerKick(match, owner, dx, dy, 34, 'pass', target.id, false);
    return;
  }
  const own = owner.side === match.ownSide;
  const dir = attackFor(match, owner.side);
  const goalX = dir > 0 ? W : 0;
  const depth = scaledX(dir, owner.x);
  const goalDistance = Math.hypot(goalX - owner.x, H / 2 - owner.y);
  const keeper = match.players.find(player => player.side !== owner.side && player.role === 'gk');
  const canShoot = depth > 77 && goalDistance < 27 && Math.abs(owner.y - H / 2) < 16;
  const toward = keeper && keeper.y >= H / 2 ? -1 : 1;
  const targetGoal = { x: goalX, y: H / 2 + toward * (2.1 + nextRandom(match)) };
  const clearShot = canShoot && laneClearance(match, owner, {
    x: goalX - dir * 6,
    y: owner.y + (targetGoal.y - owner.y) * Math.max(0, (goalDistance - 6) / goalDistance),
  }) > 1.25;
  const options = passOptions(match, owner);
  const best = options[0];
  const human = actor(match, ACTIVE_ID);
  const humanOption = options.find(option => option.player.id === ACTIVE_ID);
  const protection = e.elapsed < 3.25 && own && !e.controlled;
  if (protection && humanOption && !humanOption.offside && humanOption.gap > 1.25 && e.callTimer > 0) {
    leadPass(match, owner, human);
    return;
  }
  if (clearShot && (!protection || goalDistance < 9)) {
    playerKick(match, owner, goalX - owner.x, targetGoal.y - owner.y, 31 + nextRandom(match) * 13, 'shot');
    return;
  }
  if (best && !best.offside && best.gap > 1.05 && (!protection || best.player.id === ACTIVE_ID)) {
    leadPass(match, owner, best.player);
    return;
  }
  if (canShoot && e.elapsed > 5.2) {
    playerKick(match, owner, goalX - owner.x, targetGoal.y - owner.y, 35, 'shot');
  }
}

function desiredForKeeper(match, player, owner) {
  const goalX = attackFor(match, player.side) > 0 ? 0 : W;
  const dir = goalX === 0 ? 1 : -1;
  const ball = match.ball;
  const depth = Math.abs(ball.x - goalX);
  const approaching = Math.abs(ball.vx) > 0.5 && ball.vx * dir < 0;
  const projectedY = approaching ? ball.y + ball.vy * (goalX - ball.x) / ball.vx : ball.y;
  const influence = approaching ? 0.68 : 0.31;
  const advance = depth < 25 ? clamp(1.7 + (24 - depth) * 0.18, 1.7, 5) : 1.7;
  const desiredY = H / 2 + clamp((projectedY - H / 2) * influence, -3.2, 3.2);
  return owner?.side === player.side && owner.role !== 'gk'
    ? { x: goalX + dir * 3.5, y: H / 2 }
    : { x: goalX + dir * advance, y: desiredY };
}

function desiredForField(match, player, owner, challenger, rivalChallenger) {
  const ball = match.ball;
  const dir = attackFor(match, player.side);
  const e = match.episode;
  if (player.id === ACTIVE_ID) return player.target ?? player;
  if (player.role === 'gk') return desiredForKeeper(match, player, owner);
  if (player.id === e.cornerFor) return player;
  const coveringCenter = !e.controlled && e.kind === 'attack' && match.player.position === 'rw' &&
    player.side !== match.ownSide && player.slot === 'back' && e.elapsed < 2;
  if (coveringCenter) {
    return { x: player.anchorX - dir * 1.1, y: player.anchorY + (H / 2 - player.anchorY) * 0.55 };
  }
  if (player.id === ball.ownerId) {
    const targetDepth = (player.side === match.ownSide && !e.controlled) ? 72 : 93;
    const goingForward = (scaledX(dir, player.x) < targetDepth);
    return { x: player.x + (goingForward ? dir * 8 : 0), y: player.y + (H / 2 - player.y) * 0.28 };
  }
  if (!owner && player.id === challenger?.id) {
    return { x: ball.x + ball.vx * 0.20, y: ball.y + ball.vy * 0.20 };
  }
  if (!owner && player.id === rivalChallenger?.id) {
    return { x: ball.x + ball.vx * 0.11, y: ball.y + ball.vy * 0.11 };
  }
  if (owner?.side === player.side && scaledX(dir, ball.x) > 56) {
    const userWithBall = owner.id === ACTIVE_ID;
    const centerBias = ball.y > H / 2 ? 1 : -1;
    const line = Math.max(scaledX(dir, ball.x), match.players.filter(other => other.side !== player.side)
      .map(other => scaledX(dir, other.x)).sort((a, b) => b - a)[1]);
    if (player.slot === 'striker') return {
      x: scaledX(dir, Math.min(line - 0.9, 94)),
      y: H / 2 + centerBias * (userWithBall ? 1.8 : -2.6),
    };
    if (player.slot === 'support') return {
      x: scaledX(dir, clamp(scaledX(dir, ball.x) - (userWithBall ? 9 : 1), 56, Math.min(line - 2, 80))),
      y: H / 2 - centerBias * 7.5,
    };
    if (player.slot === 'wing' || player.slot === 'far') return {
      x: scaledX(dir, clamp(scaledX(dir, ball.x) + 10, 64, line - 2)),
      y: player.anchorY > H / 2 ? 56 : 13,
    };
  }
  if (owner && owner.side !== player.side && (player.id === challenger?.id || player.id === rivalChallenger?.id)) {
    if (e.elapsed < 2.8 && e.kind === 'attack' && player.slot === 'back' && !e.controlled) {
      return { x: player.anchorX - dir * 1.5, y: player.anchorY + (H / 2 - player.anchorY) * 0.55 };
    }
    const lag = player.id === rivalChallenger?.id ? 4.5 : 1.4;
    return {
      x: owner.x + owner.vx * 0.22 - dir * lag,
      y: owner.y + owner.vy * 0.24 + (player.id === rivalChallenger?.id ? (player.y < owner.y ? -3.8 : 3.8) : 0),
    };
  }
  const teammateWobble = Math.sin(e.elapsed * 1.3 + player.number) * 1.3;
  const serveDistance = (ball.x - player.anchorX) * (player.role === 'def' ? 0.13 : 0.26);
  return {
    x: player.anchorX + clamp(serveDistance, -13, 16) + teammateWobble,
    y: clamp(player.anchorY + (ball.y - H / 2) * (player.role === 'def' ? 0.34 : 0.27), 3, H - 3),
  };
}

function moveActors(match, dt, hooks) {
  const e = match.episode;
  const ball = match.ball;
  const owner = actor(match, ball.ownerId);
  const ownField = match.players.filter(player => player.id !== ACTIVE_ID && player.role !== 'gk');
  const near = [...ownField].sort((a, b) => distance(a, ball) - distance(b, ball));
  const challenger = near.find(player => owner ? player.side !== owner.side :
    !ball.flight || player.side === ball.flight.side);
  const intended = !owner && actor(match, ball.flight?.targetId);
  const target = intended && intended.id !== ACTIVE_ID ? intended : challenger;
  const rivalChallenger = near.find(player => player.id !== target?.id &&
    (owner ? player.side !== owner.side : player.side !== target?.side));
  for (const player of match.players) {
    const isUser = player.id === ACTIVE_ID;
    const desired = desiredForField(match, player, owner, target, rivalChallenger);
    const dx = desired.x - player.x;
    const dy = desired.y - player.y;
    const gap = Math.hypot(dx, dy);
    const fatigue = (match.player.fatigue ?? 0) / 100;
    const stamina = skill(match, 'stamina');
    const dueToMinutes = clamp((match.minutesPlayed - 40) / 70, 0, 1) * (1 - stamina);
    const fresh = 1 - fatigue * 0.28 - dueToMinutes * 0.33;
    const basePace = 6.5 + skill(match, 'pace') * 5.0;
    const dribblePace = 0.72 + skill(match, 'control') * 0.16;
    const pressing = match.ownSide === player.side ? 0 : e.pressure;
    let speed = isUser ? basePace * fresh : player.role === 'gk' ? 3.75 + pressing * 0.75
      : clamp(6.75 + pressing + ((player.level ?? 60) - 60) / 75, 5.6, 8.1);
    if (owner?.id === player.id) speed *= isUser ? dribblePace : 0.66;
    if (e.recovering?.[player.id] > 0) {
      speed *= 0.46;
      e.recovering[player.id] -= dt;
    }
    if ((player.slow ?? 0) > 0) {
      speed *= 0.55;
      player.slow -= dt;
    }
    const wanted = gap > 0.06 ? Math.min(speed, gap / dt) : 0;
    const easing = Math.min(1, dt * (isUser ? 14 : 9));
    player.vx += ((gap ? dx / gap * wanted : 0) - player.vx) * easing;
    player.vy += ((gap ? dy / gap * wanted : 0) - player.vy) * easing;
    if (Math.hypot(player.vx, player.vy) > 0.5) player.heading = Math.atan2(player.vy, player.vx);
    player.x = clamp(player.x + player.vx * dt, 0.5, W - 0.5);
    player.y = clamp(player.y + player.vy * dt, 0.55, H - 0.55);
    if (isUser && player.target && gap < 0.25) player.target = null;
    if (isUser && player.targetStart && owner?.side === match.ownSide && owner.id !== ACTIVE_ID &&
        !e.runRated && distance(player, player.targetStart) > 5 &&
        distance(player, owner) < 35 && laneClearance(match, owner, player) > 2.0) {
      e.runRated = true;
      action(match, 'runs', 0.16, match.player.position === 'rw'
        ? 'Открылся у боковой и предложил передачу на ход.'
        : 'Освободился от опеки и дал партнёру вариант паса.');
    }
  }
  if (owner) tryTackle(match, owner, hooks, dt);
}

function tryTackle(match, owner, hooks, dt) {
  const ball = match.ball;
  if (owner.role === 'gk' || ball.age < 0.41) return;
  const e = match.episode;
  const defenders = match.players.filter(player => player.side !== owner.side && player.role !== 'gk');
  const tackler = defenders.reduce((nearest, player) => !nearest || distance(owner, player) < distance(owner, nearest)
    ? player : nearest, null);
  if (!tackler) return;
  const human = tackler.id === ACTIVE_ID;
  const defending = skill(match, 'defense');
  const tackleDistance = human ? 1.55 + defending * 0.65 : 1.24;
  if (distance(tackler, owner) > tackleDistance) {
    e.tackleTime = 0;
    return;
  }
  if (e.lastTackler !== tackler.id) {
    e.lastTackler = tackler.id;
    e.tackleTime = 0;
  }
  const pace = Math.hypot(owner.vx, owner.vy);
  const approach = Math.cos(tackler.heading - Math.atan2(owner.y - tackler.y, owner.x - tackler.x));
  if (human && approach < -0.5 && distance(tackler, owner) > 1.15) return;
  e.tackleTime += dt;
  const control = owner.id === ACTIVE_ID ? skill(match, 'control') : 0.5;
  if (e.tackleTime < (human ? 0.1 : 0.19) + control * 0.18 + pace * 0.014) return;
  e.tackleTime = 0;
  receiveBall(match, tackler, hooks, 'tackle');
  e.recovering ??= {};
  e.recovering[owner.id] = 0.55;
  if (human) {
    action(match, 'tackles', 0.34 + (match.player.position === 'cb' ? 0.16 : 0),
      'Отобрал мяч до входа соперника в штрафную.', 'recovery');
    e.marked = false;
  }
  if (owner.id === ACTIVE_ID) {
    action(match, 'losses', -0.26, 'Потерял мяч под давлением. Можно вернуть его в отборе.', 'loss');
    e.notice = 'Потеря · попробуй вернуть мяч';
    e.noticeUntil = e.elapsed + 1.65;
  }
  hooks.cue?.('tackle');
}

function receiveBall(match, player, hooks, type = 'receive') {
  const ball = match.ball;
  const e = match.episode;
  const flight = ball.flight;
  const oldOwner = actor(match, ball.ownerId);
  const pass = flight?.kind === 'pass' && flight.from !== player.id;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (flight && flight.side === player.side && flight.offside.includes(player.id)) {
    if (player.id === ACTIVE_ID) action(match, 'positionErrors', -0.22, 'Ушёл за линию обороны слишком рано.');
    if (flight.from === ACTIVE_ID) action(match, 'losses', -0.15, 'Партнёр получил передачу в офсайде.', 'loss');
    addEvent(match, 'offside', 'Вне игры · ' + player.name, player.side);
    endSoon(match, 'Вне игры', 'offside');
    hooks.cue?.('offside');
    hooks.checkpoint?.(match);
    return;
  }
  const sameSide = flight?.side === player.side;
  if (pass && sameSide) {
    e.lastPasser = { from: flight.from, to: player.id, time: e.elapsed, chance: false };
    if (flight.from === ACTIVE_ID) {
      const advance = (player.x - flight.originX) * match.attackDir;
      const fromDefense = match.player.position === 'cb' && relativeX(match, flight.originX) < 40 && advance > 10;
      let feedback = advance > 8 ? 'Продвинул атаку передачей между линиями.' : null;
      if (fromDefense) feedback = 'Вывел команду из-под прессинга точной передачей из обороны.';
      action(match, 'passes', fromDefense ? 0.23 : match.player.position === 'cm' ? 0.12 : 0.08, feedback);
      if (advance > 11 && relativeX(match, player.x) > 75 &&
          match.players.some(opponent => opponent.side !== player.side &&
            (opponent.x - flight.originX) * match.attackDir > 0 &&
            (player.x - opponent.x) * match.attackDir > 0 && Math.abs(opponent.y - player.y) < 11)) {
        e.lastPasser.chance = true;
        action(match, 'chances', 0.20, 'Разрезал оборону передачей в опасную зону.');
      }
    }
    if (player.id === ACTIVE_ID && match.player.position === 'rw' && player.targetStart &&
        distance(player, player.targetStart) > 3 && !e.runRated) {
      e.runRated = true;
      action(match, 'runs', 0.16, 'Ушёл от опекуна и принял передачу на ход.');
    }
  } else if (oldOwner?.side !== player.side && e.lastPasser?.to !== player.id) {
    e.lastPasser = null;
  }
  if (flight && !sameSide && player.role !== 'gk') {
    hooks.cue?.('tackle');
    if (flight.kind === 'pass') {
      if (player.id === ACTIVE_ID) {
        action(match, 'interceptions', match.player.position === 'cb' ? 0.46 : 0.27,
          'Перекрыл линию передачи и перехватил мяч.', 'recovery');
        e.marked = false;
      }
      if (flight.from === ACTIVE_ID) {
        action(match, 'losses', -0.21, 'Защитник прочитал направление и перехватил передачу.', 'loss');
        e.notice = 'Перехват · вернись за мячом';
        e.noticeUntil = e.elapsed + 1.6;
      }
    }
  }
  const controlled = player.id === ACTIVE_ID;
  const control = controlled ? skill(match, 'control') : 0.64;
  const trap = type === 'tackle' ? 0.11 : clamp(0.08 + (speed - 12) * (1 - control) * 0.013, 0.06, 0.29);
  Object.assign(ball, {
    x: player.x, y: player.y, vx: 0, vy: 0, ownerId: player.id, kind: type === 'tackle' ? 'tackle' : 'receive',
    lastTouchId: player.id, flight: null, age: 0, trap, ignoreId: null, ignoreTime: 0,
  });
  if (controlled) {
    e.controlled = true;
    if (type !== 'tackle') hooks.cue?.('receive');
  }
  e.aiDecision = 0.31 + nextRandom(match) * 0.58;
}

function keeperSave(match, keeper, hooks) {
  const ball = match.ball;
  const firing = actor(match, ball.flight?.from);
  const speed = Math.hypot(ball.vx, ball.vy);
  const check = nextRandom(match);
  const parry = speed > 26 && check < 0.73;
  const text = parry ? 'Вратарь отбивает мяч' : 'Вратарь фиксирует мяч';
  addEvent(match, 'save', text, keeper.side);
  match.episode.notice = text;
  match.episode.noticeUntil = match.episode.elapsed + 1.45;
  if (parry) {
    const dir = attackFor(match, keeper.side);
    const wide = ball.y < keeper.y ? -1 : 1;
    const deflectBehind = check < 0.25 && Math.abs(ball.x - (dir > 0 ? 0 : W)) < 6;
    Object.assign(ball, {
      x: ball.x + (deflectBehind ? -dir : dir) * 0.58,
      vx: (deflectBehind ? -dir : dir) * (3 + speed * 0.18),
      vy: wide * (9 + speed * 0.23),
      kind: 'save', lastTouchId: keeper.id, ignoreId: keeper.id, ignoreTime: 0.42, age: 0,
    });
  } else {
    receiveBall(match, keeper, hooks, 'save');
    if (keeper.side !== match.ownSide) endSoon(match, text, 'save');
  }
  if (firing?.id === ACTIVE_ID) match.rating = Math.min(10, match.rating + 0.04);
  hooks.cue?.('save');
  hooks.checkpoint?.(match);
}

function hitBoundary(match, oldX, oldY, hooks) {
  const ball = match.ball;
  const e = match.episode;
  if (ball.x >= 0 && ball.x <= W && ball.y >= 0 && ball.y <= H) return false;
  const edgeX = ball.x < 0 ? 0 : W;
  const edgeY = ball.y < 0 ? 0 : H;
  const alongX = (edgeX - oldX) / (ball.x - oldX);
  const alongY = (edgeY - oldY) / (ball.y - oldY);
  const goalLine = (ball.x < 0 || ball.x > W) && !(alongY < alongX && alongY >= 0 && alongY <= 1);
  const lastTouch = actor(match, ball.lastTouchId);
  const flight = ball.flight;
  if (goalLine) {
    const atY = oldY + (ball.y - oldY) * alongX;
    ball.x = edgeX;
    ball.y = clamp(atY, 0, H);
    const attacking = edgeX === (match.attackDir > 0 ? W : 0) ? match.ownSide : opposite(match.ownSide);
    const kicker = actor(match, flight?.from) ?? lastTouch;
    if (atY >= GOAL_TOP && atY <= GOAL_BOTTOM) {
      if (ball.kind !== 'save' && Math.min(atY - GOAL_TOP, GOAL_BOTTOM - atY) < 0.14 &&
          Math.hypot(ball.vx, ball.vy) > 7) {
        ball.x += edgeX === W ? -0.18 : 0.18;
        ball.vx *= -0.61;
        ball.vy += atY > H / 2 ? -3.2 : 3.2;
        ball.kind = 'post';
        e.notice = 'Штанга!';
        e.noticeUntil = e.elapsed + 1.1;
        addEvent(match, 'post', 'Мяч попал в штангу', attacking);
        return true;
      }
      const scorer = kicker?.side === attacking ? kicker
        : match.players.find(player => player.side === attacking && player.slot === 'striker');
      const assist = flight?.kind === 'shot' ? actor(match, flight.assistId) : null;
      ball.vx = 0;
      ball.vy = 0;
      ball.kind = 'goal';
      score(match, attacking, scorer, assist?.side === attacking && assist.id !== scorer.id ? assist : null, hooks);
      return true;
    }
    if (lastTouch && lastTouch.side !== attacking) {
      addEvent(match, 'corner', 'Угловой удар', attacking);
      if (attacking === match.ownSide && !e.cornerTaken && e.elapsed < 16) {
        e.restart = { x: edgeX, y: atY < H / 2 ? 0.7 : H - 0.7, side: attacking };
        endSoon(match, 'Угловой · атака продолжится', 'corner', 0.95);
      } else {
        endSoon(match, 'Мяч ушёл на угловой', 'out');
      }
      hooks.cue?.('corner');
    } else {
      const missed = flight?.kind === 'shot';
      if (missed) addEvent(match, 'miss', 'Мяч прошёл мимо ворот', attacking);
      endSoon(match, missed ? 'Удар мимо ворот' : 'Удар от ворот', missed ? 'miss' : 'out');
      hooks.cue?.(missed ? 'miss' : 'out');
    }
  } else {
    ball.y = edgeY;
    ball.x = clamp(oldX + (ball.x - oldX) * alongY, 0, W);
    addEvent(match, 'out', 'Мяч покинул поле', lastTouch ? opposite(lastTouch.side) : null);
    endSoon(match, 'Мяч вышел за боковую', 'out');
    hooks.cue?.('out');
  }
  ball.vx = 0;
  ball.vy = 0;
  hooks.checkpoint?.(match);
  return true;
}

function moveBall(match, dt, hooks) {
  const ball = match.ball;
  const e = match.episode;
  ball.age += dt;
  ball.ignoreTime = Math.max(0, ball.ignoreTime - dt);
  ball.trap = Math.max(0, ball.trap - dt);
  const owner = actor(match, ball.ownerId);
  if (owner) {
    const footing = owner.role === 'gk' ? 0.38 : 0.53;
    ball.x = clamp(owner.x + Math.cos(owner.heading) * footing, 0.08, W - 0.08);
    ball.y = clamp(owner.y + Math.sin(owner.heading) * footing, 0.08, H - 0.08);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    if (ball.age > 0.15) ball.trail = [];
    if (owner.id !== ACTIVE_ID && ball.trap <= 0) {
      e.aiDecision -= dt;
      if (e.aiDecision <= 0) {
        e.aiDecision = 0.38 + nextRandom(match) * 0.48;
        automatedKick(match, owner);
      }
    }
    return;
  }
  const oldX = ball.x;
  const oldY = ball.y;
  e.trailTimer += dt;
  if (e.trailTimer > 0.033) {
    e.trailTimer = 0;
    ball.trail.unshift({ x: ball.x, y: ball.y });
    ball.trail.length = Math.min(ball.trail.length, 9);
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  const decay = Math.pow(ball.flight?.kind === 'shot' ? 0.827 : 0.62, dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (hitBoundary(match, oldX, oldY, hooks)) return;
  const candidates = match.players.filter(player => player.id !== ball.ignoreId || ball.ignoreTime <= 0)
    .sort((a, b) => distance(a, ball) - distance(b, ball));
  for (const player of candidates) {
    const keeper = player.role === 'gk';
    const inOwnBox = scaledX(attackFor(match, player.side), player.x) <= 16.5;
    let reach = keeper && inOwnBox ? 1.68 : 1.08;
    if (player.id === ACTIVE_ID && ball.flight?.targetId === player.id) reach += 0.30 + skill(match, 'control') * 0.40;
    if (player.id === ACTIVE_ID && ball.flight?.side !== player.side && match.player.position === 'cb') reach += 0.18 + skill(match, 'defense') * 0.49;
    if (keeper && inOwnBox && ball.flight?.kind === 'shot') reach += clamp(((player.level ?? 60) - 60) / 70, -0.15, 0.35);
    if (distance(player, ball) > reach) continue;
    if (ball.flight?.kind === 'shot' && ball.flight.side !== player.side && ball.kind !== 'save') {
      if (keeper && inOwnBox) {
        keeperSave(match, player, hooks);
        return;
      }
      const block = player.role === 'def' || ball.age > 0.13;
      if (block) {
        addEvent(match, 'block', 'Защитник заблокировал удар', player.side);
        ball.kind = 'block';
        ball.lastTouchId = player.id;
        ball.ignoreId = player.id;
        ball.ignoreTime = 0.4;
        ball.vx *= 0.44;
        ball.vy += (ball.y < player.y ? -1 : 1) * (7.5 + speed * 0.16);
        e.notice = 'Удар заблокирован';
        e.noticeUntil = e.elapsed + 1.15;
        if (player.id === ACTIVE_ID) {
          action(match, 'interceptions', 0.42, 'Накрыл удар в своей штрафной.', 'recovery');
          e.marked = false;
        }
        hooks.cue?.('tackle');
        return;
      }
    }
    if (ball.flight?.kind === 'shot' && ball.flight.side === player.side &&
        !ball.flight.offside.includes(player.id) && speed > 13) continue;
    receiveBall(match, player, hooks);
    return;
  }
  if (speed < 2) {
    e.settledFor += dt;
    if (e.settledFor > 2.8) endSoon(match, 'Темп атаки потерян', 'end');
  } else e.settledFor = 0;
}

function cornerRestart(match, hooks) {
  const e = match.episode;
  const { x, y, side } = e.restart;
  const dir = attackFor(match, side);
  const user = actor(match, ACTIVE_ID);
  const delivery = match.players.find(player => player.side === side && player.slot === 'far' && player.id !== ACTIVE_ID);
  const striker = match.players.find(player => player.side === side && player.slot === 'striker');
  delivery.x = x - dir * 0.5;
  delivery.y = y;
  striker.x = x - dir * 11;
  striker.y = H / 2 + (y < H / 2 ? -2.5 : 2.5);
  user.x = clamp(user.x, Math.min(x - dir * 29, x - dir * 4), Math.max(x - dir * 29, x - dir * 4));
  user.target = null;
  match.ball = ballAt(delivery.x, delivery.y, delivery.id);
  Object.assign(e, { restart: null, cornerTaken: true, cornerFor: delivery.id, endDelay: 0, outcome: null, notice: 'Подача с углового',
    noticeUntil: e.elapsed + 1.5, aiDecision: 1.2, elapsed: Math.min(e.elapsed, 12) });
  hooks.checkpoint?.(match);
}

function assessDanger(match, dt) {
  const e = match.episode;
  const ball = match.ball;
  const owner = actor(match, ball.ownerId);
  const user = actor(match, ACTIVE_ID);
  const opponentHasBall = owner && owner.side !== match.ownSide;
  if (opponentHasBall && !e.defending) {
    e.opponentHold += dt;
    if (e.opponentHold > 2.7 && (distance(user, ball) > 10 || e.opponentHold > 4.1)) {
      endSoon(match, 'Соперник выходит в контратаку', 'turnover', 0.9);
    }
  } else e.opponentHold = 0;
  if (opponentHasBall && e.defending && relativeX(match, owner.x) < 23 && distance(user, owner) > 9) {
    e.marked = true;
  }
  if (e.defending && !opponentHasBall && relativeX(match, ball.x) > 55 && e.elapsed > 4) {
    endSoon(match, 'Команда вышла из-под давления', 'end', 1.0);
  }
  if (e.elapsed > 24) endSoon(match, 'Игра продолжается в центре поля', 'end', 0.9);
}

function liveTick(match, dt, hooks) {
  const e = match.episode;
  if (match.pendingCue) {
    hooks.cue?.(match.pendingCue);
    match.pendingCue = null;
  }
  if (e.outcome) {
    e.endDelay -= dt;
    if (e.endDelay <= 0) {
      if (e.restart) cornerRestart(match, hooks);
      else finishEpisode(match, hooks);
    }
    return;
  }
  e.callTimer = Math.max(0, e.callTimer - dt);
  const acclimating = match.season <= 2026 && match.round < 2 && e.elapsed < 2.1;
  const time = dt * (acclimating ? 0.70 : 1);
  e.elapsed += time;
  match.minute = Math.min(match.halfPlayed ? 90 : 45, match.minute + time * 0.33);
  updateMinutes(match);
  if (e.noticeUntil && e.noticeUntil <= e.elapsed) {
    e.noticeUntil = null;
    e.notice = null;
  }
  moveActors(match, time, hooks);
  moveBall(match, time, hooks);
  if (!e.outcome) assessDanger(match, time);
  if (match.minute >= (match.halfPlayed ? 90 : 45) && !e.outcome) {
    endSoon(match, match.halfPlayed ? 'Финальный свисток' : 'Перерыв', 'end', 0.75);
  }
}

function animateOverview(match) {
  const clock = match.minute * 0.55;
  const ball = match.ball;
  ball.x = W / 2 + Math.sin(clock * 0.72) * 34;
  ball.y = H / 2 + Math.sin(clock * 1.21) * 19;
  const flow = (ball.x - W / 2) * 0.43;
  for (const player of match.players) {
    if (player.role === 'gk') {
      player.y = H / 2 + (ball.y - H / 2) * 0.19;
      continue;
    }
    const cycle = player.number * 0.29 + clock;
    player.x = clamp(player.anchorX + flow + Math.sin(cycle) * 3.8, 2, W - 2);
    player.y = clamp(player.anchorY + (ball.y - H / 2) * 0.22 + Math.cos(cycle) * 3.6, 3, H - 3);
    player.heading = Math.atan2(ball.y - player.y, ball.x - player.x);
  }
}

export function tickMatch(match, dt, hooks = {}) {
  const elapsed = clamp(dt, 0, 0.25);
  if (match.phase === 'live') {
    const steps = Math.ceil(elapsed / 0.022);
    for (let i = 0; i < steps && match.phase === 'live'; i++) liveTick(match, elapsed / steps, hooks);
  } else if (match.phase === 'sim') {
    simulate(match, Math.min(match.minute + elapsed * 8.5, 90), hooks);
    if (match.phase === 'sim') animateOverview(match);
  } else if (match.phase === 'halftime') {
    match.halfTimer -= elapsed;
    if (match.halfTimer <= 0) startSecondHalf(match, hooks);
  }
  return match;
}

export function skipMatchInterval(match, hooks = {}) {
  if (match.phase === 'halftime') startSecondHalf(match, hooks);
  if (match.phase === 'sim') {
    simulate(match, 90, hooks);
    if (match.phase === 'halftime') {
      startSecondHalf(match, hooks);
      simulate(match, 90, hooks);
    }
  }
  return match;
}
