import { difficultyProfile, footballerProfile, footballerTrait } from './footballer-ai.js';

export const W = 105;
export const H = 68;
export const ACTIVE_ID = 'career-player';
const GOAL_TOP = H / 2 - 3.66;
const GOAL_BOTTOM = H / 2 + 3.66;
const GOAL_BAR = 2.44;
const GRAVITY = 15.6;
const AIR_DRAG = 0.13;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const opposite = side => side === 'home' ? 'away' : 'home';
const actor = (match, id) => match.players.find(player => player.id === id);
const skill = (match, key) => (match.player.skills?.[key] ?? 58) / 100;
const passKind = kind => kind === 'pass' || kind === 'through' || kind === 'cross';
const initialStamina = player => clamp(100 - (player.fatigue ?? 0) * 0.59, 35, 100);
const continuous = m => ['full', 'auto', 'quick'].includes(m.mode) && !m.practice;
const liveMinutes = m => [3,5,8,12,20].includes(m.duration) && m.mode !== 'quick' ? m.duration : 3;
const manual = (match, player) => player.id === ACTIVE_ID && !match.autopilot;
const pitchGrip = m => m.weather === 'rain' ? .86 : m.weather === 'snow' ? .78 : 1;
const rolling = m => m.weather === 'rain' ? .70 : m.weather === 'snow' ? .51 : .62;
const STEP = 1/50;

function startPose(player, kind, duration) {
  player.pose = { kind, time: duration, duration };
}

function tickPoses(match, dt) {
  for (const player of match.players) {
    if (!player.pose) continue;
    player.pose.time -= dt;
    if (player.pose.time <= 0) player.pose = null;
  }
}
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
// These three slots complete the back four and place a holding midfielder behind the play.
const EXTRA_ROLES = [['rightback', 'cb', 2], ['leftback', 'cb', 3], ['pivot', 'cm', 6]];
const EXTRA_LINES = new Map([
  [ATTACK, [[51, 61], [47, 9], [54, 35]]],
  [AGAINST, [[78, 12], [80, 52], [73, 42]]],
  [DEFEND, [[25, 55], [25, 12], [34, 34]]],
  [PRESS, [[69, 58], [70, 8], [55, 37]]],
  [BUILD, [[30, 60], [28, 8], [30, 34]]],
  [HIGH_PRESS, [[63, 13], [62, 59], [47, 39]]],
  [MIDFIELD, [[24, 58], [24, 10], [31, 33]]],
]);
const POSITION_SLOT = { rw: 'wing', st: 'striker', cm: 'mid', cb: 'back' };
const POSITION_LABEL = { rw: 'Вингер', st: 'Нападающий', cm: 'Полузащитник', cb: 'Защитник', gk: 'Вратарь' };
const TITLES = {
  rw: ['Свободный фланг', 'Откройся у линии и реши, куда продолжить атаку.'],
  st: ['Рывок за спину', 'Подстройся под передачу и выбери угол удара.'],
  cm: ['Между линиями', 'Дай партнёру вариант паса и разверни атаку.'],
  cb: ['Выход из-под прессинга', 'Найди свободного полузащитника или переведи мяч на другой край.'],
  defend: ['Атака соперника', 'Закрой линию передачи или сблизься с игроком с мячом.'],
};
const STATS = [
  'goals', 'assists', 'shots', 'passAttempts', 'passes', 'chances', 'runs', 'tackles',
  'interceptions', 'losses', 'positionErrors', 'fouls', 'yellowCards', 'redCards',
  'xG', 'onTarget', 'dribbles', 'headers',
];
const TEAM_STAT_KEYS = [
  'goals', 'shots', 'shotsOnTarget', 'passesAttempted', 'passesCompleted',
  'tackles', 'interceptions', 'fouls', 'yellowCards', 'redCards', 'corners', 'saves', 'blocks',
];

function newTeamStatLine() {
  return { ...Object.fromEntries(TEAM_STAT_KEYS.map(key => [key, 0])), eventCounts: {} };
}

function ensureTeamStats(match) {
  match.teamStats ??= { home: newTeamStatLine(), away: newTeamStatLine() };
  for (const side of ['home', 'away']) {
    match.teamStats[side] ??= newTeamStatLine();
    const row = match.teamStats[side];
    for (const key of TEAM_STAT_KEYS) row[key] ??= 0;
    row.eventCounts ??= {};
  }
  return match.teamStats;
}

// Only the opponent's decisions change. Human pace, ball and ratings stay identical.
function reactionScale(match, side) {
  if (side===match.ownSide || match.autopilot || match.practice) return 1;
  return difficultyProfile(match.difficulty).reaction;
}

function clubFor(match, side) {
  return side === 'home' ? match.home : match.away;
}

