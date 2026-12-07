import { createMatch } from './match.js';
import { COUNTRIES, LEAGUES, WORLD_CLUBS } from './world.js';

const STORAGE_KEY = 'extra-time-career-v1';
const PLAYER_ID = 'career-player';
const LEGACY_LEAGUE_ID = 'northern';
const SAVE_VERSION = 2;
const FIRST_SEASON = 2026;
const ROUND_DAYS = [0, 7, 14, 18, 24, 31, 38, 42, 49, 56];
const LEGACY_ROTATION = ['mayak', 'temp', 'iskra', 'bastion', 'rubezh', 'sever'];
const LEGACY_LEAGUE = { id: LEGACY_LEAGUE_ID, name: 'Северная лига', short: 'СЛ', countryId: null, level: 1 };

export const POSITIONS = [
  { id: 'rw', name: 'Правый вингер', short: 'ПВ', description: 'Создавай ширину, открывайся за крайним защитником и простреливай в штрафную.' },
  { id: 'st', name: 'Нападающий', short: 'НАП', description: 'Ищи разрыв между центральными защитниками, играй в стенку и завершай атаки.' },
  { id: 'cm', name: 'Центральный полузащитник', short: 'ЦП', description: 'Принимай под давлением, продвигай мяч передачей и возвращайся после потерь.' },
  { id: 'cb', name: 'Центральный защитник', short: 'ЦЗ', description: 'Страхуй партнёров, закрывай линии передач и начинай атаки из глубины.' },
];

const PROFILE_BONUSES = {
  balanced: { pace: 3, passing: 3, shooting: 2, control: 3, defense: 2, stamina: 4, weakFoot: 4 },
  speed: { pace: 10, control: 2, stamina: 5 },
  tech: { passing: 8, control: 8, weakFoot: 5 },
  power: { shooting: 9, defense: 4, stamina: 3 },
};

export const PROFILES = [
  { id: 'balanced', name: 'Универсал', description: 'Равномерное развитие и уверенная игра обеими ногами.' },
  { id: 'speed', name: 'Спринтер', description: 'Резкий разгон и силы на повторные рывки.' },
  { id: 'tech', name: 'Технарь', description: 'Мягкий первый контакт и точные передачи.' },
  { id: 'power', name: 'Атлет', description: 'Мощное завершение, выносливость и борьба.' },
];

export const SKILLS = {
  pace: 'Скорость',
  passing: 'Пас',
  shooting: 'Удар',
  control: 'Контроль',
  defense: 'Отбор',
  stamina: 'Выносливость',
  weakFoot: 'Слабая нога',
};

const BASE_SKILLS = {
  rw: { pace: 66, passing: 56, shooting: 57, control: 63, defense: 44, stamina: 60, weakFoot: 48 },
  st: { pace: 63, passing: 49, shooting: 67, control: 59, defense: 42, stamina: 59, weakFoot: 49 },
  cm: { pace: 57, passing: 66, shooting: 51, control: 64, defense: 56, stamina: 66, weakFoot: 50 },
  cb: { pace: 56, passing: 56, shooting: 43, control: 55, defense: 69, stamina: 63, weakFoot: 47 },
};

export const TRAININGS = [
  { id: 'rest', name: 'Восстановление', description: 'Убирает 23 пункта усталости. Навыки растут за счёт игрового опыта.', fatigue: -23, skills: {} },
  { id: 'tech', name: 'Приём и передача', description: 'Приём +0,9 и пас +0,7. Усталость +9.', fatigue: 9, skills: { control: 0.9, passing: 0.7 } },
  { id: 'weakFoot', name: 'Слабая нога', description: 'Слабая нога +1,5. Усталость +10.', fatigue: 10, skills: { weakFoot: 1.5 } },
  { id: 'fitness', name: 'Повторные рывки', description: 'Выносливость +1,1 и скорость +0,5. Усталость +14.', fatigue: 14, skills: { stamina: 1.1, pace: 0.5 } },
];

const ROSTER_POSITIONS = ['rw', 'st', 'cm', 'cb', 'rw', 'st', 'cm', 'cb', 'gk'];
const ROSTER_OFFSETS = [0, 2, 1, 0, -8, -9, -7, -8, 1];

const TEAMS = [
  {
    id: 'mayak', name: 'Маяк', short: 'МЯК', city: 'Приморск', color: '#3e901b', awayColor: '#eef7dc', secondary: '#c4f36a',
    strength: 64, formation: '4–3–3', coach: 'Виктор Ларин', style: 'Быстрые фланги',
    roster: ['Кирилл Серов', 'Илья Ветров', 'Антон Гринь', 'Матвей Корин', 'Денис Рогов', 'Павел Юдин', 'Олег Ланской', 'Артём Панов', 'Алексей Борин'],
  },
  {
    id: 'sever', name: 'Север', short: 'СВР', city: 'Снежногорск', color: '#7c57df', awayColor: '#eee8ff', secondary: '#b69bf8',
    strength: 72, formation: '4–2–3–1', coach: 'Роман Карев', style: 'Высокий прессинг',
    roster: ['Максим Уваров', 'Вадим Ледов', 'Пётр Климов', 'Степан Альтов', 'Семён Сыч', 'Марат Поляков', 'Данил Новик', 'Глеб Ремизов', 'Игорь Белов'],
  },
  {
    id: 'bastion', name: 'Бастион', short: 'БСТ', city: 'Невский', color: '#d34a40', awayColor: '#fff0d4', secondary: '#fb987b',
    strength: 68, formation: '4–4–2', coach: 'Андрей Гвоздев', style: 'Игра на подборе',
    roster: ['Руслан Терехов', 'Илья Гранов', 'Никита Марин', 'Влад Устов', 'Лев Белецкий', 'Саша Романов', 'Виталий Сергеев', 'Даниил Лисов', 'Сергей Арин'],
  },
  {
    id: 'rubezh', name: 'Рубеж', short: 'РБЖ', city: 'Портовый', color: '#00798c', awayColor: '#d9fffa', secondary: '#5bded2',
    strength: 76, formation: '4–3–3', coach: 'Илья Тихонов', style: 'Позиционная атака',
    roster: ['Ян Тимофеев', 'Григорий Огин', 'Тимур Данин', 'Влад Дронов', 'Василий Мирон', 'Игнат Семёнов', 'Ринат Фадеев', 'Олег Маров', 'Лука Васин'],
  },
  {
    id: 'temp', name: 'Темп', short: 'ТМП', city: 'Лесной', color: '#a36000', awayColor: '#fbf2da', secondary: '#ffd56c',
    strength: 61, formation: '4–4–2', coach: 'Дмитрий Орлик', style: 'Быстрые контратаки',
    roster: ['Денис Нестеров', 'Савелий Прохор', 'Юрий Лапин', 'Артём Томин', 'Дамир Литов', 'Семён Рубин', 'Леонид Котов', 'Андрей Нечай', 'Валерий Соколов'],
  },
  {
    id: 'iskra', name: 'Искра', short: 'ИСК', city: 'Заречный', color: '#3159a4', awayColor: '#eaf2fe', secondary: '#74bbfc',
    strength: 66, formation: '4–2–3–1', coach: 'Евгений Грант', style: 'Игра через центр',
    roster: ['Филипп Жуков', 'Аркадий Воронов', 'Константин Мохов', 'Георгий Осин', 'Артур Волин', 'Роман Булат', 'Давид Серов', 'Лев Ерин', 'Иван Зотов'],
  },
];