function fieldPlayers(match, side, coords, dir) {
  const club = clubFor(match, side);
  const used = new Set();
  const reserve = new Set(Object.values(match.substitutions?.[side] ?? {}).map(p=>p.id));
  const reservedNumber = side===match.ownSide && match.onPitch ? match.player.number : null;
  const shirtNumbers = new Set([reservedNumber]);
  const roles = match.teamSize === 11 ? [...ROLES,...EXTRA_ROLES] : ROLES;
  const line = match.teamSize === 11 ? [...coords,...EXTRA_LINES.get(coords)] : coords;
  return roles.flatMap(([slot, position, number], index) => {
    if (side === match.ownSide && match.sentOff != null && POSITION_SLOT[match.player.position] === slot) return [];
    const isUser = side === match.ownSide && match.onPitch && POSITION_SLOT[match.player.position] === slot;
    const replacement = match.substitutions?.[side]?.[slot];
    const pool = club.roster?.filter(candidate=>candidate.position && !used.has(candidate.id) && !reserve.has(candidate.id));
    const person = replacement ?? pool?.find(candidate => candidate.position === position) ??
      pool?.find(candidate => candidate.position!=='gk' &&
        pool.filter(other=>other.position===candidate.position).length>
        roles.slice(index+1).filter(([,role])=>role===candidate.position).length);
    if (person) used.add(person.id);
    const x = scaledX(dir, line[index][0]);
    const y = line[index][1];
    let jersey = isUser ? reservedNumber ?? number : person?.number ?? number;
    if (!isUser && shirtNumbers.has(jersey)) {
      jersey = number;
      while(shirtNumbers.has(jersey)) jersey++;
    }
    shirtNumbers.add(jersey);
    const identity = footballerProfile(isUser ? match.player : person ?? { id: `${club.id}-${slot}`, level: club.strength }, position, slot);
    return [{
      id: isUser ? ACTIVE_ID : person?.id ?? club.id + '-' + slot,
      name: isUser ? match.player.name : person?.name ?? POSITION_LABEL[position],
      side, role: position === 'cb' ? 'def' : ({ cm: 'mid', rw: 'wing' })[position] ?? position,
      number: jersey, slot,
      level: isUser ? 100*skill(match, ({st:'shooting',cm:'passing',rw:'control',cb:'defense'})[position])
        : (person?.level ?? club.strength) - (person && person.position!==position ? 4 : 0), x, y, vx: 0, vy: 0,
      mass: isUser ? clamp(Number(match.player.weight) || 75, 50, 112) : 69 + (number*7 + index)%15,
      height: isUser ? clamp(Number(match.player.height) || 180, 150, 210) : 170 + (number*11 + index)%22,
      ...identity,
      heading: (side === match.ownSide ? match.attackDir : -match.attackDir) > 0 ? 0 : Math.PI, anchorX: x, anchorY: y, target: null,
    }];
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
    x, y, z: 0, vx: 0, vy: 0, vz: 0, ownerId, kind: 'settled', trail: [], flight: null,
    landing: null, lastGroundImpact: 0,
    lastTouchId: ownerId, age: 0, trap: 0, ignoreId: null, ignoreTime: 0,
  };
}

function conditions(seed, round, date) {
  const month = Number(date?.slice?.(5, 7));
  const winter = month ? month <= 2 || month === 12 : round >= 15 && round < 23;
  const roll = (Math.imul(Number(seed), 2654435761) >>> 0) % 100;
  return roll < 10 && winter ? 'snow' : roll < 22 ? 'rain' : roll < 44 ? 'cloudy' : 'clear';
}

export function createMatch({ home, away, clubId, player, selection, round = 1, season = 1, seed = Date.now(), fixtureId, teamSize = 11,
  mode = 'highlights', duration = 5, weather, date }) {
  const ownSide = clubId === home.id ? 'home' : 'away';
  const starting = selection.role === 'starter';
  const match = {
    home, away, clubId, player, selection, round, season, fixtureId, teamSize,
    mode, duration, weather: weather ?? conditions(seed, round, date),
    heat: Array(96).fill(0), kickLedger: [],
    seed: Number(seed) >>> 0, ownSide, minute: 0, phase: 'sim', onPitch: starting, activeId: ACTIVE_ID,
    homeScore: 0, awayScore: 0, attackDir: ownSide === 'home' ? 1 : -1,
    minutesPlayed: 0, rating: 6.2, events: [], goals: [], players: [], stamina: initialStamina(player),
    stats: Object.fromEntries(STATS.map(stat => [stat, 0])), teamStats: {home:newTeamStatLine(),away:newTeamStatLine()}, episode: null,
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

export function createQuickMatch(home, away) {
  const match = createMatch({
    home, away, clubId: home.id, seed: 319307, round: 7, season: 2026, weather:'clear',
    selection: {role:'starter',entryMinute:0},
    player: {name:'Алекс Волков',position:'rw',number:17,foot:'right',fatigue:0,
      skills:{pace:76,control:75,passing:73,shooting:76,weakFoot:63,stamina:76,defense:61}},
  });
  Object.assign(match,{quick:true,minute:72,halfPlayed:true,homeScore:0,awayScore:1,
    attackDir:1,nextAttack:80,nextEpisode:72,minutesPlayed:72,events:[]});
  addEvent(match,'goal','Соперник забил на 66-й минуте','away',66);
  startEpisode(match,{});
  return match;
}

export const PRACTICE_STAGES = [
  { id: 'move', label: 'Движение', instruction: 'Джойстиком добеги до круга. Отклони стик до края, чтобы ускориться.', x: 70, y: 53, radius: 2.4 },
  { id: 'receive', label: 'Открывание', instruction: 'Выйди в свободную зону у линии и попроси передачу.', x: 80, y: 58, radius: 3.4 },
  { id: 'pass', label: 'Пас', instruction: 'Направь джойстик на партнёра и коротко нажми «Пас».', x: 77, y: 42, radius: 3.0 },
  { id: 'through', label: 'Пас на ход', instruction: 'Направь стик в сторону рывка и нажми «На ход».', x: 84, y: 37, radius: 3.2 },
  { id: 'return', label: 'Стенка', instruction: 'Отдай пас, откройся в круге и попроси обратную передачу.', x: 82, y: 54, radius: 3.8 },
  { id: 'shot', label: 'Удар', instruction: 'Заряди удар. Вратарь оставил свободный угол у дальней штанги.', x: 104.8, y: 31, radius: 2.3 },
  { id: 'cross', label: 'Навес', instruction: 'Заряди «Подачу» до половины шкалы, чтобы перебросить мяч через защитника к партнёру.', x: 95, y: 36, radius: 3.2 },
  { id: 'tackle', label: 'Отбор', instruction: 'Сблизься с соперником прессингом и нажми «Отбор» рядом с мячом.', x: 68, y: 42, radius: 3.4 },
  { id:'penalty', label:'Пенальти', instruction:'Направь стик вверх или вниз. Удерживай удар, чтобы поднять мяч. Отпусти до красной зоны.',x:105,y:34,radius:1 },
  { id:'free-kick', label:'Штрафной', instruction:'Слева от кнопки удара включается подкрутка. Попробуй обвести стенку и попасть в дальний угол.',x:105,y:34,radius:1 },
  { id:'slalom',label:'Змейка',instruction:'Проведи мяч через пять кругов по очереди. Резкие повороты проще на небольшой скорости.',x:63,y:50,radius:1.75 },
  { id:'sprint',label:'Ускорение',instruction:'Держи стик у края и успей пересечь линию за 4 секунды. Время пойдёт с первым шагом.',x:88,y:53,radius:3 },
];

const TRAINING_HOMES = { id: 'practice-home', name: 'Твоя команда', short: 'СВО', color: '#bfff63', awayColor: '#f0f8e8', strength: 60, style: 'Быстрые фланги' };
const TRAINING_AWAY = { id: 'practice-away', name: 'Соперники', short: 'СОП', color: '#c638fe', awayColor: '#ed8aff', strength: 57 };

export function createPractice({ player = {}, home = TRAINING_HOMES, away = TRAINING_AWAY } = {}) {
  const match = createMatch({
    home, away, clubId: home.id,
    player: { name: 'Твой игрок', foot: 'right', skills: { pace: 67, passing: 72, shooting: 70, control: 72, stamina: 68, defense: 67, weakFoot: 60 },
      ...player, position: 'rw', fatigue: 0 },
    selection: { role: 'starter', entryMinute: 0 }, seed: 319307, round: 99, teamSize: 8, weather:'clear',
  });
  match.practice = { passed: PRACTICE_STAGES.map(() => false) };
  choosePracticeStep(match, 0);
  return match;
}

function positionPracticePlayer(player, x, y, label) {
  Object.assign(player, { name: label, x, y, anchorX: x, anchorY: y, vx: 0, vy: 0, target: null });
  return player;
}

export function choosePracticeStep(match, index) {
  if (!match.practice || !Number.isInteger(index) || !PRACTICE_STAGES[index]) return false;
  const prior = match.practice.passed;
  const step = PRACTICE_STAGES[index];
  startEpisode(match, {});
  const user = actor(match, ACTIVE_ID);
  const mid = match.players.find(player => player.slot === 'mid' && player.side === 'home');
  const st = match.players.find(player => player.slot === 'striker' && player.side === 'home');
  const defender = match.players.find(player => player.slot === 'back' && player.side === 'away');
  const cover = match.players.find(player => player.slot === 'cover' && player.side === 'away');
  const keeper = match.players.find(player => player.role === 'gk' && player.side === 'away');
  positionPracticePlayer(mid, 75, 43, 'Партнёр');
  positionPracticePlayer(st, 79, 37, 'Нападающий');
  positionPracticePlayer(defender, 88, 48, 'Защитник');
  positionPracticePlayer(keeper, 102, 36, 'Вратарь');
  positionPracticePlayer(user, 59, 53, match.player.name);
  match.players = [user];
  let owner = user;
  if (step.id === 'receive') {
    positionPracticePlayer(user, 66, 53, match.player.name);
    positionPracticePlayer(mid, 61, 38, 'Партнёр');
    match.players.push(mid, defender);
    owner = mid;
  }
  if (step.id === 'pass' || step.id === 'return') {
    positionPracticePlayer(user, 62, 53, match.player.name);
    positionPracticePlayer(mid, 77, 42, 'Партнёр');
    match.players.push(mid);
  }
  if (step.id === 'through') {
    positionPracticePlayer(user, 65, 52, match.player.name);
    positionPracticePlayer(defender, 88, 44, 'Защитник');
    match.players.push(st, defender, keeper);
  }
  if (step.id === 'shot') {
    positionPracticePlayer(user, 88, 43, match.player.name);
    positionPracticePlayer(keeper, 102, 37.4, 'Вратарь');
    match.players.push(keeper);
  }
  if (step.id==='penalty' || step.id==='free-kick') {
    const pk=step.id==='penalty';
    positionPracticePlayer(user,pk?94:83,pk?34:39,match.player.name);
    positionPracticePlayer(keeper,104.5,pk?34:35,'Вратарь');
    match.players.push(keeper);
    if(!pk){
      positionPracticePlayer(defender,92.4,36.3,'Стенка');
      positionPracticePlayer(cover,92.4,37.66,'Стенка');
      match.players.push(defender,cover);
    }
    user.heading=0;
    match.episode.setPiece={kind:step.id,side:user.side,takerId:ACTIVE_ID,x:user.x,y:user.y};
  }
  if (step.id === 'cross') {
    positionPracticePlayer(user, 86, 57, match.player.name);
    positionPracticePlayer(st, 95, 36, 'Нападающий');
    positionPracticePlayer(defender, 91, 47, 'Защитник');
    positionPracticePlayer(cover, 97, 30, 'Защитник');
    match.players.push(st, defender, cover, keeper);
  }
  if (step.id === 'tackle') {
    positionPracticePlayer(user, 73, 42, match.player.name);
    positionPracticePlayer(defender, 69, 42, 'Соперник с мячом');
    match.players.push(defender);
    owner = defender;
  }
  match.stats = Object.fromEntries(STATS.map(stat => [stat, 0]));
  match.goals = [];
  match.events = [];
  match.actions = [];
  match.rating = 6.2;
  match.practice = {
    step: index, id: step.id, total: PRACTICE_STAGES.length, label: step.label, title: step.label,
    instruction: step.instruction,
    target: { x: step.x, y: step.y, radius: step.radius },
    passed: prior, completed: prior.every(Boolean), stageComplete: false, stepComplete: false, retry: false, feedback: null,
    userPass: false, lastKick: null, baseline: { ...match.stats },
  };
  Object.assign(match.episode, { title: step.label, hint: step.instruction, defending: step.id === 'tackle',
    type: 'practice', controlled: owner === user, aiDecision: 3, notice: null, pressure: 0 });
  match.minute = 0;
  match.homeScore = 0;
  match.awayScore = 0;
  match.stamina = 100;
  match.bufferedKick = null;
  match.pendingCue = null;
  match.ball = ballAt(owner.x, owner.y, owner.id);
  if(step.id==='slalom'){
    match.practice.gates=Array.from({length:5},(_,i)=>({x:63+i*4.5,y:i%2?54:50,radius:step.radius}));
    match.practice.index=0;
  }
  if (step.id === 'tackle') match.ball.age = 0.6;
  return true;
}

export function resetPracticeStep(match) {
  return choosePracticeStep(match, match.practice?.step);
}

function practiceMovement(match, player, owner) {
  const p = match.practice;
  if (!p) return null;
  if (p.id === 'through' && player.role === 'st' && match.ball.flight?.kind === 'through') {
    return { x: 91, y: 37 };
  }
  if (p.id === 'tackle' && owner?.id === player.id) return { x: Math.max(43, player.x - 6), y: 42 };
  return player;
}

function practiceDecision(match, owner) {
  const p = match.practice;
  if (!p) return false;
  const user = actor(match, ACTIVE_ID);
  const opening = p.id === 'receive' || p.id === 'return' && p.userPass;
  if (opening && match.episode.callTimer > 0 && distance(user, p.target) < p.target.radius + 3.2) {
    leadPass(match, owner, user);
    match.episode.callTimer = 0;
  }
  return true;
}

function updatePractice(match, hooks) {
  const p = match.practice;
  const e = match.episode;
  const user = actor(match, ACTIVE_ID);
  const ball = match.ball;
  const userOwns = ball.ownerId === ACTIVE_ID;
  if (p.id === 'return' && match.stats.passes > p.baseline.passes) p.userPass = true;
  let success = false;
  if (p.id === 'move') success = distance(user, p.target) < p.target.radius;
  if (p.id === 'receive') success = userOwns;
  if (p.id === 'pass') success = match.stats.passes > p.baseline.passes;
  if (p.id === 'through') success = p.lastKick === 'through' && match.stats.passes > p.baseline.passes;
  if (p.id === 'return') success = p.userPass && userOwns;
  if (p.id==='sprint') {
    if(user.drive && p.started==null)p.started=e.elapsed;
    if(p.started!=null) {
      const remaining=4-(e.elapsed-p.started);
      p.feedback='До финиша '+Math.round(Math.max(0,p.target.x-user.x))+' м · '+Math.max(0,remaining).toFixed(1)+' с';
      success=user.x>=p.target.x-1 && Math.abs(user.y-p.target.y)<3;
      if(!success&&remaining<=0){p.retry=true;p.feedback='Время вышло. Попробуй снова.';}
    }
  }
  if(p.id==='slalom' && userOwns && distance(ball,p.target)<p.target.radius){
    p.index++;
    if(p.index===p.gates.length)success=true;
    else {p.target=p.gates[p.index];p.feedback='Контроль мяча · '+p.index+' из 5';}
  }
  if (['shot','penalty','free-kick'].includes(p.id)) success = p.lastKick === 'shot' && match.stats.goals > p.baseline.goals;
  if (p.id === 'cross') success = p.lastKick === 'cross' && match.stats.passes > p.baseline.passes;
  if (p.id === 'tackle') success = match.stats.tackles > p.baseline.tackles;
  if (success) {
    p.passed[p.step] = true;
    p.stageComplete = true;
    p.stepComplete = true;
    p.completed = p.passed.every(Boolean);
    p.feedback = p.completed ? 'Все упражнения пройдены' : match.stats.goals ? 'Гол! Упражнение выполнено' : 'Упражнение выполнено';
    e.notice = p.feedback;
    user.drive = null;
    user.target = null;
    hooks.cue?.('practice');
    hooks.checkpoint?.(match);
  } else if (['penalty','free-kick'].includes(p.id) && p.lastKick && (ball.kind==='post' || ball.kind==='save' || ball.ownerId && !userOwns || e.outcome)) {
    const hint = ball.kind==='post' ? e.notice : ball.kind==='save'||ball.ownerId ? 'Мяч отбит' : 'Мимо ворот';
    p.feedback=hint+' · Попробуй ещё раз';
    p.retry=true;
    user.drive=null;
  } else if (e.outcome || !userOwns && (e.elapsed > 23 || ball.age > 6 && p.lastKick) ||
    ['shot','penalty','free-kick'].includes(p.id) && ball.ownerId && !userOwns ||
    (p.id === 'pass' || p.id === 'through' || p.id === 'cross') && ball.ownerId && !userOwns && p.lastKick) {
    p.retry = true;
    p.feedback = 'Попробуй ещё раз';
    e.notice = p.feedback;
    user.drive = null;
  }
}

function addEvent(match, type, text, side = null, minute = eventMinute(match)) {
  const event = { type, text, side, minute };
  match.events.push(event);
  if (side === 'home' || side === 'away') {
    const row = ensureTeamStats(match)[side];
    row.eventCounts[type] = (row.eventCounts[type] ?? 0) + 1;
    if (type === 'goal') row.goals++;
    else if (type === 'block') row.blocks++;
    else if (type === 'corner') row.corners++;
    else if (type === 'foul') row.fouls++;
    else if (type === 'yellow') row.yellowCards++;
    else if (type === 'red') row.redCards++;
  }
  return event;
}

function action(match, stat, delta, text, type = 'action') {
  // Credit the first interventions, then value variety over repeated exchanges
  // with the same defender. Repeated losses still have a real cost.
  const repetitions = match.stats[stat] || 0;
  if (!['goals','assists','yellowCards','redCards'].includes(stat)) {
    const exposure = continuous(match) ? Math.min(1,3/liveMinutes(match)) : 1;
    const weight = stat==='tackles' ? .59 : ['runs','passes'].includes(stat) ? .36 : .22;
    delta *= exposure / Math.sqrt(1 + repetitions*(delta>0 ? weight : .09));
    if(stat==='tackles' && ['st','rw'].includes(match.player.position)) delta *= .68;
  }
  match.stats[stat] = (match.stats[stat] ?? 0) + 1;
  match.rating = Math.round(clamp(match.rating + delta, 3.6, 10) * 100) / 100;
  if (text) {
    match.actions.unshift({ minute: eventMinute(match), text, type, stat, delta });
    addEvent(match, type, text, match.ownSide);
  }
}

function score(match, side, scorer, assist, hooks, ownGoal = false) {
  if (side === 'home') match.homeScore++;
  else match.awayScore++;
  match.goals.push({
    minute: eventMinute(match), clubId: clubFor(match, side).id,
    scorerId: ownGoal ? null : scorer.id, scorerName: ownGoal ? scorer.name + ' (автогол)' : scorer.name,
    assistId: assist?.id ?? null, assistName: assist?.name ?? null,
  });
  const flight = match.ball.flight;
  if (flight?.kind === 'shot' && !flight.onTarget) {
    flight.onTarget = true;
    ensureTeamStats(match)[flight.side].shotsOnTarget++;
  }
  const result = (ownGoal ? 'Автогол · ' : 'Гол! ') + scorer.name;
  addEvent(match, 'goal', result, side);
  if (!ownGoal && scorer.id === ACTIVE_ID) action(match, 'goals', 1.02, 'Завершил атаку ударом в створ.');
  if (ownGoal && scorer.id === ACTIVE_ID) action(match, 'positionErrors', -0.75, 'Направил мяч в собственные ворота.');
  if (assist?.id === ACTIVE_ID) action(match, 'assists', 0.75, 'Вывел партнёра на голевой удар.');
  if (match.phase === 'live') {
    if (!ownGoal) startPose(scorer, 'celebrate', 1.85);
    for (const player of match.players) {
      if (player.id !== scorer.id && player.side === side && player.role !== 'gk' && distance(player, scorer) < 11) {
        startPose(player, 'celebrate', 1.35);
      }
    }
    endSoon(match, result, 'goal', 1.85);
  }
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
  const end = match.sentOff ?? (match.onPitch ? match.minute : undefined);
  match.minutesPlayed = end == null ? 0 : clamp(Math.round(end - match.entryMinute), 0, 90);
}

// Formation, score and coach preference give each side its own risk budget.
// Refresh after a restart or at a clock boundary, never each individual frame.
function strategy(match, side) {
  const team = clubFor(match, side);
  const style = team.style;
  const margin = (match.homeScore - match.awayScore) * (side === 'home' ? 1 : -1);
  const need = clamp(-margin, -1, 1) * (match.minute >= 82 ? 1 : match.minute >= 65 ? .65 : .16);
  const control = ['Позиционная атака','Владение мячом'].includes(style);
  const wide = style === 'Быстрые фланги' || team.formation === '3-4-3';
  const deep = style === 'Низкий блок' || need < -.6;
  const counter = style === 'Быстрые контратаки';
  const pressing = style === 'Высокий прессинг' || style === 'Агрессивная оборона';
  const direct = ['Длинные передачи','Вертикальный футбол'].includes(style);
  const patience = clamp(Math.log(liveMinutes(match)/3)/1.9,0,1);
  const relative = clamp((team.strength - clubFor(match, opposite(side)).strength)/24, -1, 1);
  return {
    control, wide, deep, counter, pressing, direct, need, patience,
    line: (deep ? -6 : pressing ? 4 : 0) + relative*1.5 + need*5,
    risk: clamp(-.12*patience + (direct ? .16 : control ? -.065 : counter ? .11 : 0) + .21 * need, -.21, .29),
    tempo: patience*.26 + (control ? 1.16 : counter || direct ? .84 : 1) - .18 * need,
  };
}

function refreshStrategy(match) {
  const key = [match.homeScore, match.awayScore, match.minute >= 82 ? 2 : match.minute >= 65 ? 1 : 0].join('/');
  if (match.tactics?.key === key) return;
  match.tactics = {key, home: strategy(match, 'home'), away: strategy(match, 'away')};
}

export function setAutopilot(match, enabled) {
  if (!continuous(match) || match.mode === 'quick' || match.phase === 'fulltime') return false;
  match.autopilot = Boolean(enabled);
  const user = actor(match, ACTIVE_ID);
  if (user) Object.assign(user, {drive:null, target:null, targetStart:null, sprinting:false});
  match.bufferedKick = null;
  if (match.episode) Object.assign(match.episode, {contain:false, lunge:false, pressTime:0, runAssist:null,
    lungeMiss:false, callTimer:0, aiDecision:enabled ? .38 : .68});
  return true;
}

// Unlike highlights, a continuous period stays live through every turnover,
// save and restart. Only goals and the two kickoffs reset the team blocks.
function centerBall(match, side, hooks) {
  const dir = attackFor(match, side);
  formation(match);
  for (const p of match.players) {
    const sign = attackFor(match,p.side);
    const depth = scaledX(sign, p.x);
    p.x = scaledX(sign, Math.min(depth, p.side === side || Math.abs(p.y-H/2)>9.15 ? 50 : 42.8));
    if (p.side === side && p.slot === 'mid') {
      p.x = W / 2 - dir * 6;
      p.y = H / 2 - 4;
    }
  }
  const starter = match.players.find(p => p.side === side && p.slot === 'striker') ??
    match.players.find(p => p.side === side && p.role !== 'gk');
  Object.assign(starter,{x:W/2 - dir * .54, y:H/2});
  match.ball = ballAt(W/2,H/2,starter.id);
  match.phase = 'live';
  match.episodeCount++;
  match.episode = {
    style:clubFor(match,match.ownSide).style, kind:'open', type:'live', title:match.halfPlayed ? 'Второй тайм' : 'Первый тайм',
    hint:match.objective?.description ?? 'Откройся и предложи себя под передачу.',
    elapsed:0, started:match.minute, defending:side !== match.ownSide, pressure:0, controlled:true,
    notice:side === match.ownSide ? 'Разыгрываем с центра' : 'Соперник начинает с центра',
    noticeUntil:1.55, aiDecision:.6, opponentHold:0, settledFor:0, callTimer:0, trailTimer:0,
    setPiece:{kind:'kickoff', side, takerId:starter.id, x:W/2,y:H/2},
  };
  match.bufferedKick = null;
  hooks.checkpoint?.(match);
}

function isDefensiveEpisode(match) {
  const own = match.ownSide === 'home' ? match.homeScore : match.awayScore;
  const against = match.ownSide === 'home' ? match.awayScore : match.homeScore;
  if (match.player.position === 'cb') return own > against || match.episodeCount % 2 === 0;
  if (match.player.position === 'cm') return (match.minute > 72 && own > against) || match.episodeCount % 3 === 2;
  if (match.practice || match.teamSize !== 11) return false;
  return own > against && match.minute >= 74 || match.episodeCount % 4 === 3 && match.minute > 40;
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
  const wingChannel = !defend && match.teamSize === 11 && match.player.position === 'rw';
  if (wingChannel) {
    user.x = scaledX(match.attackDir, 69);
    user.y = 54;
    ballOwner.x = scaledX(match.attackDir, 59);
    ballOwner.y = 42;
    const fullback = match.players.find(player => player.side !== userSide && player.slot === 'leftback');
    if (fullback) {
      fullback.x = fullback.anchorX = scaledX(match.attackDir, 77);
      fullback.y = fullback.anchorY = 54;
    }
  }
  match.episode = {
    title, hint: wingChannel ? 'Следи за крайним защитником. Открывайся за его спину, когда он шагнёт к мячу.' : hint,
    wingChannel, protectScore: ownGoals > opponentGoals && match.minute > 70, kind: defend ? 'defend' : 'attack', elapsed: 0, defending: defend, started: match.minute,
    notice: null, outcome: null, endDelay: 0, pressure, style,
    highRisk: chasing && match.minute >= 70 || style === 'Быстрые контратаки',
    opponentHold: 0, callTimer: 0, aiDecision: defend ? 1.62 : wingChannel ? 1.9 : 1.15, settledFor: 0, runRated: false,
    cornerTaken: false, lastPasser: null, controlled: false, release: 0, marked: false, type: 'live',
    trailTimer: 0,
  };
  match.nextEpisode = Math.floor(match.minute) + (match.selection.role === 'starter' ? 12 : 7) + Math.floor(nextRandom(match) * 3);
  match.ball = ballAt(ballOwner.x, ballOwner.y, ballOwner.id);
  if (ballOwner.id === ACTIVE_ID) match.episode.controlled = true;
  hooks.checkpoint?.(match);
}

function endSoon(match, notice, outcome, delay = 1.2) {
  match.bufferedKick = null;
  Object.assign(match.episode, { notice, outcome, endDelay: delay });
}

function scheduleRestart(match, kind, side, x, y, notice, { keepPlaying = true, delay = .95 } = {}) {
  const e = match.episode;
  const canContinue = continuous(match) || kind === 'penalty' || (e.restartsTaken ?? 0) < 2 &&
    e.elapsed < 23 && match.minute < (match.halfPlayed ? 90 : 45);
  const staged = keepPlaying && match.teamSize === 11 && !match.practice && canContinue;
  e.setPiece = null;
  if (staged) e.restart = {kind, side, x, y};
  endSoon(match, notice, kind, delay);
  return staged;
}

function finishEpisode(match, hooks) {
  if (continuous(match) && match.onPitch) {
    if (match.minute >= (match.halfPlayed ? 90 : 45)) {
      match.episode = null;
      if (match.halfPlayed) fullTime(match,hooks);
      else stopForHalf(match,hooks);
    } else {
      centerBall(match, opposite(match.goals.at(-1)?.clubId === match.home.id ? 'home' : 'away'), hooks);
    }
    return;
  }
  if (match.onPitch && match.episode.defending && !match.episode.controlled && match.episode.marked) {
    action(match, 'positionErrors', -0.24, 'Оставил сопернику пространство перед штрафной.');
  }
  match.phase = 'sim';
  match.episode = null;
  match.stamina = Math.min(initialStamina(match.player), (match.stamina ?? 100) + 10);
  match.bufferedKick = null;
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
  match.stamina = Math.min(initialStamina(match.player), (match.stamina ?? 100) + 15);
  formation(match);
  addEvent(match, 'kickoff', 'Второй тайм', null, 46);
  if (continuous(match) && match.onPitch) return centerBall(match, 'away', hooks);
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
    if (continuous(match) && match.onPitch) {
      centerBall(match, match.halfPlayed ? 'away':'home', hooks);
      return;
    }
    const remaining = !match.halfPlayed ? 45 : 90;
    const entry = match.onPitch || match.sentOff != null ? Infinity : match.entryMinute;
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
      if (continuous(match)) {
        startEpisode(match, {});
        Object.assign(match.episode, {kind:'open', wingChannel:false, controlled:true, aiDecision:1.2});
        hooks.checkpoint?.(match);
      } else startEpisode(match, hooks);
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
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  user.drive = null;
  user.target = { x: clamp(x, 1, W - 1), y: clamp(y, 1, H - 1) };
  user.targetStart = { x: user.x, y: user.y };
  return true;
}

export function drivePlayer(match, dx, dy, sprint = false) {
  const user = actor(match, ACTIVE_ID);
  if (!user || match.phase !== 'live') return false;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length < 0.045 || match.episode.outcome || match.autopilot) {
    user.drive = null;
    return false;
  }
  if (!user.drive) user.targetStart = { x: user.x, y: user.y };
  match.episode.runAssist = null;
  user.target = null;
  user.drive = { x: dx / length, y: dy / length, strength: Math.min(length, 1), sprint };
  return true;
}

function defensiveAction(match, lunge) {
  const user = actor(match, ACTIVE_ID);
  if (!user || match.phase !== 'live' || match.episode.outcome) return false;
  const owner = actor(match, match.ball.ownerId);
  const e = match.episode;
  const cooldown = lunge ? 'lungeCooldown' : 'pressCooldown';
  if ((owner && owner.side === user.side) || e.setPiece || (e[cooldown] ?? 0) > 0) return false;
  if (distance(user, match.ball) > (lunge ? 12 : 26)) {
    e.notice = 'Сблизься с соперником';
    e.noticeUntil = e.elapsed + 1.0;
    return false;
  }
  e.pressTime = lunge ? 0.44 : 0.98;
  if (lunge) e.lungeMiss = true;
  e[cooldown] = lunge ? 1.05 : 1.32;
  e.lunge = lunge;
  if (lunge) {
    startPose(user, 'tackle', 0.38);
    match.stamina = Math.max(0, (match.stamina ?? initialStamina(match.player)) - 3.6);
  }
  match.pendingCue = lunge ? 'lunge' : 'press';
  return true;
}

export function pressPlayer(match) {
  return defensiveAction(match, false);
}

export function containPlayer(match, active) {
  const e = match.episode;
  if (!e) return;
  e.contain = Boolean(active && match.phase === 'live' && !e.outcome);
}

export function tacklePlayer(match) {
  return defensiveAction(match, true);
}

export function slidePlayer(match) {
  const user = actor(match, ACTIVE_ID);
  if (!user || distance(user,match.ball)>7 || !defensiveAction(match, true)) return false;
  const e = match.episode;
  e.slideTime = .57;
  e.pressTime = .46;
  e.lungeCooldown = 1.65;
  const angle = user.drive ? Math.atan2(user.drive.y,user.drive.x) :
    Math.atan2(match.ball.y - user.y,match.ball.x - user.x);
  e.slideVector = {x:Math.cos(angle),y:Math.sin(angle)};
  startPose(user,'slide',.76);
  match.stamina = Math.max(0,match.stamina-3.1);
  return true;
}

export function supportRun(match, kind = 'run') {
  const user = actor(match, ACTIVE_ID);
  const owner = actor(match, match.ball.ownerId);
  const e = match.episode;
  if (!user || match.phase !== 'live' || !owner || owner === user || e.outcome || match.autopilot) return false;
  if (!['run', 'home', 'cover'].includes(kind) || (kind === 'run') !== (user.side === owner.side)) return false;
  e.runAssist = {kind, until:e.elapsed + (kind === 'run' ? 1.45 : 2.85)};
  user.targetStart = {x:user.x,y:user.y};
  user.target = null;
  return true;
}

export function feintPlayer(match, kind = 'cut') {
  const user = actor(match, ACTIVE_ID);
  const e = match.episode;
  if (!user || match.phase !== 'live' || match.ball.ownerId !== user.id || e.outcome || e.setPiece ||
      match.autopilot || e.feintUntil > e.elapsed || !['cut','fake','push','shield'].includes(kind)) return false;
  const skillControl = skill(match, 'control');
  const heading = user.drive ? Math.atan2(user.drive.y,user.drive.x) : user.heading;
  const side = Math.sign(Math.sin(heading-user.heading)) || (user.y > H/2 ? -1 : 1)*match.attackDir;
  const angle = kind === 'cut' ? heading + side*.86 : heading;
  const shield = kind === 'shield';
  const fake = kind === 'fake';
  e.feintUntil = e.elapsed + (shield ? 1.62 : 1.35) - .38*skillControl;
  e.feint = {kind, x:Math.cos(angle), y:Math.sin(angle), until:e.elapsed + (shield ? .86 : fake ? .31 : .26)};
  e.tackleTime = 0;
  startPose(user,'feint',shield ? .72 : .42);
  user.pose.side = side;
  match.stamina = Math.max(0,match.stamina-(shield ? 1.8 : 4.3));
  if (kind === 'push') {
    // The ball runs free, so a defender can take it first.
    playerKick(match,user,e.feint.x,e.feint.y,10 + (1-skillControl)*4,'push',user.id,false);
    match.ball.ignoreTime = .28;
    startPose(user,'feint',.33);
  } else if (!shield) {
    const defender = match.players.filter(p=>p.side!==user.side && p.role!=='gk' && distance(p,user)<3.7)
      .sort((a,b)=>distance(a,user)-distance(b,user))[0];
    if (defender && nextRandom(match) < clamp(.43 + skillControl - (defender.level||60)*.008,.16,.84)) {
      defender.slow = fake ? .58 : .39;
      startPose(defender,'turn',.33);
      e.beating = {id:defender.id, until:e.elapsed+1.35};
    }
  }
  return true;
}

export function requestPass(match, kind = 'pass') {
  if (match.phase !== 'live' || match.episode.outcome) return false;
  const owner = actor(match, match.ball.ownerId);
  if (!owner || owner.side !== match.ownSide || owner.id === ACTIVE_ID) return false;
  const user = actor(match, ACTIVE_ID);
  const e = match.episode;
  if (!user || (e.callCooldown ?? 0) > 0) return false;
  e.callCooldown = .78;
  if (match.teamSize === 11 && !offsideExempt(e) && consideredOffside(match, owner).includes(user.id)) {
    e.callTimer = 0;
    e.notice = 'Ты за линией · задержи рывок';
    e.noticeUntil = e.elapsed + 1.35;
    return false;
  }
  e.callTimer = 2.4;
  e.callKind = ['through','cross','return'].includes(kind) ? kind : 'pass';
  if (e.callKind === 'return') e.wallUntil = e.elapsed + 4.0;
  e.aiDecision = Math.min(e.aiDecision, e.wingChannel ? 0.26 : .12);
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
  const line = Math.max(defensiveLine(match, passer.side, dir), depth(match.ball.x), W / 2);
  return match.players.filter(player => player.side === passer.side && player.id !== passer.id &&
    depth(player.x) > line + 0.22).map(player => player.id);
}

function offsideExempt(episode) {
  return ['throw', 'corner', 'goal-kick'].includes(episode.setPiece?.kind);
}

function defensiveLine(match, attackingSide, dir) {
  let deepest = -Infinity;
  let second = -Infinity;
  for (const player of match.players) {
    if (player.side === attackingSide) continue;
    const depth = scaledX(dir, player.x);
    if (depth >= deepest) {
      second = deepest;
      deepest = depth;
    } else if (depth > second) second = depth;
  }
  return Number.isFinite(second) ? second : W;
}

function playerKick(match, passer, dx, dy, speed, kind, targetId = null, applyOffside = true, lift = 0) {
  const ball = match.ball;
  const previous = match.episode.lastPasser;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const team = ensureTeamStats(match)[passer.side];
  const previousPasser = previous?.to === passer.id && match.episode.elapsed - previous.time < 8
    ? previous.from : null;
  if (length < 0.01) return;
  if (kind === 'shot') team.shots++;
  else if (passKind(kind)) team.passesAttempted++;
  const e = match.episode;
  if (e.setPiece?.takerId === passer.id) {
    applyOffside = applyOffside && !offsideExempt(e) && e.setPiece.kind !== 'kickoff';
    e.penaltyInFlight = e.setPiece.kind === 'penalty';
    e.setPiece = null;
  }
  if (passer.id === ACTIVE_ID && (passKind(kind) || kind === 'shot')) {
    const shot = kind === 'shot';
    action(match, shot ? 'shots' : 'passAttempts', 0, null);
    if (shot) {
      const gap = Math.hypot(W-relativeX(match,passer.x),passer.y-H/2);
      const angleFactor = Math.max(.22,(W-relativeX(match,passer.x))/Math.max(1,gap));
      const quality = clamp(.72*Math.exp(-gap/13)*angleFactor, .01, .85);
      const xG=e.penaltyInFlight ? .76 : quality;
      match.stats.xG = Math.round(((match.stats.xG || 0) + xG)*100)/100;
      // Shot selection: a goal repays this stake. Wasting big chances
      // and repeatedly shooting from poor positions costs the player.
      match.rating = Math.max(3.6, match.rating - xG*.32 - (match.stats.shots>4 ? .045 : 0));
    }
    if (!match.practice) {
      const x = relativeX(match,passer.x), y = passer.y;
      match.kickLedger ??= [];
      match.kickLedger.push({x,y,kind,minute:eventMinute(match),tx:x,ty:y});
      if (match.kickLedger.length>60) match.kickLedger.shift();
    }
  }
  ball.flight = {
    from: passer.id, side: passer.side, kind, targetId, originX: passer.x, originY: passer.y,
    assistId: previousPasser, offside: applyOffside ? consideredOffside(match, passer) : [],
  };
  Object.assign(ball, {
    x: passer.x + Math.cos(angle) * 0.7, y: passer.y + Math.sin(angle) * 0.7,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ownerId: null,
    kind, z: lift > 0 ? 0.13 : 0, vz: lift, landing: null, lastGroundImpact: 0,
    lastTouchId: passer.id, trail: [], age: 0, trap: 0, ignoreId: passer.id, ignoreTime: 0.24,
    touch: null, curve:0,
  });
  if (kind === 'shot' && previousPasser === ACTIVE_ID && !previous?.chance) {
    previous.chance = true;
    action(match, 'chances', 0.24, 'Вывел партнёра на удар между защитниками.');
  }
  passer.heading = angle;
  passer.slow = 0.14;
  startPose(passer, 'kick', kind === 'cross' ? 0.46 : 0.30);
  passer.pose.action = kind;
  passer.pose.side = passer.id === ACTIVE_ID && match.player.foot === 'left' ? -1 : 1;
  match.pendingCue = kind === 'cross' ? 'cross' : kind === 'shot' ? 'shot' : 'kick';
}

export function kickBall(match, dx, dy, power) {
  if (!Number.isFinite(Math.hypot(dx, dy)) || Math.hypot(dx, dy) < 0.01) return false;
  return userKick(match, kickType(match, dx, dy, power), dx, dy, power, false);
}

function receiverForAim(match, user, dx, dy, power, kind) {
  const length = Math.hypot(dx, dy);
  const dir = match.attackDir;
  const options = passOptions(match, user).filter(option => !option.offside);
  if (length < 0.02) {
    if (kind === 'cross') {
      return options.filter(({ player }) => player.role === 'st' || player.slot === 'far')
        .sort((a, b) => relativeX(match, b.player.x) - relativeX(match, a.player.x))[0]?.player ?? options[0]?.player;
    }
    return options[0]?.player;
  }
  const estimate = kind === 'cross' ? 15 + power * 28 : kind === 'through' ? 11 + power * 30 : 6 + power * 26;
  const angularGate = kind === 'cross' ? 0.72 : 0.87;
  return options.map(({ player, value }) => {
    const x = player.x - user.x;
    const y = player.y - user.y;
    const gap = Math.hypot(x, y);
    const alignment = (x * dx + y * dy) / (gap * length);
    const forward = kind === 'through' ? Math.max(0, x * dir) * 0.15 : 0;
    const angularError = Math.acos(clamp(alignment, -1, 1));
    return { player, alignment, score: value * .15 + forward - angularError * 36 - Math.abs(estimate - gap) * .065 };
  }).filter(option => option.alignment >= angularGate).sort((a, b) => b.score - a.score)[0]?.player;
}

export function kickAction(match, kind, dx, dy, power = 0.5, modifier) {
  if (!['pass', 'through', 'shot', 'cross'].includes(kind)) return false;
  const user = actor(match, ACTIVE_ID);
  if (!user || match.phase !== 'live' || match.episode.outcome) return false;
  const explicitAim = Number.isFinite(dx) && Number.isFinite(dy);
  const aim = explicitAim ? { x: dx, y: dy } : user.drive;
  const vector = aim && Math.hypot(aim.x, aim.y) > 0.045 ? aim : { x: 0, y: 0 };
  return userKick(match, kind, vector.x, vector.y, power, true, modifier);
}

function userRestart(match){
  const spot=match.episode?.setPiece;
  return spot?.takerId===ACTIVE_ID && ['penalty','free-kick'].includes(spot.kind) ? spot.kind : null;
}

function standardTarget(match,dx,dy,power){
  const point=match.episode.setPiece;
  const pk=point.kind==='penalty';
  const foot=match.player.foot==='left'?-1:1;
  const offset=Math.hypot(dx,dy)<.12 ? -foot*2.35 : clamp(dy,-1,1)*3.26;
  return {x:match.attackDir>0?W:0,y:H/2+offset,height:.12+power*power*2.69,pk};
}

export function getKickTarget(match, kind, dx = 0, dy = 0, power = .45) {
  const user = actor(match, ACTIVE_ID);
  if (!user || match.phase !== 'live' || !match.episode || match.episode.outcome) return null;
  if (kind === 'shot') {
    if(userRestart(match))return standardTarget(match,dx,dy,power);
    if (Math.hypot(dx, dy) >= .02) return null;
    const goalkeeper = match.players.find(player => player.side !== user.side && player.role === 'gk');
    return { x:match.attackDir > 0 ? W : 0, y:H / 2 + ((goalkeeper?.y ?? user.y) >= H / 2 ? -2.35 : 2.35) };
  }
  if (!passKind(kind) || match.aimAssist === false && Math.hypot(dx, dy) >= .02) return null;
  return receiverForAim(match, user, dx, dy, power, kind) || null;
}

function canBufferKick(match, user, kind) {
  const ball = match.ball;
  if (ball.ownerId === ACTIVE_ID && ball.trap > 0.12) return true;
  const canPlayFirstTime = kind === 'shot' || ball.flight?.targetId === ACTIVE_ID;
  return canPlayFirstTime && !ball.ownerId && ball.flight?.side === user.side &&
    passKind(ball.flight.kind) && (ball.x - user.x) * ball.vx + (ball.y - user.y) * ball.vy < 0 &&
    distance(user, ball) < 7;
}

function userKick(match, kind, dx, dy, power, assistAllowed, modifier) {
  const user = actor(match, ACTIVE_ID);
  if (!user || match.phase !== 'live' || match.episode.outcome) return false;
  const ball = match.ball;
  if (ball.ownerId !== ACTIVE_ID || ball.trap > 0.12) {
    if (!assistAllowed || !canBufferKick(match, user, kind)) return false;
    match.bufferedKick = { kind, dx, dy, power, assistAllowed, modifier,
      from: ball.ownerId === ACTIVE_ID ? null : ball.flight.from, until: match.episode.elapsed + .45 };
    return true;
  }
  match.bufferedKick = null;
  if (match.practice) match.practice.lastKick = kind;
  const force = clamp(Number.isFinite(power) ? power : 0.5, 0.04, 1);
  const heading = user.heading;
  const dir = match.attackDir;
  const neutral = Math.hypot(dx, dy) < 0.02;
  const assist = assistAllowed && match.aimAssist !== false;
  const receiver = passKind(kind) && (assist || neutral) ? receiverForAim(match, user, dx, dy, force, kind) : null;
  const lead = kind === 'through' ? 2.5 + force * 3.1 : 0;
  let gap = Infinity;
  const standard=kind==='shot' && userRestart(match) && standardTarget(match,dx,dy,force);
  if(standard){
    dx=standard.x-user.x;dy=standard.y-user.y;
  } else if (receiver) {
    const lookAhead = kind === 'cross' ? .53 : .32;
    const x = receiver.x + receiver.vx * lookAhead + lead * dir - user.x;
    const y = receiver.y + receiver.vy * lookAhead - user.y;
    gap = Math.hypot(x, y);
    if (neutral) {
      dx = x;
      dy = y;
    } else {
      const length = Math.hypot(dx, dy);
      const attraction = kind === 'pass' && !match.practice ? .93 : kind === 'through' ? .94 : .29;
      dx = dx / length * (1 - attraction) + x / Math.max(gap, 1) * attraction;
      dy = dy / length * (1 - attraction) + y / Math.max(gap, 1) * attraction;
    }
  } else if (neutral && kind === 'shot') {
    const keeper = match.players.find(player => player.side !== user.side && player.role === 'gk');
    dx = (dir > 0 ? W : 0) - user.x;
    dy = H / 2 + ((keeper?.y ?? user.y) >= H / 2 ? -2.35 : 2.35) - user.y;
  } else if (neutral) {
    dx = Math.cos(heading);
    dy = Math.sin(heading);
  }
  const technique = skill(match, kind === 'shot' ? 'shooting' : 'passing');
  const angle = Math.atan2(dy, dx);
  const bodyAngle = Math.abs(Math.atan2(Math.sin(angle - heading), Math.cos(angle - heading)));
  const pressureDistance = Math.min(...match.players.filter(player => player.side !== user.side)
    .map(player => distance(player, user)));
  const pressure = clamp((5 - pressureDistance) / 5, 0, 1);
  const footSide = Math.sin(angle - heading) * (match.player.foot === 'left' ? -1 : 1);
  const weakFoot = Math.max(0, -footSide) * (1 - skill(match, 'weakFoot'));
  const mobility = Math.hypot(user.vx, user.vy) / 9;
  const maximumError = (1 - technique) * (0.03 + pressure * 0.22 + bodyAngle * 0.025 + mobility * 0.045) + weakFoot * 0.03;
  const error = kind === 'shot' && neutral && match.teamSize === 11 ? maximumError * .72 : maximumError;
  const precision = modifier === 'precision';
  const powerShot = modifier === 'power';
  const appliedError = kind === 'shot' ? error * (precision ? .47 : powerShot ? 1.53 : 1) : error;
  let adjustedAngle = angle + (nextRandom(match) * 2 - 1) * appliedError;
  let curve = 0;
  let lift = 0;
  let velocity = 6 + force * 30 + technique * 3;
  if (kind === 'shot') {
    velocity = 21 + force * 25 + technique * 5;
    if (assistAllowed) lift = 1.1 + force * 1.85;
    if (powerShot) {
      velocity = 33 + force*17 + technique*6;
      lift = 1.2 + force*6.6;
    } else if (precision) {
      velocity *= .78;
      lift *= .6;
    } else if (modifier === 'chip') {
      lift = 7.7 + force*3.1;
      velocity = 9.5 + force*13.8;
    } else if (modifier === 'curl') {
      velocity *= .84;
      lift = 3.2 + force*3.5;
      curve = (match.player.foot === 'left' ? 1 : -1)*(.35+technique*.52);
      const travel = Math.hypot(W-relativeX(match,user.x), H/2-user.y)/velocity;
      adjustedAngle -= curve * Math.min(.38,travel*.46);
    }
  }
  if(standard && modifier!=='chip'){
    // playerKick releases the ball 70 cm along the chosen line from the taker.
    const travel=Math.hypot(standard.x-user.x,standard.y-user.y)-.7;
    velocity=(standard.pk?20:17)+force*(modifier==='power'?29:19)+technique*4;
    const time=-Math.log(Math.max(.05,1-AIR_DRAG*travel/velocity))/AIR_DRAG;
    lift=(standard.height-.13+.5*GRAVITY*time*time)/time;
    const bend=modifier==='curl'?curve:0;
    adjustedAngle=Math.atan2(standard.y-user.y,standard.x-user.x)-bend*time*.46+
      (nextRandom(match)*2-1)*appliedError;
  }
  if (kind === 'through') velocity = 14 + force * 27 + technique * 2;
  if (kind === 'cross') {
    lift = 7.3 + force * 5.2;
    velocity = 12.5 + force * 16;
    if (neutral && Number.isFinite(gap)) {
      const flightTime = lift * 2 / GRAVITY;
      const travelFactor = (1 - Math.exp(-AIR_DRAG * flightTime)) / AIR_DRAG;
      velocity = clamp(velocity * 0.42 + gap / travelFactor * 0.58, 12, 31);
    }
  }
  if (kind === 'pass' && (neutral || !match.practice) && Number.isFinite(gap)) {
    velocity = clamp(velocity * .53 + (11 + gap * .57) * .47, 10, 34);
  }
  user.target = null;
  playerKick(match, user, Math.cos(adjustedAngle), Math.sin(adjustedAngle), velocity, kind, receiver?.id ?? null, true, lift);
  ball.curve = curve;
  return true;
}

function laneClearance(match, passer, target, reading = false) {
  const dx = target.x - passer.x;
  const dy = target.y - passer.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 0.1) return 0;
  let gap = Infinity;
  for (const opponent of match.players) {
    if (opponent.side === passer.side) continue;
    const projected = clamp(((opponent.x - passer.x) * dx + (opponent.y - passer.y) * dy) / lengthSquared, 0, 1);
    const time = reading ? Math.min(.38, projected * Math.sqrt(lengthSquared) / 30) : 0;
    gap = Math.min(gap, Math.hypot(opponent.x + opponent.vx * time - passer.x - projected * dx,
      opponent.y + opponent.vy * time - passer.y - projected * dy));
  }
  return gap;
}

function passOptions(match, passer) {
  const side = passer.side;
  const dir = attackFor(match, side);
  const offside = offsideExempt(match.episode) ? [] : consideredOffside(match, passer);
  const scoreMargin = side === 'home' ? match.homeScore-match.awayScore : match.awayScore-match.homeScore;
  const protecting = match.minute > 70 && scoreMargin > 0;
  const chasing = match.minute >= 70 && scoreMargin < 0;
  const minimumGap = passer.id === ACTIVE_ID && match.teamSize === 11 ? 2.45 : 4;
  const readsOpponent = match.teamSize === 11 && !manual(match,passer) && match.episode.controlled;
  const last = match.episode.lastPasser;
  const plan = match.tactics?.[side];
  const openPlay = continuous(match);
  const difficulty = side === match.ownSide ? 1 : difficultyProfile(match.difficulty).decisionQuality;
  const trait = key => 50 + (footballerTrait(passer, key) - 50) * difficulty;
  const intelligence = trait('intelligence');
  const reading = trait('reading');
  const teamwork = trait('teamwork');
  const ego = trait('ego');
  const throughSkill = trait('throughBall');
  const longBall = plan?.direct || plan?.wide && Math.abs(passer.y - H/2) > 16;
  return match.players.filter(player => player.id !== passer.id && player.side === side &&
    player.role !== 'gk' && distance(passer, player) < (longBall ? 55 : 40) && distance(passer, player) > minimumGap)
    .map(player => {
      const advance = (player.x - passer.x) * dir;
      const gap = laneClearance(match, passer, player, readsOpponent);
      // A receiver moving behind a screen needs space to turn. A lane can
      // close before the kick reaches its destination.
      const freedom = openPlay ? match.players.reduce((d,rival)=>rival.side===side ? d :
        Math.min(d,Math.hypot(rival.x-player.x,rival.y-player.y)),10) : 0;
      const recycle = openPlay && (passer.role==='gk' || passer.role==='mid' && !chasing && plan?.control);
      const short = recycle && player.role==='def' && distance(passer,player)<25 ? 4.7 : 0;
      const space = openPlay ? Math.min(freedom,8)*.55 - (gap<1.6 ? 3.75 : 0) : 0;
      const movingUser = player.id === ACTIVE_ID && (player.target || player.drive);
      const opens = movingUser && (player.vx * dir > 2 || Math.abs(player.vy) > 2);
      const callBonus = player.id === ACTIVE_ID && match.episode.callTimer > 0 ? (opens ? 8.5 : 6.8) : 0;
      const teammateBonus = movingUser ? 2.3 : 0;
      const returnBonus = movingUser && match.episode.lastPasser?.from === ACTIVE_ID ? 2.6 : 0;
      const verticalCounter = match.episode.defending && player.side !== match.ownSide && player.role === 'st';
      const risk = openPlay ? plan?.risk ?? 0 : match.teamSize === 11
        ? chasing ? .19 : protecting ? -.24 : 0
        : match.episode.highRisk ? .15 : 0;
      const runBias = verticalCounter || match.episode.counter && player.side !== match.ownSide && player.role === 'st' ? 4 : 0;
      const style = player.side === match.ownSide ? match.episode.style : clubFor(match, player.side).style;
      const wingBias = player.role === 'wing' && style === 'Быстрые фланги' ? 1.25 : 0;
      const centerBias = player.role === 'mid' && style === 'Игра через центр' ? 1.25 : 0;
      const repeated = readsOpponent && last?.to === passer.id && last.from === player.id && !callBonus && !returnBonus;
      const goalDistance = Math.hypot(W - scaledX(dir,player.x), H/2-player.y);
      const attackingThird = openPlay && scaledX(dir,passer.x)>75;
      const cutback = attackingThird ? clamp((23-goalDistance)*.35,-4,5) : 0;
      const switchSide = openPlay && longBall && Math.abs(player.y-passer.y) > 33 ? 3.5 : 0;
      const backwards = openPlay && !protecting && advance < -5 && !attackingThird ? 2 : 0;
      const idle = manual(match,player) && openPlay && !movingUser && !callBonus && !attackingThird ? 1 : 0;
      const progressBias = Math.max(0, advance) * (throughSkill - 50) * 0.018;
      const teamworkBias = (teamwork - 50) * 0.025;
      const selfishness = (ego - 50) * 0.018;
      const pressureError = Math.max(0, 3.8 - gap) * (50 - reading) * 0.026;
      const scanError = ((player.number ?? 0) % 7 - 3) * (100 - intelligence) * 0.006;
      return {
        player, gap, offside: offside.includes(player.id),
        value: Math.min(gap,4) * (protecting ? 2.6 : 2.1) + advance * (.21 + risk) - distance(player,passer) * .055 +
          short + space + callBonus + teammateBonus + returnBonus + wingBias + centerBias + runBias - (repeated ? 2.8 : 0) -
          (offside.includes(player.id) ? 16 : 0) + cutback + switchSide - backwards - idle +
          progressBias + teamworkBias - selfishness - pressureError - scanError,
      };
    }).sort((a, b) => b.value - a.value);
}

function leadPass(match, passer, receiver, applyOffside = true) {
  const gap = distance(passer, receiver);
  const pace = continuous(match) ? clamp(16 + gap * .67,17,40) : clamp(14 + gap * 0.61, 15, 36);
  const drag = -Math.log(rolling(match));
  const prediction = { x: receiver.x, y: receiver.y };
  for (let iteration = 0; iteration < 3; iteration++) {
    const travel = -Math.log(Math.max(0.29, 1 - distance(passer, prediction) * drag / pace)) / drag;
    const leadTime = receiver.id === ACTIVE_ID && receiver.drive ? Math.min(travel * .73, .79) : continuous(match) ? Math.min(.60,travel*.75) : travel;
    prediction.x = clamp(receiver.x + receiver.vx * leadTime, 1, W - 1);
    prediction.y = clamp(receiver.y + receiver.vy * leadTime, 1, H - 1);
    if (receiver.target && distance(receiver, receiver.target) < Math.hypot(receiver.vx, receiver.vy) * travel) {
      prediction.x = receiver.target.x;
      prediction.y = receiver.target.y;
    }
  }
  const e = match.episode;
  const called = receiver.id === ACTIVE_ID && e.callTimer>0 && !match.practice;
  const plan = match.tactics?.[passer.side];
  const dir = attackFor(match,passer.side);
  const pressureRelief = continuous(match) && gap>16 && !called &&
    laneClearance(match,passer,receiver,true)<3.05 && nextRandom(match)<.75;
  const cross = pressureRelief || (called && e.callKind === 'cross') || (continuous(match) && !called &&
    ((gap>34 && (plan.direct || plan.wide)) || (scaledX(dir,passer.x)>75 && Math.abs(passer.y-H/2)>14 &&
    scaledX(dir,receiver.x)>79 && Math.abs(receiver.y-H/2)<10 && gap > 13 && nextRandom(match)<(plan.wide ? .76 : .44))));
  const through = called && e.callKind === 'through';
  if (through) {
    prediction.x = clamp(prediction.x + dir*2.35, 1, W-1);
    e.runAssist ??= { kind:'run', until:e.elapsed+1.3 };
  }
  if (called) e.callTimer=0;
  if (cross) {
    const time = clamp(.82+gap/60,1.10,1.58);
    const travel = (1-Math.exp(-AIR_DRAG*time))/AIR_DRAG;
    const dx = receiver.x + receiver.vx*time*.42 - passer.x;
    const dy = receiver.y + receiver.vy*time*.42 - passer.y;
    playerKick(match,passer,dx,dy,clamp(Math.hypot(dx,dy)/travel,6,40),'cross',receiver.id,applyOffside,time*GRAVITY*.5);
  } else {
    playerKick(match, passer, prediction.x - passer.x, prediction.y - passer.y, pace, through ? 'through':'pass', receiver.id, applyOffside);
  }
}

function deliverSetPiece(match, taker) {
  const e = match.episode;
  const {kind = 'corner'} = e.setPiece ?? {};
  const dir = attackFor(match, taker.side);
  const exempt = offsideExempt(e) || kind === 'corner';
  if (kind === 'kickoff') {
    const mid = match.players.find(p => p.side===taker.side && p.slot==='mid');
    if (mid) return playerKick(match,taker,mid.x-taker.x,mid.y-taker.y,15,'pass',mid.id,false);
  }
  if (kind === 'penalty') {
    e.setPiece = null;
    e.penaltyInFlight = true;
    const side = nextRandom(match) < .5 ? 1 : -1;
    playerKick(match, taker, dir * 11, side * (1.7 + nextRandom(match) * 1.25), 31 + (taker.level ?? 65) * .17, 'shot', null, false, 1.6);
    return;
  }
  const furthest = kind === 'throw' ? 23 : kind === 'goal-kick' ? 27 : 36;
  const options = passOptions(match, taker).filter(({player, offside}) => !offside && distance(taker, player) < furthest);
  const call = options.find(option => option.player.id === ACTIVE_ID && e.callTimer > 0 && option.gap > 1.35);
  const striker = match.players.find(player => player.side === taker.side && player.slot === 'striker');
  const target = call?.player || (kind === 'corner' ? striker : options[0]?.player) ||
    match.players.filter(player => player.side === taker.side && player.id !== taker.id && player.role !== 'gk')
      .sort((a, b) => distance(a, taker) - distance(b, taker))[0];
  e.setPiece = null;
  e.cornerFor = null; // Existing saves can still be waiting for this kick.
  e.callTimer = 0;
  if (!target) {
    endSoon(match, 'Розыгрыш завершён', 'end');
    return;
  }
  if (kind === 'corner' || kind === 'throw') {
    const throwIn = kind === 'throw';
    const lead = throwIn ? .32 : .68;
    const dx = target.x + target.vx * lead - taker.x;
    const dy = target.y + target.vy * lead - taker.y;
    const speed = clamp(Math.hypot(dx, dy) * (throwIn ? 1.1 : .79), throwIn ? 11 : 17, throwIn ? 26 : 31);
    playerKick(match, taker, dx, dy, speed, throwIn ? 'pass' : 'cross', target.id, false, throwIn ? 4.7 : 9.5);
    if (throwIn) startPose(taker, 'throw', .4);
  } else {
    leadPass(match, taker, target, !exempt);
  }
}

function goalkeeperPressure(match,owner) {
  return match.players.some(p=>p.role==='gk' && p.side!==owner.side && distance(p,owner)<7);
}

function automatedKick(match, owner) {
  const e = match.episode;
  if (practiceDecision(match, owner)) return;
  if (e.setPiece?.takerId === owner.id || e.cornerFor === owner.id) {
    deliverSetPiece(match, owner);
    return;
  }
  const own = owner.side === match.ownSide;
  const dir = attackFor(match, owner.side);
  const goalX = dir > 0 ? W : 0;
  const depth = scaledX(dir, owner.x);
  const goalDistance = Math.hypot(goalX - owner.x, H / 2 - owner.y);
  const openPlay = continuous(match);
  const plan = match.tactics?.[owner.side];
  const quality = owner.side === match.ownSide ? 1 : difficultyProfile(match.difficulty).decisionQuality;
  const trait = key => 50 + (footballerTrait(owner, key) - 50) * quality;
  const keeper = match.players.find(player => player.side !== owner.side && player.role === 'gk');
  const longShot = trait('longShot');
  const targetRange = (openPlay ? (plan.direct || plan.need > 0 ? 26 : 24) - plan.patience*5 : 27) + (longShot - 50) * 0.12;
  const canShoot = depth > 77 - (longShot - 50) * 0.10 && goalDistance < targetRange &&
    Math.abs(owner.y - H / 2) < Math.min(16, 5+(W-depth)*.56);
  const toward = keeper && keeper.y >= H / 2 ? -1 : 1;
  const error = openPlay ? (nextRandom(match)-.5)*(.8+goalDistance*.13)*clamp((115-owner.level)/48,.41,1.5) : 0;
  const targetGoal = { x: goalX, y: H / 2 + toward * (2.1 + nextRandom(match)) + error };
  const clearShot = canShoot && laneClearance(match, owner, {
    x: goalX - dir * 6,
    y: owner.y + (targetGoal.y - owner.y) * Math.max(0, (goalDistance - 6) / goalDistance),
  }) > 1.25;
  const options = passOptions(match, owner);
  const best = options[0];
  const human = actor(match, ACTIVE_ID);
  const humanOption = options.find(option => option.player.id === ACTIVE_ID);
  const protection = e.elapsed < (e.wingChannel ? 2.6 : 3.25) && own && !e.controlled;
  const calledOpen = humanOption && !humanOption.offside && humanOption.gap > (e.protectScore ? 2.05 : 1.35) &&
    e.callTimer > 0 && humanOption.value >= (best?.value ?? 0) - (e.highRisk ? 3.1 : 1.3);
  const calledLoft = humanOption && !humanOption.offside && e.callTimer>0 && e.callKind==='cross' && distance(owner,human)>10;
  if (calledLoft || (calledOpen && !(clearShot && goalDistance<10)) ||
     (!e.wingChannel && protection && humanOption && !humanOption.offside && humanOption.gap > 1.25 && e.callTimer > 0)) {
    leadPass(match, owner, human);
    return;
  }
  const behind = owner.side === 'home' ? match.homeScore < match.awayScore : match.awayScore < match.homeScore;
  const selfishShotBias = (trait('ego') - 50) * 0.035 + (longShot - 50) * 0.045 + (trait('risk') - 50) * 0.018;
  const betterLook = !protection && !behind && match.teamSize === 11 && best && !best.offside &&
    best.gap > 2.0 && distance(best.player, targetGoal) + 5.5 + selfishShotBias < goalDistance;
  if ((clearShot || openPlay && canShoot && goalDistance<18-plan.patience*4) && !betterLook && (!protection || goalDistance < 9)) {
    playerKick(match, owner, goalX - owner.x, targetGoal.y - owner.y, 31 + nextRandom(match) * 13, 'shot');
    return;
  }
  if (own && e.callTimer > 0 && !calledOpen && !match.practice && human) {
    e.notice = 'Линию закрыли · предложи себя в ноги';
    e.noticeUntil = e.elapsed + .95;
  }
  if (openPlay && owner.role!=='gk' && match.ball.age<2.35) {
    const space = laneClearance(match,owner,{x:owner.x+dir*6,y:owner.y+(34-owner.y)*.14}, true);
    const passive = best && (best.player.x-owner.x)*dir < (plan.control ? 1 : 7);
    const carryThreshold = 2.25 - (trait('dribble') - 50) * 0.012;
    if (space>carryThreshold && (!best || passive || best.gap<1.6 || (depth>69 && !calledOpen)) && depth<91 && !canShoot) return;
  }
  if (best && !best.offside && (best.gap > 1.05 || openPlay && (owner.role==='gk' || match.ball.age>1.3)) &&
      (!protection || !e.wingChannel && best.player.id === ACTIVE_ID)) {
    leadPass(match, owner, best.player);
    return;
  }
  if (canShoot && e.elapsed > (behind ? 4.6 : 6.1) && (!openPlay || goalkeeperPressure(match,owner) || match.ball.age>.75)) {
    playerKick(match, owner, goalX - owner.x, targetGoal.y - owner.y, 35, 'shot');
  } else if (openPlay && match.ball.age>3.1) {
    playerKick(match,owner,dir*22,H/2-owner.y,31,'through',null,true,6.6);
  }
}

function desiredForKeeper(match, player, owner) {
  const goalX = attackFor(match, player.side) > 0 ? 0 : W;
  const dir = goalX === 0 ? 1 : -1;
  const ball = match.ball;
  if (match.episode.setPiece?.kind === 'penalty') return {x: goalX + dir * .45, y: H / 2};
  const depth = Math.abs(ball.x - goalX);
  if (continuous(match)) {
    if (owner?.id===player.id) return {x:goalX+dir*6,y:34};
    const intercept = ball.landing ?? {x:ball.x+ball.vx*.26,y:ball.y+ball.vy*.26};
    const sweeper = !owner && ball.flight?.kind !== 'shot' && ball.flight?.side !== player.side &&
      Math.abs(intercept.x-goalX) < 18 && Math.abs(intercept.y-34)<12;
    if (sweeper && distance(player,intercept)<8) return intercept;
    if (owner && owner.side !== player.side && depth<12 && Math.abs(ball.y-34)<10 &&
        distance(player,owner)<6) return {x:owner.x-dir*.66,y:owner.y};
    if (depth>42) return {x:goalX+dir*clamp((depth-33)*.22,3,14),y:34+(ball.y-34)*.14};
  }
  const approaching = Math.abs(ball.vx) > 0.5 && ball.vx * dir < 0;
  const projectedY = approaching ? ball.y + ball.vy * (goalX - ball.x) / ball.vx : ball.y;
  const patient = match.tactics?.[player.side]?.patience||0;
  const influence = approaching ? continuous(match) ? .52+patient*.095 : .68 : .31;
  const advance = depth < 25 ? clamp(1.7 + (24 - depth) * 0.18, 1.7, 5) : 1.7;
  const desiredY = H / 2 + clamp((projectedY - H / 2) * influence, -3.2, 3.2);
  return owner?.side === player.side && owner.role !== 'gk'
    ? { x: goalX + dir * 3.5, y: H / 2 }
    : { x: goalX + dir * advance, y: desiredY };
}

function attackingShape(match, player, owner, dir) {
  const { ball, episode: e } = match;
  const depth = scaledX(dir, ball.x);
  const line = Math.max(defensiveLine(match, player.side, dir), depth);
  const attack = (x, y) => ({ x: scaledX(dir, x), y });
  const flank = ball.y >= H / 2 ? 1 : -1;
  const winger = owner.slot === 'wing' || owner.slot === 'far';
  const wide = Math.abs(ball.y - H / 2) > 13;
  const leading = owner.vx * dir > 1.4;
  const switches = player.anchorY > H / 2 ? 1 : -1;
  if (depth > 55) {
    if (player.slot === 'striker') {
      const step = match.players.some(defender => defender.side !== player.side &&
        (defender.slot === 'back' || defender.slot === 'cover') && distance(defender, owner) < 7 &&
        scaledX(dir, defender.x) < line - 2.8);
      const initiative = footballerTrait(player, 'initiative');
      const spaceHunter = ['speed-forward', 'box-poacher'].includes(player.archetype);
      const run = wide && (depth > 73 || leading || initiative > 70 || spaceHunter) || step;
      const shoulder = Math.min(Math.max(depth + (run ? 17 : 10), 66), line - (run ? .65 : 2.6), 96);
      const nearPost = run ? 2.8 : 4.7;
      return attack(shoulder, H / 2 + flank * (wide ? nearPost : -1.6));
    }
    if (player.slot === 'support') {
      const setback = winger || wide ? 7.5 : 6;
      return attack(clamp(depth - setback, 55, 85), H / 2 + flank * (wide ? 8.5 : -8));
    }
    if (player.slot === 'pivot' || player.slot === 'mid') {
      const side = player.slot === 'mid' ? flank : -flank;
      return attack(clamp(depth - (player.slot === 'mid' ? 14 : 22), 43, 74), H / 2 + side * 4.5);
    }
    if (player.role === 'wing') {
      const farPost = wide && flank !== switches && depth > 74;
      const width = footballerTrait(player, 'width');
      const cutInside = ['inverted-winger', 'inside-forward'].includes(player.archetype);
      const lane = cutInside ? 17 : clamp(24 + (width - 50) * 0.12, 16, 29);
      return farPost ? attack(Math.min(line - 1.1, 96), H / 2 + switches * 5.3) :
        attack(Math.min(Math.max(depth + (e.highRisk ? 8 : 5), 56), line - 2.9), H / 2 + switches * lane);
    }
  }
  if (e.counter && !e.defending && player.side !== match.ownSide) {
    if (player.slot === 'striker') return attack(Math.min(Math.max(depth + 18, 30), line - 1), H / 2 - flank * 6);
    if (player.role === 'wing') return attack(Math.min(Math.max(depth + 11, 24), line - 2), H / 2 + switches * 25);
    if (player.slot === 'support') return attack(Math.min(Math.max(depth + 8, 21), line - 2), H / 2 + flank * 7);
  }
  return null;
}

function meetPass(match, player) {
  const { ball } = match;
  if (ball.landing && ball.landing.time < 1.65) return ball.landing;
  const drag = -Math.log(rolling(match));
  const runPace = 6.4 + clamp(((player.level ?? 60) - 60) / 30, -.6, 1);
  let best = { x: ball.x, y: ball.y };
  let gap = Infinity;
  for (let time = .16; time <= 1.74; time += .16) {
    const travel = (1 - Math.exp(-drag * time)) / drag;
    const point = { x: ball.x + ball.vx * travel, y: ball.y + ball.vy * travel };
    if (point.x <= .5 || point.x >= W - .5 || point.y <= .55 || point.y >= H - .55) break;
    const required = distance(player, point) - runPace * time;
    if (required < .75) return point;
    if (required < gap) {
      best = point;
      gap = required;
    }
  }
  return best;
}

// A 4-3-3 morphs into a 2-3-5 or a compact block. Targets move in the
// team's attacking coordinates, so a change of ends also swaps the flanks.
function blockPosition(match, player, attacking) {
  const dir = attackFor(match,player.side);
  const {ball,episode:e} = match;
  const plan = match.tactics[player.side];
  const depth = scaledX(dir,ball.x);
  const lane = ball.y-34;
  const side = (['wing','rightback','back'].includes(player.slot) ? 1 : -1)*dir;
  const wingSide = lane*side > 0;
  const target = (depth, width) => ({x:scaledX(dir,clamp(depth,.8,100)),y:34+clamp(width,-30.5,30.5)});
  const fb = player.slot==='rightback' || player.slot==='leftback';
  if (!attacking) {
    const base = clamp(depth*.73-3 + plan.line,4,plan.deep ? 32 : 46);
    if (player.role==='def') {
      const wide = fb && wingSide && Math.abs(lane)>14;
      const close = clamp(depth/52,.44,1);
      const y = side*(fb ? 20 : 6.6)*close + lane*(wide ? .49 : .24);
      const mark = match.players.find(p=>p.side!==player.side && (fb ?
        p.role==='wing' && side*(p.y-34)>0 : p.role==='st' && side*(p.y-34)>=0));
      const cover = mark && Math.abs(mark.y-34-y)<12 && Math.abs(mark.x-scaledX(dir,base))<10;
      return target(base+(wide ? 2 : 0),cover ? y*.42+(mark.y-34)*.58 : y);
    }
    if (player.slot==='pivot') return target(base+6,lane*.43);
    if (player.role==='mid') return target(base+12,(player.slot==='mid' ? 8 : -8)*dir+lane*.4);
    if (player.role==='wing') return target(base+17+(plan.counter?6:0),side*17+lane*.30);
    return target(base+27+(plan.counter?7:0),lane*.2);
  }
  const line = Math.max(depth,defensiveLine(match,player.side,dir),52);
  const fwd = n => Math.min(n,Math.max(depth-3, line-1.6),97);
  if (player.role==='def') {
    const overlap = fb && wingSide && depth>44 && depth<84 && !plan.deep && Math.abs(lane)>10;
    if (overlap) return target(fwd(depth+(plan.wide ? 9 : 1)),side*27);
    const base = clamp(depth*(fb?.82:.61)-(fb ? 6 : 8)+plan.line,9,fb?64:49);
    return target(base,side*(fb?22:8)+lane*.2);
  }
  if (player.slot==='pivot') return target(clamp(depth-14,22,66),-lane*.14);
  if (player.slot==='mid') return target(clamp(depth+4,30,78),dir*9+lane*.35);
  if (player.slot==='support') return target(fwd(clamp(depth+10,34,88)),-dir*10+lane*.28);
  if (player.role==='wing') {
    const run = plan.counter || plan.direct || plan.wide;
    return target(fwd(depth+(run ? 24:15)),side*(plan.wide ? 26 : 20)+lane*.12);
  }
  return target(fwd(Math.max(depth+20,48)), -lane*.14+Math.sin(e.elapsed*.83)*3.2);
}

function desiredForField(match, player, owner, challenger, rivalChallenger) {
  const ball = match.ball;
  const dir = attackFor(match, player.side);
  const e = match.episode;
  if(player.wall && userRestart(match)==='free-kick')return player;
  if (player.id === e.setPiece?.takerId || player.id === e.cornerFor) return player;
  if (manual(match,player)) {
    if (e.slideTime>0 && e.slideVector) return {x:player.x+5*e.slideVector.x,y:player.y+5*e.slideVector.y};
    if (e.feint?.until>e.elapsed && (owner===player || e.feint.kind==='push')) {
      const n = ['shield','fake'].includes(e.feint.kind) ? 0 : 6;
      return {x:player.x+e.feint.x*n,y:player.y+e.feint.y*n};
    }
    if (player.drive) return { x: player.x + player.drive.x * 6, y: player.y + player.drive.y * 6 };
    if (e.contain && owner && owner.side !== player.side) {
      const ownGoalX = match.attackDir > 0 ? 0 : W;
      const goalDx = ownGoalX - owner.x;
      const goalDy = H / 2 - owner.y;
      const length = Math.max(1, Math.hypot(goalDx,goalDy));
      return { x:owner.x + goalDx/length*3.1, y:owner.y + goalDy/length*3.1 };
    }
    if (e.pressTime > 0 && owner?.side !== player.side) {
      return { x: ball.x + ball.vx * 0.13, y: ball.y + ball.vy * 0.13 };
    }
    if (e.runAssist?.until>e.elapsed && owner!==player) {
      const kind = e.runAssist.kind;
      if (kind==='home') return blockPosition(match,player,false);
      if (kind==='cover' && owner && owner.side!==player.side) {
        const best = passOptions(match,owner).find(o=>!o.offside)?.player;
        if (best) return {x:owner.x*.48+best.x*.52,y:owner.y*.48+best.y*.52};
      }
      if (kind==='run' && (!owner || owner.side===player.side)) {
        const through = ball.flight?.targetId===player.id;
        if (through) return meetPass(match,player);
        const line = Math.max(W/2,scaledX(dir,ball.x),defensiveLine(match,player.side,dir));
        return {x:scaledX(dir,Math.min(line-.85,scaledX(dir,player.x)+9)),y:player.y};
      }
    }
    return player.target ?? player;
  }
  const practiceTarget = practiceMovement(match, player, owner);
  if (practiceTarget) return practiceTarget;
  if (player.role === 'gk') return desiredForKeeper(match, player, owner);
  if (e.setPiece && owner && e.setPiece.side !== player.side) {
    const clearance = e.setPiece.kind === 'throw' ? 2.25 : 9.15;
    const gap = distance(player, owner);
    if (gap < clearance) {
      const direction = gap > .1 ? Math.atan2(player.y - owner.y, player.x - owner.x) : Math.PI / 2;
      return {x:owner.x + Math.cos(direction) * clearance, y:owner.y + Math.sin(direction) * clearance};
    }
    return {x:player.x, y:player.y};
  }
  if (e.wingChannel && !e.controlled && owner?.side === match.ownSide && player.side !== owner.side &&
      player.slot === 'leftback') {
    const shift = clamp(e.elapsed / 1.15, 0, 1);
    const handoff = clamp((e.elapsed - 1.6) / 1.1, 0, 1);
    return { x:scaledX(match.attackDir,77 - shift * 3.4 + handoff * 9),
      y:54 - shift * 8 + handoff * 13.2 };
  }
  const coveringCenter = !e.controlled && e.kind === 'attack' && match.player.position === 'rw' &&
    player.side !== match.ownSide && player.slot === 'back' && e.elapsed < 2;
  if (coveringCenter) {
    return { x: player.anchorX - dir * 1.1, y: player.anchorY + (H / 2 - player.anchorY) * 0.55 };
  }
  if (player.id === ball.ownerId) {
    if (continuous(match)) {
      const near = challenger && distance(challenger,player)<6 && (challenger.x-player.x)*dir > -2;
      const turn = near ? (player.y<challenger.y ? -5 : 5) : 0;
      const narrow = Math.abs(player.y-34)>12 && scaledX(dir,player.x)>78;
      return {x:player.x+dir*(narrow?4:7), y:clamp(player.y+(34-player.y)*(narrow?.49:.12)+turn,3,H-3)};
    }
    const targetDepth = (player.side === match.ownSide && !e.controlled) ? 72 : 93;
    const goingForward = (scaledX(dir, player.x) < targetDepth);
    if (match.teamSize === 11 && e.counter && player.side !== match.ownSide) {
      const nearest = challenger && distance(challenger, player) < 7 ? challenger : null;
      const flee = nearest ? (player.y < nearest.y ? -1 : 1) * 5.5 : (H / 2 - player.y) * .17;
      return { x: player.x + (goingForward ? dir * (nearest ? 6 : 8) : 0), y: clamp(player.y + flee, 4, H - 4) };
    }
    return { x: player.x + (goingForward ? dir * 8 : 0), y: player.y + (H / 2 - player.y) * 0.28 };
  }
  if (!owner && player.id === challenger?.id) {
    if (match.teamSize === 11 && ball.flight?.targetId === player.id && passKind(ball.flight.kind)) {
      return meetPass(match, player);
    }
    if (ball.landing && ball.landing.time < 1.65) return ball.landing;
    return { x: ball.x + ball.vx * 0.20, y: ball.y + ball.vy * 0.20 };
  }
  if (!owner && player.id === rivalChallenger?.id) {
    return { x: ball.x + ball.vx * 0.11, y: ball.y + ball.vy * 0.11 };
  }
  if (continuous(match)) {
    const ourBall = (owner?.side ?? ball.flight?.side ?? actor(match,ball.lastTouchId)?.side) === player.side;
    const plan = match.tactics[player.side];
    if (owner && !ourBall) {
      if (player===challenger) {
        const reading = footballerTrait(player, 'reading');
        const aggression = footballerTrait(player, 'aggression');
        const meet = plan.deep && scaledX(dir,ball.x)>42 && ball.age<1.6 ? 2.4 :
          .42 + clamp((reading + aggression - 100) * .012, -.28, .62);
        return {x:owner.x+owner.vx*.18-dir*meet,y:owner.y+owner.vy*.16};
      }
      if (player===rivalChallenger && (plan.pressing || plan.need>.6 || distance(player,owner)<9)) {
        const side = player.y<owner.y ? -1 : 1;
        const aggression = footballerTrait(player, 'aggression');
        const bite = clamp((aggression - 50) * 0.025, -0.75, 0.9);
        return {x:owner.x-dir*(plan.pressing?2.45:5)+dir*bite,y:owner.y+side*(3.1-bite*.4)};
      }
    }
    const shape = ourBall && owner && attackingShape(match,player,owner,dir);
    return shape || blockPosition(match, player, ourBall);
  }
  if (owner && owner.side !== player.side && match.teamSize === 11 && player.role === 'def' &&
      ![challenger?.id,rivalChallenger?.id].includes(player.id)) {
    const fullback = player.slot === 'rightback' || player.slot === 'leftback';
    const ownDepth = scaledX(dir,ball.x);
    const slotDepth = fullback ? 21 : 18;
    const nominalY = fullback ? (player.anchorY > H/2 ? 56 : 12) : player.anchorY;
    if (e.counter || ownDepth < 56) return {
      x:scaledX(dir,clamp(ownDepth-9,slotDepth,57)),
      y:clamp(nominalY + (ball.y-H/2)*(fullback ? .22 : .39), 7, H-7),
    };
  }
  if (owner?.side === player.side && match.teamSize === 11) {
    const shape = attackingShape(match, player, owner, dir);
    if (shape) return shape;
  }
  if (owner?.side === player.side && match.teamSize !== 11 && scaledX(dir, ball.x) > 56) {
    const userWithBall = owner.id === ACTIVE_ID;
    const centerBias = ball.y > H / 2 ? 1 : -1;
    const line = Math.max(scaledX(dir, ball.x), defensiveLine(match, player.side, dir));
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
    if (match.teamSize === 11 && player.id === rivalChallenger?.id && player.role === 'def' &&
        Math.abs(owner.y - H / 2) > 13) {
      const depth = scaledX(dir, owner.x);
      return { x: scaledX(dir, clamp(depth - 8, 14, 53)), y: clamp(player.anchorY + (owner.y - H / 2) * .25, 7, H - 7) };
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
  const ownField = match.players.filter(player => !manual(match,player) && player.role !== 'gk');
  const square = p => (p.x-ball.x)**2+(p.y-ball.y)**2;
  const near = ownField.sort((a, b) => square(a) - square(b));
  const challenger = near.find(player => owner ? player.side !== owner.side :
    !ball.flight || player.side === ball.flight.side);
  const intended = !owner && actor(match, ball.flight?.targetId);
  const target = intended && !manual(match,intended) ? intended : challenger;
  const rivalChallenger = near.find(player => player.id !== target?.id &&
    (owner ? player.side !== owner.side : player.side !== target?.side));
  const fitness = skill(match, 'stamina');
  const dueToMinutes = clamp((match.minutesPlayed - 40) / 70, 0, 1) * (1 - fitness);
  const fatigue = (match.player.fatigue ?? 0) / 100;
  const maxEnergy = initialStamina(match.player);
  match.stamina ??= maxEnergy;
  for (const player of match.players) {
    const isUser = player.id === ACTIVE_ID;
    const desired = desiredForField(match, player, owner, target, rivalChallenger);
    const dx = desired.x - player.x;
    const dy = desired.y - player.y;
    const gap = Math.hypot(dx, dy);
    const fresh = 1 - fatigue * 0.22 - dueToMinutes * 0.30 - clamp((30 - match.stamina) / 155, 0, .20);
    const basePace = 6.5 + skill(match, 'pace') * 5.0;
    const dribblePace = 0.72 + skill(match, 'control') * 0.16;
    const plan = match.tactics?.[player.side];
    const pressing = continuous(match)
      ? clamp((player.level-66)/36,-.45,.78) + (plan.pressing && player===challenger ? .5 : 0)
      : match.ownSide === player.side ? 0 : e.pressure;
    let speed = isUser ? basePace * fresh : player.role === 'gk' ? 3.75 + pressing * 0.75
      : clamp(6.75 + pressing + ((player.level ?? 60) - 60) / 75, 5.6, 8.1);
    if (owner?.id === player.id) speed *= isUser ? dribblePace : 0.66;
    if (continuous(match) && player.role==='gk' && !owner) speed *= 1.22;
    if (!isUser && continuous(match) && gap<3 && player!==challenger) speed = Math.min(speed, gap*2.7);
    if (isUser) {
      if (match.autopilot) speed *= .78;
      const dash = player.drive?.sprint || (e.pressTime > 0 && owner?.side !== player.side) ||
        (e.runAssist?.kind==='run' && e.runAssist.until>e.elapsed);
      const moving = gap > .25;
      if (match.stamina <= 5) player.sprintExhausted = true;
      if (match.stamina >= 16) player.sprintExhausted = false;
      player.sprinting = Boolean(dash && moving && !player.sprintExhausted);
      if (player.sprinting) {
        speed *= owner?.id === player.id ? 1.22 : 1.33;
        match.stamina -= dt * (13.8 - fitness * 4.5);
      } else {
        match.stamina += dt * (moving ? 2.8 + fitness : 8.5 + fitness * 2.3);
      }
      match.stamina = clamp(match.stamina, 0, maxEnergy);
      speed *= player.drive?.strength ?? 1;
      if (e.slideTime>0) speed = 3.5+e.slideTime*11;
      if (e.feint?.until>e.elapsed && e.feint.kind==='cut') speed = 7+skill(match,'control')*1.6;
    }
    if (e.recovering?.[player.id] > 0) {
      speed *= 0.46;
      e.recovering[player.id] -= dt;
    }
    if ((player.stagger ?? 0) > 0) {
      speed *= .72;
      player.stagger = Math.max(0, player.stagger - dt);
    }
    if (isUser && e.contain && owner && owner.side !== player.side) speed *= .78;
    if ((player.slow ?? 0) > 0) {
      speed *= 0.55;
      player.slow -= dt;
    }
    if (match.teamSize === 11 || isUser && match.practice) {
      const momentum = Math.hypot(player.vx, player.vy);
      const alignment = (dx * player.vx + dy * player.vy) / Math.max(gap * momentum, .01);
      const carrying = owner?.id === player.id;
      player.plantTime = Math.max(0, (player.plantTime ?? 0) - dt);
      if (gap > .5 && momentum > 3.2 && alignment < .24 && !player.plantTime) {
        const brake = alignment < -.36 ? .31 : .56;
        player.vx *= brake;
        player.vy *= brake;
        player.plantTime = (carrying ? .20 : .13) + (1 - alignment) * .04;
        if (!player.pose || player.pose.kind === 'turn') {
          startPose(player, 'turn', player.plantTime + .07);
          player.pose.side = Math.sign(Math.cos(player.heading) * dy - Math.sin(player.heading) * dx) || 1;
        }
      }
      if (player.plantTime > 0) speed *= carrying ? .63 : .76;
    }
    const wanted = gap > 0.06 ? Math.min(speed, gap / dt) : 0;
    const inertia = clamp(1 - ((player.mass??75) - 75)*.006, .79,1.15);
    const agility = isUser ? .75+skill(match,'control')*.38 : 1;
    const easing = Math.min(1, dt * (isUser ? 14 : 9) * inertia * agility * pitchGrip(match));
    player.vx += ((gap ? dx / gap * wanted : 0) - player.vx) * easing;
    player.vy += ((gap ? dy / gap * wanted : 0) - player.vy) * easing;
    if (Math.hypot(player.vx, player.vy) > .5) {
      const desiredHeading = Math.atan2(player.vy,player.vx);
      const delta = Math.atan2(Math.sin(desiredHeading-player.heading),Math.cos(desiredHeading-player.heading));
      if (match.teamSize !== 11 && !(isUser && match.practice) && Math.abs(delta) > 1.2 && !player.pose) {
        startPose(player, 'turn', .20);
      }
      player.heading += delta * Math.min(1,dt*(isUser ? 18 : 12));
    } else if (isUser && e.contain && owner) {
      player.heading = Math.atan2(owner.y-player.y,owner.x-player.x);
    }
    const travel = Math.hypot(player.vx,player.vy);
    player.stride = (player.stride || 0) + travel*dt / Math.min(2.36,.60 + travel*.22) * Math.PI;
    player.x = clamp(player.x + player.vx * dt, 0.5, W - 0.5);
    player.y = clamp(player.y + player.vy * dt, 0.55, H - 0.55);
    if (isUser && player.target && gap < 0.25) player.target = null;
    if (isUser && player.targetStart && owner?.side === match.ownSide && owner.id !== ACTIVE_ID &&
        !e.runRated && distance(player, player.targetStart) > 5 &&
        distance(player, owner) < 35 && laneClearance(match, owner, player) > 2.0) {
      e.runRated = true;
      e.nextRun = e.elapsed+7;
      action(match, 'runs', 0.16, match.player.position === 'rw'
        ? 'Открылся у боковой и предложил передачу на ход.'
        : 'Освободился от опеки и дал партнёру вариант паса.');
    }
  }
  if (match.teamSize === 11) resolveBodyContacts(match, dt, hooks);
  if (owner) tryTackle(match, owner, hooks, dt);
}

// Short positional correction keeps players shoulder-to-shoulder rather
// than letting them occupy the same point during a challenge.
export function resolveBodyContacts(match, dt = STEP, hooks = {}) {
  const players = match.players;
  const deadBall = match.episode.setPiece?.takerId;
  for (const player of players) player.contactCooldown = Math.max(0, (player.contactCooldown ?? 0) - dt);
  for (let i=0; i<players.length-1; i++) {
    const a=players[i];
    for (let j=i+1; j<players.length; j++) {
      const b=players[j];
      let dx=b.x-a.x, dy=b.y-a.y;
      if (Math.abs(dx)>1.4 || Math.abs(dy)>1.4) continue;
      const minimum = a.side===b.side ? 1.38 : 1.03;
      let gap = Math.hypot(dx,dy);
      if (gap>=minimum) continue;
      if (!gap) {dx=.01;gap=.01;}
      const push = (minimum-gap)*.96/gap;
      const share = a.id===deadBall ? 0 : b.id===deadBall ? 1 : (b.mass??75)/((a.mass??75)+(b.mass??75));
      a.x = clamp(a.x-dx*push*share,.5,W-.5);
      a.y = clamp(a.y-dy*push*share,.55,H-.55);
      b.x = clamp(b.x+dx*push*(1-share),.5,W-.5);
      b.y = clamp(b.y+dy*push*(1-share),.55,H-.55);
      if (a.side === b.side || a.id === deadBall || b.id === deadBall || a.contactCooldown > 0 || b.contactCooldown > 0) continue;
      const nx = dx / gap, ny = dy / gap;
      const closing = Math.max(0, (a.vx-b.vx)*nx + (a.vy-b.vy)*ny);
      if (closing < 3.8) continue;
      const totalMass = (a.mass ?? 75) + (b.mass ?? 75);
      const impulse = Math.min(1.75, (closing - 3.2) * 0.25);
      a.vx -= nx * impulse * (b.mass ?? 75) / totalMass;
      a.vy -= ny * impulse * (b.mass ?? 75) / totalMass;
      b.vx += nx * impulse * (a.mass ?? 75) / totalMass;
      b.vy += ny * impulse * (a.mass ?? 75) / totalMass;
      const stagger = clamp((closing - 3.5) * 0.026, .035, .20);
      for (const player of [a, b]) {
        player.stagger = Math.max(player.stagger ?? 0, stagger);
        player.contactCooldown = .36;
        if (!player.pose || player.pose.time < .11) startPose(player, 'stumble', .32);
        player.pose.side = player === a ? -1 : 1;
      }
      const carrier = actor(match, match.ball.ownerId);
      const challenger = carrier === a ? b : carrier === b ? a : null;
      if (!carrier || !challenger || distance(match.ball, carrier) > 1.34) continue;
      const balance = carrier.id === ACTIVE_ID ? 40 + skill(match, 'control') * 34 :
        40 + (carrier.level ?? 60) * 0.34 + footballerTrait(carrier, 'strength') * 0.18;
      const aggression = footballerTrait(challenger, 'aggression');
      const looseChance = clamp(.025 + (closing - 3.8) * .026 + (aggression - balance) * .0014, 0, .22);
      if (nextRandom(match) >= looseChance) continue;
      const awayX = carrier.x - challenger.x;
      const awayY = carrier.y - challenger.y;
      const awayLength = Math.max(.1, Math.hypot(awayX, awayY));
      Object.assign(match.ball, {
        ownerId: null, kind: 'shoulder', flight: null, landing: null, touch: null,
        vx: carrier.vx * .26 + awayX / awayLength * (2.8 + closing * .48),
        vy: carrier.vy * .26 + awayY / awayLength * (2.8 + closing * .48),
        vz: .18, age: 0, ignoreId: carrier.id, ignoreTime: .18,
        lastTouchId: carrier.id,
      });
      if (carrier.id === ACTIVE_ID) {
        action(match, 'losses', -.18, 'Проиграл борьбу корпусом и потерял мяч.', 'loss');
        match.episode.notice = 'Сбили с мяча · подбери отскок';
        match.episode.noticeUntil = match.episode.elapsed + 1.25;
      } else if (challenger.id === ACTIVE_ID) {
        action(match, 'tackles', .12, 'Выиграл борьбу плечом и выбил мяч на подбор.');
        match.episode.notice = 'Соперник потерял равновесие';
        match.episode.noticeUntil = match.episode.elapsed + 1.1;
      }
      hooks.cue?.('shoulder');
      hooks.checkpoint?.(match);
    }
  }
}

function tryTackle(match, owner, hooks, dt) {
  const ball = match.ball;
  const e = match.episode;
  if (owner.role === 'gk' || e.setPiece || ball.age < 0.41) return;
  const defenders = match.players.filter(player => player.side !== owner.side && player.role !== 'gk');
  const nearest = defenders.reduce((closest, player) => !closest || distance(owner, player) < distance(owner, closest)
    ? player : closest, null);
  const user = actor(match, ACTIVE_ID);
  const slide = e.slideTime>0;
  const armed = e.pressTime > 0 && e.lunge && user && user.side !== owner.side && distance(user, owner) < (slide?3.5:2.95);
  const tackler = armed ? user : nearest;
  if (!tackler) return;
  const human = tackler.id === ACTIVE_ID;
  if (human && match.practice?.id === 'tackle' && !armed) return;
  if (!armed && (e.recovering?.[tackler.id] ?? 0) > 0) return;
  const defending = skill(match, 'defense');
  const tackleDistance = human ? 1.55 + defending * 0.65 + (armed ? slide ? 1.38 : .77 : 0) :
    continuous(match) ? 1.26 + clamp((tackler.level - 58)/100,0,.33) : 1.24;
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
  if (human && !armed && approach < -0.5 && distance(tackler, owner) > 1.15) return;
  const official = match.teamSize === 11;
  if (official && !human && approach < -.14 && distance(tackler,owner) > .86 && ball.age<2.1) {
    e.tackleTime = 0;
    return;
  }
  const carrierFacing = Math.cos(owner.heading-Math.atan2(tackler.y-owner.y,tackler.x-owner.x));
  const activeShield = owner.id===ACTIVE_ID && e.feint?.kind==='shield' && e.feint.until>e.elapsed;
  const shielding = activeShield ? .6 : official && !armed && carrierFacing < -.34 ? .12 : 0;
  e.tackleTime += dt / reactionScale(match,tackler.side);
  const control = owner.id === ACTIVE_ID ? skill(match, 'control') : (owner.level??60) / 110;
  if (e.tackleTime < (armed ? .042 : human && !match.autopilot ? .1 : continuous(match) ? .34 : official ? .28 : .19)
      + control*(armed ? .07 : .18) + pace*.014 + shielding) return;
  e.tackleTime = 0;
  const reach = distance(tackler, ball);
  if (official && !match.practice && human && armed && carrierFacing < (slide ? -.24 : -.58) && reach > (slide ? 1.1 : 1.65)) {
    whistleFoul(match, tackler, owner, hooks);
    return;
  }
  if (official && !match.practice && !human && carrierFacing < -.42) {
    const aggression = footballerTrait(tackler, 'aggression');
    const foulRisk = clamp(.075 + (aggression - 50) * .00125 + Math.max(0, pace - 2) * .004, .025, .19);
    if (nextRandom(match) < foulRisk) {
      whistleFoul(match, tackler, owner, hooks);
      return;
    }
  }
  receiveBall(match, tackler, hooks, 'tackle');
  startPose(tackler, armed && slide ? 'slide' : 'tackle', .42);
  if (armed && slide) startPose(owner,'fall',.82);
  if (human) {
    e.pressTime = 0;
    e.lunge = false;
    e.lungeMiss = false;
  }
  e.recovering ??= {};
  e.recovering[owner.id] = match.teamSize === 11 ? .9 : .55;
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

function whistleFoul(match, tackler, victim, hooks) {
  const e = match.episode;
  const human = tackler.id === ACTIVE_ID;
  e.pressTime = 0;
  e.lunge = false;
  e.lungeMiss = false;
  startPose(victim,'fall',.89);
  if (human) action(match, 'fouls', -.24, 'Попал в соперника сзади, мяч был за пределами отбора.', 'foul');
  else addEvent(match, 'foul', tackler.name + ' нарушил правила', tackler.side);
  const ownDepth = scaledX(attackFor(match, tackler.side), victim.x);
  const stoppingAttack = ownDepth < 36 && Math.hypot(victim.vx, victim.vy) > 4;
  const direct = e.slideTime > 0 && stoppingAttack && Math.hypot(tackler.vx,tackler.vy)>6 && distance(victim,match.ball)<1.5;
  const row = ensureTeamStats(match)[tackler.side];
  const priorYellows = human ? match.stats.yellowCards ?? 0 : row.yellowCards;
  const priorFouls = human ? match.stats.fouls ?? 0 : row.fouls;
  const red = direct || priorYellows > 0;
  const caution = direct || stoppingAttack || priorFouls >= 2 || e.slideTime>0;
  const ownBox = ownDepth < 16.5 && Math.abs(victim.y - H / 2) < 20.15;
  if (caution) {
    if (!direct) {
      const text = red ? 'Второе предупреждение · удаление' : 'Предупреждение за срыв атаки.';
      if (human) action(match, 'yellowCards', -.15, text, 'yellow');
      else addEvent(match, 'yellow', text, tackler.side);
    }
    if (red) {
      const text = direct ? 'Прямая красная за опасный подкат сзади.' : 'Удалён после второго предупреждения.';
      if (human) action(match, 'redCards', -.55, text, 'red');
      else addEvent(match, 'red', text, tackler.side);
      if (human) {
        match.sentOff = match.minute;
        match.onPitch = false;
      }
      match.players = match.players.filter(player => player.id !== tackler.id);
      if (human) updateMinutes(match);
    }
  }
  const dir = attackFor(match, victim.side);
  const x = ownBox ? scaledX(dir, W - 11) : victim.x;
  const y = ownBox ? H / 2 : victim.y;
  const kind = ownBox ? 'penalty' : 'free-kick';
  const message = direct ? (ownBox ? 'Красная карточка и пенальти' : 'Красная карточка') :
    red ? (ownBox ? 'Вторая жёлтая · удаление и пенальти' : 'Вторая жёлтая · удаление') :
    ownBox ? 'Пенальти · нарушение в штрафной' : caution ? 'Жёлтая · штрафной' : 'Штрафной · отбор сзади';
  scheduleRestart(match, kind, victim.side, x, y, message, { keepPlaying: !red || ownBox, delay: red ? 1.55 : .95 });
  hooks.cue?.(red ? 'red' : ownBox ? 'penalty' : caution ? 'yellow' : 'foul');
  hooks.checkpoint?.(match);
}

function receiveProfile(match, player, speed, control) {
  const { ball } = match;
  const pace = Math.hypot(player.vx, player.vy);
  const running = pace > 2.2;
  const heading = running ? Math.atan2(player.vy, player.vx) : player.heading;
  const footX = Math.cos(heading);
  const footY = Math.sin(heading);
  const incomingX = ball.vx / Math.max(speed, 1);
  const incomingY = ball.vy / Math.max(speed, 1);
  const hard = clamp((speed - 16) / 22, 0, 1);
  const bodyMismatch = running ? clamp((1 - footX * incomingX - footY * incomingY) / 1.65, 0, 1) : .20;
  const nearest = Math.min(...match.players.filter(other => other.side !== player.side).map(other => distance(other, player)));
  const pressure = clamp((3.7 - nearest) / 3.2, 0, 1);
  const bounce = clamp(ball.z / 1.6 + Math.abs(ball.vz) / 40, 0, 1);
  const braking = (player.plantTime ?? 0) > .06 ? .09 : 0;
  const difficulty = hard * .41 + bodyMismatch * .35 + pressure * .26 + bounce * .21 + braking + (1-pitchGrip(match))*.18;
  const loose = difficulty > .49 + control * .26;
  const offset = (running ? .40 + pace * .105 : .35) + hard * (1 - control) * .52;
  return { loose, difficulty, footX, footY, incomingX, incomingY, offset };
}

function spillFirstTouch(match, player, flight, profile, hooks) {
  const { ball, episode: e } = match;
  const angle = Math.atan2(profile.incomingY * .69 + profile.footY * .38,
    profile.incomingX * .69 + profile.footX * .38);
  const roll = 4.1 + profile.difficulty * 3.8;
  const length = 0.79;
  Object.assign(ball, {
    ownerId: null, flight: null, kind: 'poor-touch', age: 0, trap: 0,
    x: player.x + Math.cos(angle) * length, y: player.y + Math.sin(angle) * length,
    vx: Math.cos(angle) * roll, vy: Math.sin(angle) * roll,
    vz: 0, z: 0, landing: null, lastTouchId: player.id, ignoreId: player.id, ignoreTime: .26,
    touch: { kind: 'loose', playerId: player.id, time: .95, duration: .95, x: ball.x, y: ball.y, pass: flight },
  });
  match.bufferedKick = null;
  e.lastPasser = null;
  startPose(player, 'poor-touch', .36);
  if (player.id === ACTIVE_ID) {
    e.controlled = true;
    e.notice = 'Далёкий отскок · сыграй на подборе';
    e.noticeUntil = e.elapsed + 1.15;
    ball.trail = [];
  }
  hooks.cue?.('bad-touch');
}

function receiveBall(match, player, hooks, type = 'receive') {
  const ball = match.ball;
  const e = match.episode;
  const looseTouch = ball.touch?.kind === 'loose' ? ball.touch : null;
  const looseReceiver = looseTouch && actor(match, looseTouch.playerId);
  const flight = ball.flight ?? (looseReceiver?.id === player.id ? looseTouch.pass : null);
  const oldOwner = actor(match, ball.ownerId);
  const pass = passKind(flight?.kind) && flight.from !== player.id;
  const speed = Math.hypot(ball.vx, ball.vy);
  const sameSide = flight?.side === player.side;
  if (sameSide && flight.offside?.includes(player.id)) {
    if (player.id === ACTIVE_ID) action(match, 'positionErrors', -0.22, 'Ушёл за линию обороны слишком рано.');
    if (flight.from === ACTIVE_ID) action(match, 'losses', -0.15, 'Партнёр получил передачу в офсайде.', 'loss');
    addEvent(match, 'offside', 'Вне игры · ' + player.name, player.side);
    scheduleRestart(match, 'offside', opposite(player.side), player.x, player.y, 'Вне игры');
    hooks.cue?.('offside');
    hooks.checkpoint?.(match);
    return;
  }
  const team = ensureTeamStats(match)[player.side];
  if (pass && sameSide) team.passesCompleted++;
  if (type === 'tackle') team.tackles++;
  if (pass && !sameSide) team.interceptions++;
  const controlled = player.id === ACTIVE_ID;
  const buffer = match.bufferedKick;
  if (buffer && (!controlled || !sameSide || buffer.from !== flight.from)) match.bufferedKick = null;
  const control = controlled ? skill(match, 'control') : match.teamSize === 11
    ? clamp((player.level ?? 64) / 100, .49, .85) : .64;
  const aerial = ball.z > 0.48;
  const physicalTouch = match.teamSize === 11 || controlled && match.practice;
  const profile = physicalTouch && type === 'receive' ? receiveProfile(match, player, speed, control) : null;
  const firstTime = controlled && match.bufferedKick && sameSide && pass;
  if (firstTime && aerial && !match.bufferedKick?.volley) {
    // An airborne one-touch is struck before trap, at its actual contact height.
    match.bufferedKick.volley = ball.z;
  }
  if (profile?.loose && !firstTime && !match.practice && !looseTouch && sameSide && pass) {
    spillFirstTouch(match, player, flight, profile, hooks);
    return;
  }
  if (looseReceiver?.id === ACTIVE_ID && player.side !== looseReceiver.side) {
    action(match, 'losses', -0.22, 'Отпустил мяч первым касанием и проиграл подбор.', 'loss');
  }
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
    if (passKind(flight.kind)) {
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
  const trap = firstTime ? 0 : type === 'tackle' ? 0.11 : clamp(0.08 + (speed - 12) * (1 - control) * 0.013 +
    (aerial ? .13 * (1 - control) : 0), 0.06, 0.34);
  const duration = .32 + trap;
  const touch = profile && { kind: 'clean', playerId: player.id, time: duration, duration,
    x: ball.x, y: ball.y, offset: profile.offset, dx: profile.footX, dy: profile.footY };
  Object.assign(ball, {
    x: clamp(player.x + (touch ? touch.dx * (.53 + touch.offset) : 0), .08, W - .08),
    y: clamp(player.y + (touch ? touch.dy * (.53 + touch.offset) : 0), .08, H - .08),
    z: 0, vx: 0, vy: 0, vz: 0, landing: null,
    ownerId: player.id, kind: type === 'tackle' ? 'tackle' : 'receive',
    lastTouchId: player.id, flight: null, age: 0, trap, ignoreId: null, ignoreTime: 0, touch,
  });
  startPose(player, type === 'tackle' ? 'tackle' : type === 'save' ? 'save' : 'trap', aerial ? .39 : .27);
  player.pose.side = Math.sign(Math.cos(player.heading) * (profile?.incomingY ?? 0) -
    Math.sin(player.heading) * (profile?.incomingX ?? 0)) || 1;
  if (controlled) {
    e.controlled = true;
    if (type !== 'tackle') hooks.cue?.('receive');
  }
  e.aiDecision = (0.31 + nextRandom(match) * 0.58) * reactionScale(match, player.side);
}

function keeperSave(match, keeper, hooks) {
  const ball = match.ball;
  const firing = actor(match, ball.flight?.from);
  const speed = Math.hypot(ball.vx, ball.vy);
  const check = nextRandom(match);
  const parry = speed > 26 && check < clamp(.73-((keeper.level??60)-60)*.006,.49,.79);
  if (ball.flight?.kind==='shot' && !ball.flight.onTarget) {
    ball.flight.onTarget=true;
    ensureTeamStats(match)[ball.flight.side].shotsOnTarget++;
    ensureTeamStats(match)[keeper.side].saves++;
    if (firing?.id===ACTIVE_ID) match.stats.onTarget=(match.stats.onTarget||0)+1;
  }
  const text = parry ? 'Вратарь отбивает мяч' : 'Вратарь фиксирует мяч';
  addEvent(match, 'save', text, keeper.side);
  match.episode.notice = text;
  match.episode.noticeUntil = match.episode.elapsed + 1.45;
  startPose(keeper, 'save', .57);
  keeper.pose.side = ball.y < keeper.y ? -1 : 1;
  if (parry) {
    const dir = attackFor(match, keeper.side);
    const wide = ball.y < keeper.y ? -1 : 1;
    const deflectBehind = check < 0.25 && Math.abs(ball.x - (dir > 0 ? 0 : W)) < 6;
    Object.assign(ball, {
      x: ball.x + (deflectBehind ? -dir : dir) * 0.58,
      vx: (deflectBehind ? -dir : dir) * (3 + speed * 0.18),
      vy: wide * (9 + speed * 0.23),
      vz: 2.8 + (ball.z ?? 0) * .8,
      kind: 'save', lastTouchId: keeper.id, ignoreId: keeper.id, ignoreTime: 0.42, age: 0,
    });
  } else {
    receiveBall(match, keeper, hooks, 'save');
    if (!continuous(match) && keeper.side !== match.ownSide) endSoon(match, text, 'save');
  }
  if (firing?.id === ACTIVE_ID) match.rating = Math.min(10, match.rating + 0.04);
  hooks.cue?.(parry ? 'parry' : 'save');
  hooks.checkpoint?.(match);
}

function hitBoundary(match, oldX, oldY, oldZ, hooks) {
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
    const atZ = oldZ + (ball.z - oldZ) * alongX;
    ball.z = atZ;
    ball.x = edgeX;
    ball.y = clamp(atY, 0, H);
    const attacking = edgeX === (match.attackDir > 0 ? W : 0) ? match.ownSide : opposite(match.ownSide);
    const kicker = actor(match, flight?.from) ?? lastTouch;
    const insidePosts = atY >= GOAL_TOP && atY <= GOAL_BOTTOM;
    if (insidePosts && (atZ < GOAL_BAR || Math.abs(atZ - GOAL_BAR) < .10)) {
      const bar = Math.abs(atZ - GOAL_BAR) < .10;
      const post = Math.min(atY - GOAL_TOP, GOAL_BOTTOM - atY) < 0.14;
      if (ball.kind !== 'save' && (bar || post) && Math.hypot(ball.vx, ball.vy) > 7) {
        ball.x += edgeX === W ? -0.18 : 0.18;
        ball.vx *= -0.61;
        if (bar) ball.vz = -Math.max(3, Math.abs(ball.vz));
        else ball.vy += atY > H / 2 ? -3.2 : 3.2;
        ball.kind = 'post';
        e.notice = bar ? 'Перекладина!' : 'Штанга!';
        e.noticeUntil = e.elapsed + 1.1;
        addEvent(match, 'post', bar ? 'Мяч попал в перекладину' : 'Мяч попал в штангу', attacking);
        hooks.cue?.('post');
        return true;
      }
      const scorer = kicker ?? match.players.find(player => player.side === attacking && player.slot === 'striker') ??
        {id:clubFor(match, attacking).id, name:clubFor(match, attacking).name, side:attacking};
      const ownGoal = scorer.side !== attacking;
      const assist = !ownGoal && flight?.kind === 'shot' ? actor(match, flight.assistId) : null;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.landing = null;
      if (scorer.id===ACTIVE_ID && !ownGoal && flight?.kind==='shot' && !flight.onTarget) {
        flight.onTarget=true;
        match.stats.onTarget=(match.stats.onTarget||0)+1;
      }
      ball.kind = 'goal';
      ball.net = { from:edgeX, y:ball.y, time:0 };
      ball.x += edgeX === W ? .35 : -.35;
      score(match, attacking, scorer, assist?.side === attacking && assist.id !== scorer.id ? assist : null, hooks, ownGoal);
      return true;
    }
    if (lastTouch && lastTouch.side !== attacking) {
      addEvent(match, 'corner', 'Угловой удар', attacking);
      if (match.teamSize === 11 && !match.practice) {
        scheduleRestart(match, 'corner', attacking, edgeX, atY < H / 2 ? .7 : H - .7, 'Угловой');
      } else if (attacking === match.ownSide && !e.cornerTaken && e.elapsed < 16) {
        e.restart = { x: edgeX, y: atY < H / 2 ? 0.7 : H - 0.7, side: attacking };
        endSoon(match, 'Угловой · атака продолжится', 'corner', .95);
      } else {
        endSoon(match, 'Мяч ушёл на угловой', 'out');
      }
      hooks.cue?.('corner');
    } else {
      const missed = flight?.kind === 'shot';
      const over = insidePosts && atZ >= GOAL_BAR;
      if (missed) addEvent(match, 'miss', over ? 'Мяч перелетел ворота' : 'Мяч прошёл мимо ворот', attacking);
      const goalKickSide = opposite(attacking);
      if (match.teamSize === 11 && !match.practice) {
        addEvent(match, 'goal-kick', 'Удар от ворот', goalKickSide);
        scheduleRestart(match, 'goal-kick', goalKickSide, edgeX - (edgeX === W ? 5.5 : -5.5),
          H / 2 + (atY < H / 2 ? -4.5 : 4.5), missed ? over ? 'Выше ворот' : 'Удар мимо ворот' : 'Удар от ворот');
      } else {
        endSoon(match, missed ? over ? 'Выше ворот' : 'Удар мимо ворот' : 'Удар от ворот', missed ? 'miss' : 'out');
      }
      hooks.cue?.(missed ? 'miss' : match.teamSize === 11 ? 'goal-kick' : 'out');
    }
  } else {
    ball.y = edgeY;
    ball.x = clamp(oldX + (ball.x - oldX) * alongY, 0, W);
    const throwSide = lastTouch ? opposite(lastTouch.side) : null;
    if (throwSide && match.teamSize === 11 && !match.practice) {
      addEvent(match, 'throw', 'Вбрасывание · ' + clubFor(match, throwSide).name, throwSide);
      scheduleRestart(match, 'throw', throwSide, clamp(ball.x, .7, W - .7), edgeY === 0 ? .55 : H - .55,
        throwSide === match.ownSide ? 'Вбрасывание · откройся под мяч' : 'Вбрасывание · закрой адресата');
      hooks.cue?.('throw');
    } else {
      addEvent(match, 'out', 'Мяч покинул поле', throwSide);
      endSoon(match, 'Мяч вышел за боковую', 'out');
      hooks.cue?.('out');
    }
  }
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.landing = null;
  hooks.checkpoint?.(match);
  return true;
}

function flightLanding(ball) {
  if (ball.z < .06 && ball.vz <= 0) return null;
  const time = (ball.vz + Math.sqrt(ball.vz * ball.vz + 2 * GRAVITY * ball.z)) / GRAVITY;
  const travel = (1 - Math.exp(-AIR_DRAG * time)) / AIR_DRAG;
  return { x: ball.x + ball.vx * travel, y: ball.y + ball.vy * travel, time };
}

function updateElevation(ball, dt, hooks) {
  const airborne = ball.z > 0 || ball.vz > 0;
  if (!airborne) return false;
  ball.z += ball.vz * dt - GRAVITY * dt * dt * 0.5;
  ball.vz -= GRAVITY * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    const bounced = ball.vz < -2.05;
    ball.vz = bounced ? -ball.vz * .32 : 0;
    if (bounced) {
      ball.vx *= .76;
      ball.vy *= .76;
      ball.lastGroundImpact = (ball.lastGroundImpact ?? 0) + 1;
      if (ball.lastGroundImpact === 1) hooks.cue?.('bounce');
    }
  }
  ball.landing = flightLanding(ball);
  return true;
}

function contactFraction(player, reach, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const ox = start.x - player.x;
  const oy = start.y - player.y;
  const outside = ox * ox + oy * oy - reach * reach;
  if (outside <= 0) return 0;
  const step = dx * dx + dy * dy;
  const dot = ox * dx + oy * dy;
  const gap = dot * dot - step * outside;
  if (gap < 0 || step < 1e-8 || dot >= 0) return Infinity;
  return (-dot - Math.sqrt(gap)) / step;
}

function reaches(match, start, end) {
  const {ball} = match;
  const sweep = match.teamSize === 11 && !match.practice;
  const sweepDistance = sweep ? distance(start, end) : 0;
  const endFraction = Math.min(1,
    end.x < 0 ? (0 - start.x) / (end.x - start.x) : end.x > W ? (W - start.x) / (end.x - start.x) : Infinity,
    end.y < 0 ? (0 - start.y) / (end.y - start.y) : end.y > H ? (H - start.y) / (end.y - start.y) : Infinity);
  const nearby = [];
  for (const player of match.players) {
    if (player.id === ball.ignoreId && ball.ignoreTime > 0) continue;
    if (continuous(match) && ball.flight && ball.kind!=='save' && ball.kind!=='block') {
      // The torso is not a vacuum. Tackles into the back of a moving
      // passer need to actually cross the outgoing path to cut out a ball.
      const from=actor(match,ball.flight.from);
      if (from && ball.age<=.14 && (player.x-from.x)*ball.vx+(player.y-from.y)*ball.vy<0) continue;
    }
    const keeper = player.role === 'gk';
    const inOwnBox = scaledX(attackFor(match, player.side), player.x) <= 16.5;
    const jumping = ball.vz < 1 && ball.flight?.kind === 'cross';
    const catchHeight = keeper && inOwnBox ? 2.58 : jumping ? (player.height??180)/100 + .26
      : ball.vz < 1 && player.role === 'def' ? 1.99 : ball.vz < 1 ? 1.69 : 1.12;
    let reach = keeper && inOwnBox ? 1.68 : 1.08;
    if (continuous(match) && ball.flight?.side!==player.side && !keeper && player.id!==ACTIVE_ID) {
      const reading = clamp((player.level-60)*.004,0,.12);
      const isShot = ball.flight?.kind==='shot';
      const patient = match.tactics?.[player.side]?.patience||0;
      reach = (isShot ? .52+patient*.29 : player.role==='def' ? .75+patient*.17 : .58+patient*.12) + reading;
    }
    if (ball.flight?.targetId === player.id && match.teamSize === 11) reach += .20;
    if (ball.flight?.kind === 'through' && ball.flight.targetId === player.id) reach += .26;
    if (manual(match,player) && ball.flight?.targetId === player.id) reach += .30 + skill(match, 'control') * .40;
    if (manual(match,player) && ball.flight?.side !== player.side && match.player.position === 'cb') reach += .18 + skill(match, 'defense') * .49;
    if (keeper && inOwnBox && ball.flight?.kind === 'shot') reach += clamp(((player.level ?? 60) - 60) / 70, -.15, .35);
    const squaredGap = (player.x - end.x)**2 + (player.y - end.y)**2;
    if (squaredGap > (reach + sweepDistance)**2) continue;
    const fraction = sweep ? contactFraction(player, reach, start, end) : 1;
    if (fraction > endFraction) continue;
    const height = start.z + (end.z - start.z) * fraction;
    if (height > catchHeight) continue;
    nearby.push({player, keeper, inOwnBox, fraction, height, squaredGap});
  }
  return nearby.sort((a, b) => a.fraction - b.fraction || a.squaredGap - b.squaredGap);
}

function moveBall(match, dt, hooks) {
  const ball = match.ball;
  const e = match.episode;
  ball.z ??= 0;
  ball.vz ??= 0;
  ball.age += dt;
  ball.ignoreTime = Math.max(0, ball.ignoreTime - dt);
  ball.trap = Math.max(0, ball.trap - dt);
  if (ball.touch) {
    ball.touch.time -= dt;
    if (ball.touch.time <= 0) ball.touch = null;
  }
  const owner = actor(match, ball.ownerId);
  if (owner) {
    const footing = owner.role === 'gk' ? 0.38 : 0.53;
    const touch = ball.touch?.kind === 'clean' ? ball.touch : null;
    const carry = touch ? touch.offset * Math.pow(touch.time / touch.duration, 1.7) : 0;
    const stepping = (match.teamSize === 11 || owner.id === ACTIVE_ID && match.practice) &&
      owner.role !== 'gk' && Math.hypot(owner.vx, owner.vy) > 2;
    const gait = stepping ? Math.pow(Math.sin(ball.age * (owner.sprinting ? 10 : 8)), 2) * (owner.sprinting ? .44 : .22) : 0;
    ball.x = clamp(owner.x + Math.cos(owner.heading) * (footing + gait) + (touch?.dx ?? 0) * carry, 0.08, W - 0.08);
    ball.y = clamp(owner.y + Math.sin(owner.heading) * (footing + gait) + (touch?.dy ?? 0) * carry, 0.08, H - 0.08);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
    ball.landing = null;
    if (ball.age > 0.15) ball.trail = [];
    const buffered = match.bufferedKick;
    if (owner.id === ACTIVE_ID && buffered && ball.trap <= .12) {
      const kicked = userKick(match, buffered.kind, buffered.dx, buffered.dy, buffered.power, buffered.assistAllowed,buffered.modifier);
      if (kicked && buffered.volley) {
        const header = buffered.volley >= 1.22;
        ball.z = buffered.volley;
        ball.vz = buffered.kind==='shot' ? header ? -.65 : 1.2 : .8;
        ball.vx *= header ? .57 : .88;
        ball.vy *= header ? .57 : .88;
        if (header) action(match,'headers',.035,'Сыграл головой в одно касание.');
        startPose(owner,header ? 'header':'volley',.46);
      }
    } else if (!manual(match,owner) && ball.trap <= 0) {
      e.aiDecision -= dt;
      if (e.aiDecision <= 0) {
        e.aiDecision = (0.38 + nextRandom(match) * 0.48) * (match.tactics?.[owner.side]?.tempo ?? 1) * reactionScale(match, owner.side);
        automatedKick(match, owner);
      }
    }
    return;
  }
  const oldX = ball.x;
  const oldY = ball.y;
  const oldZ = ball.z;
  e.trailTimer += dt;
  if (e.trailTimer > 0.033) {
    e.trailTimer = 0;
    ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
    ball.trail.length = Math.min(ball.trail.length, 9);
  }
  if (ball.curve && ball.kind==='shot') {
    // Turn the velocity vector rather than offsetting the final target.
    const delta = ball.curve * dt, x = ball.vx;
    ball.vx = x*Math.cos(delta)-ball.vy*Math.sin(delta);
    ball.vy = x*Math.sin(delta)+ball.vy*Math.cos(delta);
    ball.curve *= Math.exp(-dt*.42);
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.flight?.from===ACTIVE_ID && match.kickLedger?.length) {
    const endpoint=match.kickLedger.at(-1);
    endpoint.tx=clamp(relativeX(match,ball.x),0,W);
    endpoint.ty=clamp(ball.y,0,H);
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  const wasAirborne = updateElevation(ball, dt, hooks);
  const decay = wasAirborne ? Math.exp(-AIR_DRAG * dt) : Math.pow(ball.flight?.kind === 'shot' ? 0.827 : rolling(match), dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (wasAirborne) ball.landing = flightLanding(ball);
  const endpoint = {x:ball.x, y:ball.y, z:ball.z};
  const start = {x:oldX, y:oldY, z:oldZ};
  for (const {player, keeper, inOwnBox, fraction, height} of reaches(match, start, endpoint)) {
    const friendlyShot = ball.kind === 'shot' && ball.flight?.kind === 'shot' && ball.flight.side === player.side &&
      !ball.flight.offside?.includes(player.id) && speed > 13;
    if (friendlyShot) continue;
    ball.x = oldX + (endpoint.x - oldX) * fraction;
    ball.y = oldY + (endpoint.y - oldY) * fraction;
    ball.z = height;
    if (ball.flight && ball.flight.side !== player.side && ball.kind !== 'save' && ball.kind !== 'block' &&
        (ball.flight.kind === 'shot' || keeper && ball.flight.kind === 'cross')) {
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
        if (ball.z > .23) ball.vz = (ball.vz ?? 0) * -.5;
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
    receiveBall(match, player, hooks);
    return;
  }
  if (hitBoundary(match, oldX, oldY, oldZ, hooks)) return;
  if (speed < 2 && ball.z < .08) {
    e.settledFor += dt;
    if (!continuous(match) && e.settledFor > 2.8) endSoon(match, 'Темп атаки потерян', 'end');
  } else e.settledFor = 0;
}

function restartPlay(match, hooks) {
  const e = match.episode;
  const { x, y, side, kind = 'corner' } = e.restart;
  const dir = attackFor(match, side);
  const user = actor(match, ACTIVE_ID);
  const eligible = match.players.filter(player => player.side === side && player.id !== ACTIVE_ID);
  const preferred = kind === 'corner' ? 'far' : kind === 'goal-kick' ? 'gk' : kind === 'penalty' ? 'striker' : null;
  const designated=user&&user.side===side&&!match.autopilot&&
    (kind==='penalty'&&match.player.position==='st' ||
      kind==='free-kick'&&['st','cm','rw'].includes(match.player.position)&&scaledX(dir,x)>W-30);
  const taker = designated?user:eligible.find(player => player.slot === preferred) || eligible.filter(player => player.role !== 'gk')
    .sort((a, b) => distance(a, e.restart) - distance(b, e.restart))[0];
  if (!taker) {
    finishEpisode(match, hooks);
    return;
  }
  const restartX = clamp(x, .55, W - .55);
  const spot = {x: restartX, y: clamp(y, .55, H - .55)};
  if (kind === 'corner') {
    const striker = match.players.find(player => player.side === side && player.slot === 'striker');
    if (striker) {
      striker.x = x - dir * 11;
      striker.y = H / 2 + (y < H / 2 ? -2.5 : 2.5);
    }
    if (user) user.x = clamp(user.x, Math.min(x - dir * 29, x - dir * 4), Math.max(x - dir * 29, x - dir * 4));
  }
  if (kind === 'goal-kick') {
    for (const player of eligible.filter(player => player !== taker && (player.role === 'def' || player.slot === 'pivot'))) {
      player.x = scaledX(dir, player.role === 'def' ? 15 : 25);
      player.y = clamp(player.anchorY, 8, H - 8);
    }
  }
  if(designated&&kind==='free-kick'){
    const ax=(dir>0?W:0)-x,ay=H/2-y;
    const len=Math.max(1,Math.hypot(ax,ay));
    match.players.filter(p=>p.side!==side&&p.role==='def').slice(0,3).forEach((p,i)=>{
      Object.assign(p,{x:clamp(x+(ax*9.4-ay*(i-1)*1.45)/len,.5,W-.5),y:clamp(y+(ay*9.4+ax*(i-1)*1.45)/len,.5,H-.5),vx:0,vy:0,wall:true});
    });
  }
  if (kind === 'penalty') {
    for (const player of match.players) {
      if (player === taker) continue;
      if (player.role === 'gk' && player.side !== side) {
        Object.assign(player, {x: scaledX(dir, W - .5), y: H / 2, vx: 0, vy: 0});
      } else {
        Object.assign(player, {x: scaledX(dir, Math.min(83, scaledX(dir, player.x))), vx: 0, vy: 0});
      }
    }
  }
  if (user) {
    user.target = null;
    user.drive = null;
    user.vx = 0;
    user.vy = 0;
  }
  Object.assign(taker, {...spot, vx:0, vy:0, heading:dir > 0 ? 0 : Math.PI});
  match.ball = ballAt(taker.x, taker.y, taker.id);
  const titles = { corner:'Подача с углового', throw:'Вбрасывание', 'goal-kick':'Удар от ворот', offside:'Свободный удар',
    'free-kick':'Штрафной удар', penalty:'Пенальти' };
  Object.assign(e, { restart:null, setPiece:{kind, side, takerId:taker.id, ...spot}, cornerTaken:e.cornerTaken || kind === 'corner',
    restartsTaken:(e.restartsTaken ?? 0) + 1, endDelay:0, outcome:null, notice:titles[kind],
    ...(designated?{notice:titles[kind]+' · Укажи угол стиком и удерживай удар'}:{}),
    noticeUntil:e.elapsed + (designated?6:1.7), aiDecision:1.05, lastPasser:null, callTimer:0, opponentHold:0, settledFor:0,
    pressTime:0, lunge:false, lungeMiss:false, contain:false, controlled:true });
  hooks.checkpoint?.(match);
}

function assessDanger(match, dt) {
  const e = match.episode;
  const ball = match.ball;
  const owner = actor(match, ball.ownerId);
  const user = actor(match, ACTIVE_ID);
  if (e.setPiece) return;
  if (!user) {
    if (!ball.flight || e.elapsed > 31) endSoon(match, 'Игра продолжается без тебя', 'end');
    return;
  }
  const opponentHasBall = owner && owner.side !== match.ownSide;
  if (opponentHasBall && !e.defending) {
    e.opponentHold += dt;
    if (match.teamSize === 11 && e.opponentHold > .76 && !e.counter) {
      e.counter = true;
      e.notice = 'Контратака · вернись за линию мяча';
      e.noticeUntil = e.elapsed + 2.2;
      e.aiDecision = Math.min(e.aiDecision,.6);
    }
    if (match.teamSize !== 11 && e.opponentHold > 2.7 && (distance(user, ball) > 10 || e.opponentHold > 4.1)) {
      endSoon(match,'Соперник выходит в контратаку','turnover',.9);
    } else if (e.counter && e.opponentHold > 7.5 && distance(user,ball) > 23) {
      endSoon(match,'Соперник сохранил мяч','turnover',.8);
    }
  } else if (owner?.side === match.ownSide) {
    if (e.counter) {
      e.notice = 'Мяч снова у команды';
      e.noticeUntil = e.elapsed + 1.25;
    }
    e.counter = false;
    e.opponentHold = 0;
  }
  if (opponentHasBall && e.defending && relativeX(match, owner.x) < 23 && distance(user, owner) > 9) {
    e.marked = true;
  }
  if (e.defending && !opponentHasBall && relativeX(match, ball.x) > 55 && e.elapsed > 4) {
    endSoon(match, 'Команда вышла из-под давления', 'end', 1.0);
  }
  const nearFinish = ball.flight && (ball.flight.kind === 'shot' ||
    ball.flight.side && scaledX(attackFor(match, ball.flight.side), ball.x) > 85);
  const limit = match.teamSize === 11 ? nearFinish ? 31 : 27 : 24;
  if (e.elapsed > limit) endSoon(match, 'Игра продолжается в центре поля', 'end', 0.9);
}

function liveTick(match, dt, hooks) {
  const e = match.episode;
  tickPoses(match, dt);
  if (match.pendingCue) {
    hooks.cue?.(match.pendingCue);
    match.pendingCue = null;
  }
  if (match.practice?.stageComplete || match.practice?.retry) return;
  if (e.outcome) {
    if (match.ball.net) {
      const net = match.ball.net;
      net.time += dt;
      const stretch = .35 + 1.62 * (1 - Math.exp(-net.time * 17)) - .48 * (1 - Math.exp(-net.time * 2.4));
      match.ball.x = net.from + (net.from === W ? stretch : -stretch);
    }
    e.endDelay -= dt;
    if (e.endDelay <= 0) {
      if (e.restart) restartPlay(match, hooks);
      else finishEpisode(match, hooks);
    }
    return;
  }
  e.callTimer = Math.max(0, e.callTimer - dt);
  e.callCooldown = Math.max(0,(e.callCooldown ?? 0)-dt);
  const acclimating = match.season <= 2026 && match.round < 2 && e.elapsed < 2.1;
  const openPlay = continuous(match);
  const time = dt * (acclimating && !openPlay ? 0.70 : 1);
  if (openPlay) refreshStrategy(match);
  e.slideTime = Math.max(0, (e.slideTime ?? 0) - time);
  if (openPlay && e.runRated && e.nextRun && e.nextRun < e.elapsed) {
    const user = actor(match,ACTIVE_ID);
    if (user) user.targetStart = {x:user.x, y:user.y};
    e.runRated = false;
  }
  if (e.beating && e.beating.until < e.elapsed) {
    const defender = actor(match,e.beating.id), user = actor(match,ACTIVE_ID);
    if (user && defender && match.ball.ownerId===ACTIVE_ID && distance(user,defender)>2.35) {
      action(match,'dribbles',.15,'Обыграл защитника и сохранил мяч.');
    }
    e.beating = null;
  }
  e.elapsed += time;
  e.pressTime = Math.max(0, (e.pressTime ?? 0) - time);
  if (e.lungeMiss && e.pressTime === 0) {
    e.lungeMiss = false;
    e.lunge = false;
    const user = actor(match,ACTIVE_ID);
    if (user && !match.practice && match.teamSize === 11) {
      user.slow = .70;
      e.notice = 'Мимо мяча · соперник ушёл';
      e.noticeUntil = e.elapsed + 1;
    }
  }
  e.pressCooldown = Math.max(0, (e.pressCooldown ?? 0) - time);
  e.lungeCooldown = Math.max(0, (e.lungeCooldown ?? 0) - time);
  if (match.bufferedKick?.until < e.elapsed) match.bufferedKick = null;
  if (!match.practice && !userRestart(match)) match.minute = Math.min(match.halfPlayed ? 90 : 45, match.minute + time * (openPlay ? 1.5/liveMinutes(match) : .33));
  updateMinutes(match);
  if (e.noticeUntil && e.noticeUntil <= e.elapsed) {
    e.noticeUntil = null;
    e.notice = null;
  }
  moveActors(match, time, hooks);
  if (!e.outcome) moveBall(match, time, hooks);
  if (match.practice) {
    updatePractice(match, hooks);
    return;
  }
  const athlete = actor(match,ACTIVE_ID);
  if (athlete && match.heat) {
    const bin = Math.floor(athlete.y/H*8)*12 + Math.floor(relativeX(match,athlete.x)/W*12);
    match.heat[bin] += time;
  }
  if (!e.outcome && !openPlay) assessDanger(match, time);
  const penaltyPending = e.setPiece?.kind === 'penalty' || e.penaltyInFlight && match.ball.flight?.kind === 'shot';
  if (openPlay && !match.onPitch && !e.outcome && !penaltyPending) {
    endSoon(match,'Твоя игра завершена','end',.65);
    return;
  }
  if (match.minute >= (match.halfPlayed ? 90 : 45) && !e.outcome && !penaltyPending) {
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

function simulateStep(match, elapsed, hooks) {
  if (match.phase === 'live') {
    liveTick(match,elapsed,hooks);
  } else if (match.phase === 'sim') {
    simulate(match, Math.min(match.minute + elapsed * 8.5, 90), hooks);
    if (match.phase === 'sim') animateOverview(match);
  } else if (match.phase === 'halftime') {
    match.halfTimer -= elapsed;
    if (match.halfTimer <= 0) startSecondHalf(match, hooks);
  }
  return match;
}

export function tickMatch(match, dt, hooks = {}) {
  if (match.phase==='fulltime' || !Number.isFinite(dt) || dt<=0) return match;
  ensureTeamStats(match);
  const quick = match.mode==='quick';
  if (match.autopilot==null || quick) match.autopilot=quick || match.mode==='auto';
  const accelerated = quick ? 75 : 1;
  // Fractional time is serialized with the match, so 30 and 60 Hz renderers
  // produce the same physical contacts for the same inputs.
  match.tickBalance = (match.tickBalance ?? 0) + clamp(dt,0,.25)*accelerated;
  const handlers = quick ? {} : hooks;
  while (match.tickBalance>=STEP-1e-10 && match.phase!=='fulltime') {
    match.tickBalance=Math.max(0,match.tickBalance-STEP);
    simulateStep(match,STEP,handlers);
  }
  if (quick && match.phase==='fulltime') {
    hooks.cue?.('whistle');
    hooks.checkpoint?.(match);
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