const legacyClubs = TEAMS.map((club) => ({
  ...club,
  leagueId: LEGACY_LEAGUE_ID,
  roster: club.roster.map((name, index) => ({
    id: `${club.id}-${index + 1}`,
    name,
    position: ROSTER_POSITIONS[index],
    level: club.strength + ROSTER_OFFSETS[index],
  })),
}));

export const CATALOG_COUNTRIES = COUNTRIES;
export const CATALOG_LEAGUES = LEAGUES.length ? LEAGUES : [LEGACY_LEAGUE];
export const CLUBS = [...legacyClubs, ...WORLD_CLUBS.map((club) => ({
  ...club,
  roster: (club.roster || []).slice().sort((a, b) => b.level - a.level),
}))];
export const CLUBS_BY_ID = Object.fromEntries(CLUBS.map((club) => [club.id, club]));

export function getCountry(countryId) {
  return COUNTRIES.find(({ id }) => id === countryId) || null;
}

export function getLeague(careerOrLeagueId) {
  const leagueId = typeof careerOrLeagueId === 'string' ? careerOrLeagueId : careerOrLeagueId?.leagueId;
  return LEAGUES.find(({ id }) => id === leagueId) || LEGACY_LEAGUE;
}

export function getClubs(leagueId) {
  return CLUBS.filter((club) => club.leagueId === leagueId);
}

export function getSeasonLabel(career, year = career.season) {
  return getLeague(career).id === LEGACY_LEAGUE_ID ? String(year) : `${year}/${String(year + 1).slice(-2)}`;
}

export function getInitialClubs(leagueId = LEGACY_LEAGUE_ID) {
  if (leagueId === LEGACY_LEAGUE_ID) return [CLUBS_BY_ID.mayak, CLUBS_BY_ID.temp, CLUBS_BY_ID.sever];
  const teams = getClubs(leagueId).sort((a, b) => a.strength - b.strength);
  if (teams.length <= 3) return teams;
  return [teams[1], teams[Math.floor(teams.length * 0.4)], teams[Math.floor(teams.length * 0.72)]];
}

export function getCompetitor(clubId, position) {
  return CLUBS_BY_ID[clubId]?.roster.find((player) => player.position === position) || null;
}

function competitorLevel(clubId, position) {
  return getCompetitor(clubId, position)?.level ?? CLUBS_BY_ID[clubId].strength;
}

export function getStartingRole(clubId, position = 'rw') {
  if (CLUBS_BY_ID[clubId].leagueId !== LEGACY_LEAGUE_ID) {
    const level = competitorLevel(clubId, position);
    if (level <= 66) return 'Борьба за основу';
    if (level >= 79) return 'Резерв';
    return 'Игрок ротации';
  }
  if (clubId === 'temp') return 'Основа';
  if (clubId === 'sever') return 'Глубокий резерв';
  return 'Игрок ротации';
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function hasClub(id) {
  return typeof id === 'string' && Object.hasOwn(CLUBS_BY_ID, id);
}

function stableSeed(text) {
  let hash = 2166136261;
  for (const character of text) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
}

function randomFrom(seed) {
  let state = seed || 1;
  return () => {
    state = Math.imul(state, 1664525) + 1013904223 >>> 0;
    return state / 4294967296;
  };
}

function makeSchedule(season, leagueId) {
  const rotation = leagueId === LEGACY_LEAGUE_ID ? LEGACY_ROTATION.slice() : getClubs(leagueId).map(({ id }) => id);
  if (rotation.length < 2) throw new Error('В чемпионате недостаточно клубов для календаря.');
  if (rotation.length % 2) rotation.push(null);
  const firstLeg = [];
  for (let round = 0; round < rotation.length - 1; round += 1) {
    const pairings = [];
    for (let slot = 0; slot < rotation.length / 2; slot += 1) {
      const first = rotation[slot];
      const second = rotation[rotation.length - 1 - slot];
      if (!first || !second) continue;
      const swap = slot === 0 ? round % 2 !== 0 : (round + slot) % 2 === 0;
      pairings.push(swap ? [second, first] : [first, second]);
    }
    firstLeg.push(pairings);
    rotation.splice(1, 0, rotation.pop());
  }
  const returnLeg = firstLeg.map((round) => round.map(([home, away]) => [away, home]));
  const league = getLeague(leagueId);
  const rounds = [...firstLeg, ...returnLeg];
  return rounds.map((pairings, round) => pairings.map(([homeId, awayId]) => ({
    id: makeFixtureId(season, leagueId, round, homeId, awayId),
    season,
    round,
    date: scheduledDate(season, league, round, rounds.length),
    homeId,
    awayId,
    result: null,
  })));
}

function makeFixtureId(season, leagueId, round, homeId, awayId) {
  const prefix = leagueId === LEGACY_LEAGUE_ID ? String(season) : `${season}-${leagueId}`;
  return `${prefix}-${round + 1}-${homeId}-${awayId}`;
}

function scheduledDate(season, league, round, rounds) {
  if (league.id === LEGACY_LEAGUE_ID) {
    return new Date(Date.UTC(season, 7, 8 + ROUND_DAYS[round])).toISOString().slice(0, 10);
  }
  const start = Date.UTC(season, (league.startMonth ?? 8) - 1, league.startDay ?? 15);
  const end = Date.UTC(season + 1, (league.endMonth ?? 5) - 1, league.endDay ?? 24);
  const winterBreak = league.countryId === 'RUS' ? 77 : league.countryId === 'GER' ? 15 : 0;
  const winterRound = Math.round(rounds * 0.58);
  const day = Math.round(round * ((end - start) / 86400000 - winterBreak) / (rounds - 1))
    + (round >= winterRound ? winterBreak : 0);
  return new Date(start + day * 86400000).toISOString().slice(0, 10);
}

function contractFor(clubId, season, seasons, role) {
  return {
    clubId,
    signedSeason: season,
    endSeason: season + seasons - 1,
    wage: (CLUBS_BY_ID[clubId].strength - 50) * 55,
    role,
  };
}

export function createCareer({ name, country, countryId, leagueId, position, foot, appearance, profile, clubId }) {
  const validPosition = Object.hasOwn(BASE_SKILLS, position) ? position : 'rw';
  const validProfile = Object.hasOwn(PROFILE_BONUSES, profile) ? profile : 'balanced';
  const offeredClub = getInitialClubs(leagueId)[0];
  const selectedClub = hasClub(clubId) ? CLUBS_BY_ID[clubId] : offeredClub || CLUBS_BY_ID.mayak;
  const league = getLeague(selectedClub.leagueId);
  const nationality = getCountry(countryId || country) || COUNTRIES.find(({ name }) => name === country);
  const nationalityName = country || (typeof countryId === 'string' && !/^[A-Z]{3}$/.test(countryId) ? countryId : 'Россия');
  const skills = Object.fromEntries(Object.entries(BASE_SKILLS[validPosition]).map(([id, value]) => [
    id, value + (PROFILE_BONUSES[validProfile][id] || 0),
  ]));
  const player = {
    id: PLAYER_ID,
    name: String(name || '').trim().slice(0, 38) || 'Алекс Волков',
    country: nationality?.name || String(nationalityName).slice(0, 80),
    countryId: nationality?.id ?? null,
    position: validPosition,
    foot: foot === 'left' ? 'left' : 'right',
    appearance,
    profile: validProfile,
    skills,
    age: 18,
  };
  const season = league.firstSeason ?? FIRST_SEASON;
  const career = {
    version: SAVE_VERSION,
    seed: stableSeed(`${player.name}:${selectedClub.id}:${Date.now()}`),
    player,
    leagueId: league.id,
    season,
    round: 0,
    clubId: selectedClub.id,
    schedule: makeSchedule(season, league.id),
    contract: contractFor(selectedClub.id, season, 2, getStartingRole(selectedClub.id, validPosition)),
    loan: null,
    loanRequestedRound: null,
    lastMove: null,
    futureMove: null,
    form: 62,
    fatigue: 12,
    coachTrust: 50,
    earnings: 0,
    preparation: null,
    activeMatch: null,
    pendingReportId: null,
    tutorialCompleted: false,
    reports: [],
    history: [],
    milestones: [],
    clubHistory: [{ clubId: selectedClub.id, season, round: 0, type: 'debut' }],
  };
  saveCareer(career);
  return career;
}

export function encodeCareer(career) {
  return JSON.stringify(career);
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInteger = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const isNumber = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const isText = (value, max = 180, empty = false) => typeof value === 'string' && value.length <= max && (empty || value.length > 0);

function requireSave(condition) {
  if (!condition) throw new Error('В файле сохранения неполные или противоречивые данные.');
}

function migrateLegacy(career) {
  requireSave(isRecord(career.player) && Array.isArray(career.reports) && Array.isArray(career.history));
  const nationality = COUNTRIES.find(({ name }) => name === career.player.country);
  career.player.countryId = nationality?.id ?? null;
  for (const season of career.history) {
    requireSave(isRecord(season));
    season.leagueId = LEGACY_LEAGUE_ID;
  }
  for (const report of career.reports) {
    requireSave(isRecord(report));
    report.leagueId = LEGACY_LEAGUE_ID;
  }
  Object.assign(career, {
    version: SAVE_VERSION, leagueId: LEGACY_LEAGUE_ID, coachTrust: 50, earnings: 0,
    pendingReportId: null, tutorialCompleted: true, futureMove: null,
  });
}

function validateFixture(fixture, season, leagueId, registry, decided) {
  requireSave(isRecord(fixture) && fixture.season === season && isInteger(fixture.round, 0, 79)
    && CLUBS_BY_ID[fixture.homeId]?.leagueId === leagueId && CLUBS_BY_ID[fixture.awayId]?.leagueId === leagueId
    && fixture.homeId !== fixture.awayId && fixture.id === makeFixtureId(season, leagueId, fixture.round, fixture.homeId, fixture.awayId)
    && isText(fixture.date, 10) && /^\d{4}-\d{2}-\d{2}$/.test(fixture.date) && Number.isFinite(Date.parse(fixture.date))
    && !registry.has(fixture.id));
  registry.set(fixture.id, fixture);
  if (!decided) {
    requireSave(fixture.result === null);
    return;
  }
  const result = fixture.result;
  requireSave(isRecord(result) && isInteger(result.homeScore, 0, 90) && isInteger(result.awayScore, 0, 90)
    && Array.isArray(result.goals) && result.goals.length === result.homeScore + result.awayScore);
  let homeGoals = 0;
  for (const goal of result.goals) {
    requireSave(isRecord(goal) && isInteger(goal.minute, 0, 90)
      && (goal.clubId === fixture.homeId || goal.clubId === fixture.awayId)
      && [goal.scorerId, goal.scorerName, goal.assistId, goal.assistName].every((value) => value === undefined || value === null || isText(value)));
    if (goal.clubId === fixture.homeId) homeGoals += 1;
  }
  requireSave(homeGoals === result.homeScore);
}

function validateReport(report, fixture) {
  requireSave(isRecord(report) && fixture?.result && fixture.season === report.season && fixture.round === report.round
    && fixture.homeId === report.homeId && fixture.awayId === report.awayId
    && [fixture.homeId, fixture.awayId].includes(report.clubId)
    && fixture.result.homeScore === report.homeScore && fixture.result.awayScore === report.awayScore
    && report.goals === fixture.result.goals.filter((goal) => goal.scorerId === PLAYER_ID).length
    && report.assists === fixture.result.goals.filter((goal) => goal.assistId === PLAYER_ID).length
    && isInteger(report.minutes, 0, 90) && isNumber(report.rating, 0, 10) && typeof report.started === 'boolean'
    && Array.isArray(report.events) && Array.isArray(report.actions) && isRecord(report.stats));
  for (const event of [...report.events, ...report.actions]) {
    requireSave(isRecord(event) && isInteger(event.minute, 0, 90) && isText(event.text, 500));
  }
  if (report.objective != null) {
    const objective = report.objective;
    requireSave(isRecord(objective) && isText(objective.title, 180) && isText(objective.description, 300)
      && isInteger(objective.progress, 0, 300) && isInteger(objective.target, 1, 300) && typeof objective.completed === 'boolean');
  }
  if (report.effects != null) {
    requireSave(isRecord(report.effects) && ['form', 'fatigue', 'coachTrust'].every((key) => isNumber(report.effects[key], -100, 100))
      && isNumber(report.effects.wage, 0, 10000000));
  }
  delete report.goalsLedger;
  delete report.goalEvents;
}

function validateActiveMatch(match, fixture, career) {
  requireSave(isRecord(match) && fixture && match.fixtureId === fixture.id && match.clubId === career.clubId
    && match.home?.id === fixture.homeId && match.away?.id === fixture.awayId && match.player?.id === PLAYER_ID
    && ['sim', 'live', 'halftime', 'fulltime'].includes(match.phase) && ['home', 'away'].includes(match.ownSide)
    && isNumber(match.minute, 0, 90) && isInteger(match.homeScore, 0, 90) && isInteger(match.awayScore, 0, 90)
    && isInteger(match.seed, 0, 4294967295) && [-1, 1].includes(match.attackDir)
    && Array.isArray(match.events) && Array.isArray(match.actions) && Array.isArray(match.goals)
    && isRecord(match.selection) && isRecord(match.stats) && isRecord(match.ball) && Array.isArray(match.players)
    && match.players.length > 0 && match.players.length <= 30
    && match.players.every((player) => isRecord(player) && isText(player.id) && isNumber(player.x, -6, 112) && isNumber(player.y, -6, 76))
    && (match.phase !== 'live' || isRecord(match.episode)));
  match.home = { ...CLUBS_BY_ID[fixture.homeId], strength: match.home.strength };
  match.away = { ...CLUBS_BY_ID[fixture.awayId], strength: match.away.strength };
  match.player = { ...career.player, fatigue: career.fatigue, form: career.form };
  requireSave(isNumber(match.home.strength, 0, 120) && isNumber(match.away.strength, 0, 120));
  const competition = getLeague(career);
  match.competition = { id: competition.id, name: competition.name, short: competition.short };
}

export function decodeCareer(text) {
  let career;
  try {
    career = JSON.parse(text);
  } catch {
    throw new Error('Не удалось прочитать JSON-файл карьеры.');
  }
  if (!isRecord(career) || ![1, SAVE_VERSION].includes(career.version)) {
    throw new Error('Эта версия файла карьеры не поддерживается.');
  }
  if (career.version === 1) migrateLegacy(career);
  const { player } = career;
  const league = getLeague(career);
  requireSave(league.id === career.leagueId && hasClub(career.clubId) && CLUBS_BY_ID[career.clubId].leagueId === league.id
    && isRecord(player) && player.id === PLAYER_ID && isText(player.name, 38)
    && isText(player.country, 80) && (player.countryId === null || Boolean(getCountry(player.countryId)))
    && (player.appearance == null || ['string', 'number'].includes(typeof player.appearance))
    && Object.hasOwn(BASE_SKILLS, player.position) && Object.hasOwn(PROFILE_BONUSES, player.profile)
    && ['left', 'right'].includes(player.foot) && isInteger(player.age, 18, 220)
    && isRecord(player.skills) && Object.keys(SKILLS).every((key) => isNumber(player.skills[key], 0, 100))
    && isInteger(career.season, 1900, 2200) && isInteger(career.seed, 0, 4294967295)
    && isNumber(career.form, 0, 100) && isNumber(career.fatigue, 0, 100)
    && isNumber(career.coachTrust, 0, 100) && isNumber(career.earnings, 0, 1000000000)
    && typeof career.tutorialCompleted === 'boolean'
    && Array.isArray(career.schedule) && isInteger(career.round, 0, career.schedule.length)
    && Array.isArray(career.history) && Array.isArray(career.reports)
    && Array.isArray(career.clubHistory) && Array.isArray(career.milestones)
    && isRecord(career.contract) && hasClub(career.contract.clubId) && isInteger(career.contract.endSeason, 1900, 2205)
    && isNumber(career.contract.wage, 0, 10000000) && isText(career.contract.role));

  const leagueClubs = getClubs(career.leagueId);
  const schedule = makeSchedule(career.season, career.leagueId);
  requireSave(career.schedule.length === schedule.length);
  const fixtures = new Map();
  const pairings = new Set();
  for (const [round, group] of career.schedule.entries()) {
    requireSave(Array.isArray(group) && group.length === Math.floor(leagueClubs.length / 2));
    const paired = new Set();
    for (const fixture of group) {
      validateFixture(fixture, career.season, career.leagueId, fixtures, round < career.round);
      const pairing = `${fixture.homeId}/${fixture.awayId}`;
      requireSave(fixture.round === round && !paired.has(fixture.homeId) && !paired.has(fixture.awayId) && !pairings.has(pairing));
      pairings.add(pairing);
      paired.add(fixture.homeId);
      paired.add(fixture.awayId);
    }
  }
  for (const season of career.history) {
    requireSave(isRecord(season) && isInteger(season.season, 1900, career.season - 1)
      && getLeague(season.leagueId).id === season.leagueId && CLUBS_BY_ID[season.winnerId]?.leagueId === season.leagueId
      && Array.isArray(season.fixtures) && Array.isArray(season.table) && isRecord(season.stats));
    requireSave(['appearances', 'minutes', 'goals', 'assists'].every((key) => isInteger(season.stats[key], 0, 10000))
      && isNumber(season.stats.rating, 0, 10));
    for (const fixture of season.fixtures) validateFixture(fixture, season.season, season.leagueId, fixtures, true);
    for (const row of season.table) {
      requireSave(isRecord(row) && CLUBS_BY_ID[row.clubId]?.leagueId === season.leagueId
        && isInteger(row.played, 0, 80) && isInteger(row.points, 0, 240));
    }
  }
  const reports = new Set();
  for (const report of career.reports) {
    requireSave(isRecord(report) && !reports.has(report.fixtureId));
    validateReport(report, fixtures.get(report.fixtureId));
    reports.add(report.fixtureId);
  }
  for (const move of career.clubHistory) requireSave(isRecord(move) && hasClub(move.clubId) && isInteger(move.season, 1900, career.season));
  for (const note of career.milestones) requireSave(isRecord(note) && isText(note.name, 200) && isText(note.description, 500) && isInteger(note.season, 1900, career.season));
  requireSave(career.pendingReportId === null || career.reports.at(-1)?.fixtureId === career.pendingReportId);
  for (const action of [career.lastMove, career.loanRequestedRound, career.preparation]) {
    requireSave(action === null || isRecord(action) && isInteger(action.season, 1900, career.season)
      && isInteger(action.round, 0, 80));
  }
  if (career.preparation) requireSave(TRAININGS.some(({ id }) => id === career.preparation.id));
  if (career.activeMatch !== null) validateActiveMatch(career.activeMatch, getNextFixture(career), career);
  if (career.futureMove !== null) {
    const move = career.futureMove;
    requireSave(isRecord(move) && hasClub(move.clubId) && CLUBS_BY_ID[move.clubId].leagueId === move.leagueId
      && move.season === career.season + 1 && isInteger(move.seasons, 1, 3) && isText(move.role));
  }
  if (career.loan !== null) {
    requireSave(isRecord(career.loan) && CLUBS_BY_ID[career.loan.originalClubId]?.leagueId === career.leagueId
      && isNumber(career.loan.wage, 0, 10000000));
  }
  return career;
}

export function saveCareer(career) {
  localStorage.setItem(STORAGE_KEY, encodeCareer(career));
  return career;
}

export function loadCareer() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? decodeCareer(saved) : null;
  } catch {
    return null;
  }
}

export function deleteCareer() {
  localStorage.removeItem(STORAGE_KEY);
}

export function getPendingReport(career) {
  return career.reports.find(({ fixtureId }) => fixtureId === career.pendingReportId) || null;
}

export function acknowledgeReport(career) {
  if (!career.pendingReportId) return false;
  career.pendingReportId = null;
  saveCareer(career);
  return true;
}

export function completeTutorial(career) {
  if (career.tutorialCompleted) return false;
  career.tutorialCompleted = true;
  saveCareer(career);
  return true;
}

export function getNextFixture(career) {
  return career.schedule[career.round]?.find(({ homeId, awayId }) => homeId === career.clubId || awayId === career.clubId) || null;
}

export function getLastFixture(career) {
  const report = career.reports.at(-1);
  return career.schedule.flat().find(({ id }) => id === report?.fixtureId)
    || career.history.at(-1)?.fixtures.find(({ id }) => id === report?.fixtureId) || null;
}

export function getDecision(career) {
  const club = CLUBS_BY_ID[career.clubId];
  const competitor = getCompetitor(club.id, career.player.position);
  const recent = career.reports.filter((report) => report.clubId === club.id && report.minutes > 0).slice(-3);
  const average = recent.length ? recent.reduce((sum, report) => sum + report.rating, 0) / recent.length : 6;
  const { position, skills } = career.player;
  const skillPairs = { rw: ['pace', 'control'], st: ['shooting', 'control'], cm: ['passing', 'control'], cb: ['defense', 'passing'] };
  const [first, second] = skillPairs[position];
  const roleScore = skills[first] * 0.55 + skills[second] * 0.45
    + (career.form - 62) * 0.32 + (average - 6) * 3.2
    + (career.coachTrust - 50) * 0.2 - Math.max(0, career.fatigue - 20) * 0.25;
  const fit = position === 'st' && club.formation === '4–4–2' ? 3 : 0;
  const guaranteedDebutSub = recent.length === 0 && club.id === 'mayak';
  const fresh = career.fatigue < 45;
  const unavailable = career.fatigue >= 78;
  const starter = fresh && !guaranteedDebutSub && (roleScore + fit >= competitorLevel(club.id, position) - 1 || recent.length === 0 && club.id === 'temp');
  let reason;
  if (unavailable) {
    reason = `Накопилась усталость (${Math.round(career.fatigue)}%). Проведёшь матч в запасе, чтобы восстановиться к следующему туру.`;
  } else if (!fresh) {
    reason = `После последних нагрузок усталость достигла ${Math.round(career.fatigue)}%. Начнёшь в запасе, чтобы провести концовку в высоком темпе.`;
  } else if (guaranteedDebutSub) {
    reason = `Со старта играет ${competitor.name}. В дебюте получишь около двадцати минут, когда у соперника появятся свободные зоны.`;
  } else if (starter && recent.length && average >= 6.5) {
    reason = `В последних матчах за клуб твоя средняя оценка ${average.toFixed(1).replace('.', ',')}. Ты заслужил место в основе.`;
  } else if (starter && fit) {
    reason = `Сыграем в два нападающих по схеме ${club.formation}. Твои рывки пригодятся с первых минут.`;
  } else if (starter && competitor) {
    reason = `Форма и свежесть дают тебе преимущество в конкуренции с игроком ${competitor.name}. Начинаешь в основе.`;
  } else if (starter) {
    reason = `Текущая форма позволяет выпустить тебя с первых минут в схеме ${club.formation}.`;
  } else if (!competitor) {
    reason = `Сегодня начнёшь в запасе. Для места в старте подними форму и заслужи доверие тренера.`;
  } else {
    reason = `В схеме ${club.formation} на твоей позиции начнёт ${competitor.name}. Выход со скамейки даст шанс повлиять на концовку.`;
  }
  let entryMinute = career.form >= 68 ? 60 : 70;
  if (guaranteedDebutSub) entryMinute = 68;
  if (career.fatigue >= 55) entryMinute = 78;
  if (unavailable) entryMinute = 90;
  if (starter) entryMinute = 0;
  return { role: starter ? 'starter' : 'bench', entryMinute, reason, competitor, formation: club.formation };
}

export function getTacticalObjective(career, fixture = getNextFixture(career)) {
  if (!fixture) return null;
  const opponentId = fixture.homeId === career.clubId ? fixture.awayId : fixture.homeId;
  const opponent = CLUBS_BY_ID[opponentId];
  const role = career.player.position;
  const opponentPresses = /прессинг/i.test(opponent.style || '') || opponent.strength - CLUBS_BY_ID[career.clubId].strength > 8;
  if (role === 'rw') {
    return { id: 'flank', title: 'Дать атаке ширину', description: 'Откройся в свободную зону у линии, пока мяч у партнёра.', metric: 'runs', target: 1 };
  }
  if (role === 'st') {
    return { id: 'finish', title: 'Завершить атаку', description: 'Найди пространство между защитниками и нанеси удар.', metric: 'shots', target: 1 };
  }
  if (role === 'cb') {
    return { id: 'protect', title: 'Закрыть путь к воротам', description: 'Перехвати передачу или отними мяч у соперника.', metric: 'defensiveActions', target: 1 };
  }
  return { id: 'control', title: 'Продвинуть мяч через центр', description: opponentPresses
    ? 'Выйди из-под прессинга точной передачей партнёру.'
    : 'Создай направление атаки точной передачей партнёру.', metric: 'passes', target: 1 };
}

export function startMatch(career) {
  if (career.activeMatch) return career.activeMatch;
  const fixture = getNextFixture(career);
  if (!fixture || fixture.result) return null;
  const table = getTable(career);
  const [home, away] = [fixture.homeId, fixture.awayId].map((clubId) => {
    const club = CLUBS_BY_ID[clubId];
    const row = table.find((entry) => entry.clubId === clubId);
    return { ...club, strength: club.strength + formValue(row) * 0.7 };
  });
  const match = createMatch({
    home,
    away,
    clubId: career.clubId,
    player: { ...career.player, fatigue: career.fatigue, form: career.form },
    selection: getDecision(career),
    season: career.season,
    round: career.round,
    seed: stableSeed(`${career.seed}:${fixture.id}`),
    fixtureId: fixture.id,
  });
  const competition = getLeague(career);
  match.competition = { id: competition.id, name: competition.name, short: competition.short };
  match.objective = getTacticalObjective(career, fixture);
  career.activeMatch = match;
  saveCareer(career);
  return match;
}

function makeGoal(club, minute, random) {
  const roster = club.roster || [];
  const scorers = roster.flatMap((player) => Array(({ st: 4, rw: 3, cm: 2, cb: 1 })[player.position] || 0).fill(player));
  const scorer = scorers[Math.floor(random() * scorers.length)];
  const options = roster.filter((player) => player !== scorer && ['st', 'rw', 'cm'].includes(player.position));
  const assist = scorer && random() < 0.8 ? options[Math.floor(random() * options.length)] : null;
  return {
    minute, clubId: club.id, scorerId: scorer?.id ?? null, scorerName: scorer?.name ?? 'Автор гола не подтверждён',
    assistId: assist?.id ?? null, assistName: assist?.name ?? null,
  };
}

function poisson(mean, random) {
  const limit = Math.exp(-mean);
  let sample = random();
  let goals = 0;
  while (sample > limit && goals < 7) {
    goals += 1;
    sample *= random();
  }
  return goals;
}

function formValue(row) {
  return row.form.reduce((sum, form) => sum + (form === 'W' ? 1 : form === 'L' ? -1 : 0), 0);
}

function simulateFixture(fixture, seed, standings) {
  const random = randomFrom(stableSeed(`${seed}:${fixture.id}:league`));
  const home = CLUBS_BY_ID[fixture.homeId];
  const away = CLUBS_BY_ID[fixture.awayId];
  const gap = (home.strength - away.strength) / 18 + (formValue(standings[home.id]) - formValue(standings[away.id])) * 0.045;
  const homeScore = poisson(clamp(1.43 + gap, 0.28, 3.3), random);
  const awayScore = poisson(clamp(1.17 - gap, 0.25, 3.15), random);
  const goals = [];
  for (const [club, score] of [[home, homeScore], [away, awayScore]]) {
    for (let index = 0; index < score; index += 1) {
      goals.push(makeGoal(club, Math.floor(random() * 89) + 1, random));
    }
  }
  return { homeScore, awayScore, goals: goals.sort((a, b) => a.minute - b.minute) };
}

function goalsForMatch(fixture, match, homeScore, awayScore, seed) {
  const goals = [];
  const random = randomFrom(seed);
  for (const [clubId, score] of [[fixture.homeId, homeScore], [fixture.awayId, awayScore]]) {
    const club = CLUBS_BY_ID[clubId];
    const valid = (match.goals || []).filter((goal) => goal.clubId === clubId).slice(0, score);
    goals.push(...valid.map((goal) => ({ ...goal })));
    for (let index = valid.length; index < score; index += 1) {
      goals.push(makeGoal(club, Math.floor(random() * 89) + 1, random));
    }
  }
  return goals.sort((a, b) => a.minute - b.minute);
}

function addMilestone(career, type, name, description) {
  if (!career.milestones.some((milestone) => milestone.type === type)) {
    career.milestones.push({ type, name, description, season: career.season, round: career.round });
  }
}

function growSkills(career, growth) {
  for (const [skill, change] of Object.entries(growth)) {
    career.player.skills[skill] = Math.round(clamp(career.player.skills[skill] + change, 0, 99) * 100) / 100;
  }
}

function objectiveOutcome(objective, stats) {
  if (!objective) return null;
  const progress = objective.metric === 'defensiveActions' ? (stats.tackles || 0) + (stats.interceptions || 0)
    : stats[objective.metric] || 0;
  return { ...objective, progress, completed: progress >= objective.target };
}

export function finishMatch(career, match = career.activeMatch) {
  if (!match) return null;
  const existing = career.reports.find((report) => report.fixtureId === match.fixtureId);
  if (existing) return existing;
  const fixture = getNextFixture(career);
  if (!fixture || fixture.result || match.fixtureId !== fixture.id || match.phase !== 'fulltime') return null;

  const homeScore = match.homeScore;
  const awayScore = match.awayScore;
  const goals = goalsForMatch(fixture, match, homeScore, awayScore, career.seed);
  const before = { form: career.form, fatigue: career.fatigue, coachTrust: career.coachTrust };
  const previousTable = Object.fromEntries(getTable(career).map((row) => [row.clubId, row]));
  fixture.result = { homeScore, awayScore, goals };
  for (const other of career.schedule[career.round]) {
    if (other !== fixture) other.result = simulateFixture(other, career.seed, previousTable);
  }

  const minutes = Math.round(clamp(match.minutesPlayed || 0, 0, 90));
  const report = {
    fixtureId: fixture.id,
    clubId: career.clubId,
    leagueId: career.leagueId,
    season: career.season,
    round: career.round,
    homeId: fixture.homeId,
    awayId: fixture.awayId,
    homeScore,
    awayScore,
    minutes,
    rating: minutes ? Math.round(clamp(match.rating || 6.0, 1, 10) * 10) / 10 : 0,
    goals: goals.filter(({ scorerId }) => scorerId === PLAYER_ID).length,
    assists: goals.filter(({ assistId }) => assistId === PLAYER_ID).length,
    events: Array.isArray(match.events) ? match.events.slice() : [],
    actions: Array.isArray(match.actions) ? match.actions.slice() : [],
    stats: { ...match.stats },
    objective: objectiveOutcome(match.objective || getTacticalObjective(career, fixture), match.stats || {}),
    started: match.selection?.role === 'starter' || minutes >= 86,
  };
  const previousBest = getCareerStats(career).bestRating;
  career.reports.push(report);

  if (minutes > 0) {
    const workload = minutes * (0.25 - career.player.skills.stamina / 1000);
    const recovery = career.round % 4 === 2 ? 5 : 10;
    career.fatigue = clamp(career.fatigue + workload - recovery, 0, 88);
    career.form = clamp(career.form + (report.rating - 6.05) * 4.2 + report.goals * 0.8 + report.assists * 0.6, 32, 93);
    const trust = (report.rating - 6.15) * 1.4 + (report.objective?.completed ? 3 : minutes >= 45 ? -1 : 0);
    career.coachTrust = clamp(career.coachTrust + Math.round(trust), 0, 100);
    const growth = (minutes / 90) * clamp(report.rating - 3.5, 0, 6.5) * 0.08;
    const emphasis = { rw: ['pace', 'control'], st: ['shooting', 'control'], cm: ['passing', 'control'], cb: ['defense', 'passing'] };
    const [main, secondary] = emphasis[career.player.position];
    growSkills(career, { [main]: growth, [secondary]: growth * 0.65, stamina: growth * 0.5 });
    addMilestone(career, 'debut', 'Профессиональный дебют', `Первые минуты за «${CLUBS_BY_ID[career.clubId].name}». ${getLeague(career).name}.`);
    if (report.started) addMilestone(career, 'start', 'Первый матч в основе', 'Тренер включил тебя в стартовый состав.');
    if (report.goals) addMilestone(career, 'goal', 'Первый гол', 'Первый мяч в профессиональной карьере.');
    if (report.assists) addMilestone(career, 'assist', 'Первая голевая передача', 'Партнёр завершил созданный тобой момент.');
    if (report.rating >= 8.5 && report.rating > previousBest) {
      addMilestone(career, 'excellent', 'Первый большой матч', `Оценка ${report.rating.toFixed(1).replace('.', ',')} за выступление.`);
    }
  } else {
    career.fatigue = Math.max(0, career.fatigue - 12);
  }

  const wage = career.loan?.wage ?? career.contract.wage;
  const bonus = report.objective?.completed ? Math.round(wage * 0.08) : 0;
  report.effects = {
    form: Math.round((career.form - before.form) * 10) / 10,
    fatigue: Math.round((career.fatigue - before.fatigue) * 10) / 10,
    coachTrust: career.coachTrust - before.coachTrust,
    wage: wage + bonus,
    bonus,
  };
  career.earnings += report.effects.wage;
  career.round += 1;
  career.preparation = null;
  career.activeMatch = null;
  career.pendingReportId = report.fixtureId;
  if (career.round === career.schedule.length) {
    const champion = getTable(career)[0].clubId;
    if (champion === career.clubId) addMilestone(career, `title-${career.season}`, 'Чемпион лиги', `«${CLUBS_BY_ID[champion].name}» занял первое место. ${getLeague(career).name}, ${getSeasonLabel(career)}.`);
    const seasonStats = getSeasonStats(career);
    if (seasonStats.appearances >= 6 && seasonStats.rating >= 7.3 && (seasonStats.goals + seasonStats.assists >= 3 || career.player.position === 'cb' && seasonStats.minutes >= 480)) {
      addMilestone(career, 'international', 'Приглашение в сборную', `Штаб сборной страны «${career.player.country}» пригласил тебя на тренировочный сбор.`);
    }
  }
  saveCareer(career);
  return report;
}

export function train(career, id) {
  const training = TRAININGS.find((entry) => entry.id === id);
  if (!training || career.preparation || career.activeMatch || !getNextFixture(career)) return false;
  growSkills(career, training.skills);
  career.fatigue = clamp(career.fatigue + training.fatigue, 0, 88);
  career.preparation = { id, round: career.round, season: career.season };
  saveCareer(career);
  return true;
}

export function getTable(career) {
  const rows = Object.fromEntries(getClubs(career.leagueId).map((club) => [club.id, {
    clubId: club.id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, form: [],
  }]));
  for (const { homeId, awayId, result } of career.schedule.flat()) {
    if (!result) continue;
    const { homeScore, awayScore } = result;
    for (const [id, scored, conceded] of [[homeId, homeScore, awayScore], [awayId, awayScore, homeScore]]) {
      const row = rows[id];
      row.played += 1;
      row.gf += scored;
      row.ga += conceded;
      row.gd = row.gf - row.ga;
      if (scored > conceded) {
        row.won += 1;
        row.points += 3;
        row.form.push('W');
      } else if (scored === conceded) {
        row.drawn += 1;
        row.points += 1;
        row.form.push('D');
      } else {
        row.lost += 1;
        row.form.push('L');
      }
      if (row.form.length > 5) row.form.shift();
    }
  }
  return Object.values(rows).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.clubId.localeCompare(b.clubId));
}

export function getLeaders(career) {
  const lists = { scorers: new Map(), assists: new Map() };
  for (const { result } of career.schedule.flat()) {
    for (const goal of result?.goals || []) {
      for (const [category, id, name] of [['scorers', goal.scorerId, goal.scorerName], ['assists', goal.assistId, goal.assistName]]) {
        if (!id || !name) continue;
        const table = lists[category];
        const player = table.get(id) || { id, name, clubId: goal.clubId, total: 0 };
        player.clubId = goal.clubId;
        player.total += 1;
        table.set(id, player);
      }
    }
  }
  return Object.fromEntries(Object.entries(lists).map(([category, people]) => [
    category, [...people.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ru')),
  ]));
}

function summarize(reports) {
  const stats = { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, rating: 0, bestRating: 0 };
  for (const report of reports) {
    stats.goals += report.goals;
    stats.assists += report.assists;
    if (report.minutes <= 0) continue;
    stats.appearances += 1;
    stats.starts += Number(report.started);
    stats.minutes += report.minutes;
    stats.rating += report.rating;
    stats.bestRating = Math.max(stats.bestRating, report.rating);
  }
  if (stats.appearances) stats.rating = Math.round(stats.rating / stats.appearances * 10) / 10;
  return stats;
}

export function getSeasonStats(career) {
  return summarize(career.reports.filter(({ season }) => season === career.season));
}

export function getCareerStats(career) {
  return summarize(career.reports);
}

export function getClubStats(career) {
  return CLUBS.flatMap((club) => {
    const reports = career.reports.filter(({ clubId }) => clubId === club.id);
    return reports.length ? [{ clubId: club.id, ...summarize(reports) }] : [];
  });
}

function makeOffer(career, club, type, reason) {
  const competitor = getCompetitor(club.id, career.player.position);
  const role = type === 'renewal' ? career.contract.role
    : type === 'loan' || competitorLevel(club.id, career.player.position) <= competitorLevel(career.clubId, career.player.position) ? 'Борьба за основу' : 'Игрок ротации';
  const seasons = type === 'loan' ? 1 : 2;
  const joinsSeason = type === 'transfer' && (club.leagueId !== career.leagueId || career.round === career.schedule.length)
    ? career.season + 1 : career.season;
  const terms = contractFor(club.id, joinsSeason, seasons, role);
  const endSeason = type === 'renewal' ? career.contract.endSeason + seasons : terms.endSeason;
  const wage = type === 'renewal' ? Math.round(career.contract.wage * 1.1) : terms.wage;
  return { id: `${type}-${club.id}`, type, clubId: club.id, leagueId: club.leagueId, role, competitor, reason, seasons, joinsSeason, endSeason, wage };
}

export function getOffers(career) {
  if (career.activeMatch) return [];
  const currentClub = CLUBS_BY_ID[career.clubId];
  const last = career.reports.at(-1);
  const movable = career.round >= 1 && last && (career.lastMove === null || career.lastMove.season !== career.season || career.round - career.lastMove.round >= 3);
  const offers = [];

  if (movable && !career.loan && !career.futureMove) {
    const position = career.player.position;
    const alternatives = getClubs(career.leagueId).filter(({ id }) => id !== currentClub.id);
    alternatives.sort((a, b) => competitorLevel(a.id, position) - competitorLevel(b.id, position));
    const opening = career.leagueId === LEGACY_LEAGUE_ID
      ? CLUBS_BY_ID[currentClub.id === 'temp' ? 'iskra' : 'temp'] : alternatives[0];
    const positionName = POSITIONS.find(({ id }) => id === career.player.position).name.toLowerCase();
    if (opening) offers.push(makeOffer(career, opening, 'transfer', `Клубу «${opening.name}» нужен ${positionName}. Скаут изучил твои выступления и предложил место в составе.`));
    const seasonStats = getSeasonStats(career);
    if (seasonStats.appearances >= 2 && seasonStats.rating >= 7.1) {
      const ambitious = career.leagueId === LEGACY_LEAGUE_ID && currentClub.id !== 'rubezh' ? CLUBS_BY_ID.rubezh
        : alternatives.find(({ strength, id }) => strength > currentClub.strength && id !== opening?.id);
      if (ambitious) offers.push(makeOffer(career, ambitious, 'transfer', `У клуба «${ambitious.name}» плотный календарь. Штаб ищет игрока твоей позиции для ротации после серии сильных выступлений.`));
    }
    if (career.loanRequestedRound && career.round < career.schedule.length) {
      const loanClub = career.leagueId === LEGACY_LEAGUE_ID ? CLUBS_BY_ID[currentClub.id === 'bastion' ? 'iskra' : 'bastion'] : alternatives[0];
      if (loanClub) offers.push(makeOffer(career, loanClub, 'loan', `«${loanClub.name}» хочет закрыть твою позицию до конца сезона. После аренды действует основной контракт.`));
    }
    if (career.round === career.schedule.length && seasonStats.appearances >= 6 && seasonStats.rating >= 6.7 && career.leagueId !== LEGACY_LEAGUE_ID) {
      const offersAbroad = WORLD_CLUBS.filter((club) => club.leagueId !== career.leagueId
        && getClubs(club.leagueId).length >= 2 && Math.abs(club.strength - currentClub.strength) <= 7);
      offersAbroad.sort((a, b) => competitorLevel(a.id, position) - competitorLevel(b.id, position));
      const abroad = offersAbroad[0];
      if (abroad) offers.push(makeOffer(career, abroad, 'transfer', `Скауты клуба «${abroad.name}» из чемпионата «${getLeague(abroad.leagueId).name}» следили за тобой в этом сезоне. Они предлагают перейти к следующему сезону.`));
    }
  }
  if (!career.loan && career.contract.endSeason <= career.season + 1 && career.round >= Math.floor(career.schedule.length / 2)) {
    offers.push(makeOffer(career, currentClub, 'renewal', 'Тренер рассчитывает на тебя и готов сохранить место в команде на следующий сезон.'));
  }
  return offers;
}

export function canRequestLoan(career) {
  if (career.round < 1 || career.activeMatch || career.loan || career.loanRequestedRound || career.futureMove || !getNextFixture(career)) return false;
  return career.lastMove?.season !== career.season || career.round - career.lastMove.round >= 3;
}

export function requestLoan(career) {
  if (!canRequestLoan(career)) return false;
  career.loanRequestedRound = { season: career.season, round: career.round };
  saveCareer(career);
  return true;
}

export function acceptOffer(career, id) {
  const offer = getOffers(career).find((candidate) => candidate.id === id);
  if (!offer) return false;
  if (offer.type === 'renewal') {
    career.contract = { ...career.contract, endSeason: offer.endSeason, wage: offer.wage };
  } else if (offer.joinsSeason > career.season) {
    career.futureMove = { clubId: offer.clubId, leagueId: offer.leagueId, season: offer.joinsSeason, seasons: offer.seasons, role: offer.role };
  } else {
    if (offer.type === 'loan') {
      career.loan = { originalClubId: career.clubId, endSeason: career.season, role: offer.role, wage: offer.wage };
    } else {
      career.contract = contractFor(offer.clubId, career.season, offer.seasons, offer.role);
    }
    career.clubId = offer.clubId;
    career.coachTrust = 50;
    career.clubHistory.push({ clubId: offer.clubId, season: career.season, round: career.round, type: offer.type });
    career.lastMove = { season: career.season, round: career.round };
    career.loanRequestedRound = null;
    addMilestone(career, offer.type, offer.type === 'loan' ? 'Первая аренда' : 'Первый трансфер', `Начинаешь новый этап в клубе «${CLUBS_BY_ID[offer.clubId].name}».`);
  }
  saveCareer(career);
  return true;
}

export function startNextSeason(career) {
  if (career.activeMatch || career.round !== career.schedule.length) return false;
  const table = getTable(career);
  career.history.push({
    season: career.season,
    leagueId: career.leagueId,
    winnerId: table[0].clubId,
    table,
    stats: getSeasonStats(career),
    leaders: getLeaders(career),
    fixtures: career.schedule.flat(),
  });
  career.season += 1;
  career.round = 0;
  career.player.age += 1;
  if (career.player.age <= 22) {
    growSkills(career, { stamina: 0.6, control: 0.4 });
  } else if (career.player.age >= 31) {
    growSkills(career, { pace: -0.75, stamina: -0.65 });
  }
  career.preparation = null;
  career.pendingReportId = null;
  career.loanRequestedRound = null;
  career.fatigue = 5;
  career.form = Math.round((career.form + 62) / 2);
  if (career.loan) {
    career.clubId = career.loan.originalClubId;
    career.clubHistory.push({ clubId: career.clubId, season: career.season, round: 0, type: 'return' });
    career.loan = null;
  }
  if (career.futureMove?.season === career.season) {
    const move = career.futureMove;
    career.clubId = move.clubId;
    career.leagueId = move.leagueId;
    career.contract = contractFor(move.clubId, career.season, move.seasons, move.role);
    career.clubHistory.push({ clubId: career.clubId, season: career.season, round: 0, type: 'transfer' });
    career.lastMove = { season: career.season, round: 0 };
    career.futureMove = null;
    career.coachTrust = 50;
    addMilestone(career, 'transfer', 'Первый трансфер', `Начинаешь новый этап в клубе «${CLUBS_BY_ID[career.clubId].name}».`);
  }
  career.schedule = makeSchedule(career.season, career.leagueId);
  if (career.contract.endSeason < career.season) {
    career.contract = contractFor(career.clubId, career.season, 1, 'Игрок ротации');
  }
  saveCareer(career);
  return true;
}
