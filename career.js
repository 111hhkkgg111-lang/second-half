import {
  advanceWorld, careerTeam, eligibleForPromotion, hasLadder, isLower, nextDivision,
  seasonOutcomes, validWorld,
} from './pyramid.js';
import { createMatch } from './match.js';
import { COUNTRIES, LEAGUES, WORLD_CLUBS } from './world.js';
import {
  advanceCompetitions, createPlayoff, continentalQualifiers, getCompetitionFixtures, getCompetitionTeam, getNationalSelection,
  getNextCompetitionFixture, initCompetitions, registerCompetitionFixtures, settleCompetitionFixture,
} from './competitions.js';
import {
  buildContractTerms, closeNegotiation, ensureEconomy, financeWeek, hasActiveAgent, hydrateEconomy, negotiatedOffer,
  recoveryBonus, settleFinance, settleFinanceTo,
} from './economy.js';
import { initSocial, recordSocialEvent, recordSocialMatch } from './social.js';

const STORAGE_KEY = 'extra-time-career-v1';
const PLAYER_ID = 'career-player';
const LEGACY_LEAGUE_ID = 'northern';
const SAVE_VERSION = 3;
const FIRST_SEASON = 2026;
const DAY = 86400000;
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
const ROLE_SKILLS = {
  rw: ['pace', 'control'], st: ['shooting', 'control'], cm: ['passing', 'control'], cb: ['defense', 'passing'],
};
const INJURIES = {
  muscle: 'Мышечная травма',
  ligament: 'Повреждение связок',
};

export const TRAININGS = [
  { id: 'rest', name: 'Восстановление', description: 'Убирает 23 пункта усталости. Навыки растут за счёт игрового опыта.', fatigue: -23, skills: {} },
  { id: 'tech', name: 'Приём и передача', description: 'Приём до +0,9 и пас до +0,7. Усталость +9.', fatigue: 9, skills: { control: 0.9, passing: 0.7 } },
  { id: 'weakFoot', name: 'Слабая нога', description: 'Слабая нога до +1,5. Усталость +10.', fatigue: 10, skills: { weakFoot: 1.5 } },
  { id: 'fitness', name: 'Повторные рывки', description: 'Выносливость до +1,1 и скорость до +0,5. Усталость +14.', fatigue: 14, skills: { stamina: 1.1, pace: 0.5 } },
  { id: 'crosses', name: 'Подачи с фланга', description: 'Пас до +1,0 и слабая нога до +0,3. Усталость +8.', fatigue: 8, skills: { passing: 1, weakFoot: 0.3 } },
  { id: 'coach-talk', name: 'Обсудить роль', description: 'Узнай, чего ждёт тренер. Без физической нагрузки, но вместо тренировки или восстановления.', fatigue: 0, skills: {} },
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

// Append depth without renumbering any player carried over from the original 8v8 saves.
const northernReserves = {
  mayak:['Денис Климов','Ярослав Озеров','Альберт Белов','Олег Миронов'],
  sever:['Григорий Котов','Антон Луговой','Олег Самойлов','Дмитрий Носов'],
  bastion:['Роман Трунов','Давид Абрамов','Максим Власов','Павел Осин'],
  rubezh:['Михаил Логинов','Артём Серов','Данил Орлов','Никита Рощин'],
  temp:['Тимур Орехов','Сергей Бородин','Арсений Юдин','Ян Мартынов'],
  iskra:['Глеб Королев','Никита Евсеев','Дамир Носов','Дмитрий Титов'],
};
const legacyClubs = TEAMS.map((club) => ({
  ...club,
  leagueId: LEGACY_LEAGUE_ID,
  roster: [...club.roster,...northernReserves[club.id]].map((name, index) => ({
    id: `${club.id}-${index + 1}`,
    name,
    position: ROSTER_POSITIONS[index] ?? ['cb','cb','cm','st'][index-9],
    level: club.strength + (ROSTER_OFFSETS[index] ?? -10),
  })),
}));

export const CATALOG_COUNTRIES = COUNTRIES;
export const CATALOG_LEAGUES = LEAGUES.length ? LEAGUES : [LEGACY_LEAGUE];
export const CLUBS = [...legacyClubs, ...WORLD_CLUBS.map((club) => ({
  ...club,
  roster: (club.roster || []).slice().sort((a, b) => b.level - a.level),
}))];
export const CLUBS_BY_ID = Object.fromEntries(CLUBS.map((club) => [club.id, club]));

export function getCareerClub(id, career) {
  const base = CLUBS_BY_ID[id];
  return base ? careerTeam(base, career?.world) : getCompetitionTeam(id);
}

function fixtureTeam(id, career, fixture) {
  const club = getCareerClub(id, career);
  if (fixture?.kind !== 'youth') return club;
  // U21 is a simulated roster. No biographical claims about real academy players.
  const roster = club.roster.map((p, index) => ({
    id: 'youth-' + club.id + '-' + index, number: index + 1, position: p.position, generated: true,
    name: 'Юниор №' + (index + 1), level: Math.max(34, p.level - 16),
  }));
  return { ...club, strength: Math.max(34, club.strength - 16), roster };

}

export function getCountry(countryId) {
  return COUNTRIES.find(({ id }) => id === countryId) || null;
}

export function getLeague(careerOrLeagueId) {
  const leagueId = typeof careerOrLeagueId === 'string' ? careerOrLeagueId : careerOrLeagueId?.leagueId;
  return LEAGUES.find(({ id }) => id === leagueId) || LEGACY_LEAGUE;
}

export function getClubs(leagueId, career) {
  return CLUBS.filter(c => (career?.world?.teams[c.id]?.leagueId || c.leagueId) === leagueId)
    .map(c => careerTeam(c, career?.world));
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

export function getCompetitor(clubId, position, career) {
  return getCareerClub(clubId, career)?.roster.find((player) => player.position === position) || null;
}

function competitorLevel(clubId, position, career) {
  return getCompetitor(clubId, position, career)?.level ?? getCareerClub(clubId, career).strength;
}

export function getStartingRole(clubId, position = 'rw', draft = {}) {
  if ((draft.path || draft.origin) === 'academy') return 'Академия U21';
  if (CLUBS_BY_ID[clubId].leagueId !== LEGACY_LEAGUE_ID) {
    const level = competitorLevel(clubId, position);
    if (level <= 66) return 'Борьба за основу';
    if (level >= 81 && CLUBS_BY_ID[clubId].strength >= 78) return 'Молодёжный резерв';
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

function makeSchedule(season, leagueId, career) {
  const rotation = leagueId === LEGACY_LEAGUE_ID ? LEGACY_ROTATION.slice() : getClubs(leagueId, career).map(({ id }) => id);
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
    kind: 'league',
    competitionId: league.id,
    competitionName: league.name,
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

function contractFor(clubId, season, seasons, role, age = 18, status = 'new') {
  return buildContractTerms({ clubId, strength: CLUBS_BY_ID[clubId].strength, season, seasons, role, age, status });
}

function startingAge(draft) {
  if (!isDate(draft.birthDate)) return 18;
  return clamp(2026 - Number(draft.birthDate.slice(0,4)) - Number(draft.birthDate.slice(5) > '08-01'),16,30);
}

export function getInitialContract(clubId, position = 'rw', draft = {}) {
  const season = getLeague(CLUBS_BY_ID[clubId].leagueId).firstSeason ?? FIRST_SEASON;
  return contractFor(clubId, season, 2, getStartingRole(clubId, position, draft), startingAge(draft));
}

export function createCareer({ name, country, countryId, leagueId, position, foot, appearance, profile, clubId, ...editor }) {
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
    age: startingAge(editor),
    path: (editor.path || editor.origin) === 'academy' && startingAge(editor) <= 21 ? 'academy' : 'professional',
    height: clamp(Math.round(Number(editor.height) || 180),150,210),
    weight: clamp(Math.round(Number(editor.weight) || 75),50,112),
    hair: clamp(Math.round(Number(editor.hair) || 0),0,4),
    beard: clamp(Math.round(Number(editor.beard) || 0),0,2),
    build: ['slim','regular','strong'].includes(editor.build) ? editor.build : 'regular',
    accessory: ['gloves','tape','sleeve'].includes(editor.accessory) ? editor.accessory : 'none',
    secondPosition: Object.hasOwn(BASE_SKILLS,editor.secondPosition) && validPosition !== editor.secondPosition ? editor.secondPosition : null,
    birthDate: isDate(editor.birthDate) ? editor.birthDate : null,
  };
  player.origin = player.path;
  if (Number(editor.number)) player.number = clamp(Math.round(Number(editor.number)),1,99);
  for (const key of ['hairColor','skin','bootColor']) {
    if (/^#[0-9a-f]{6}$/i.test(editor[key])) player[key] = editor[key];
  }
  for (const key of ['secondCountry','gameName','birthplace','firstName','lastName']) {
    if (typeof editor[key] === 'string') player[key] = editor[key].trim().slice(0,80);
  }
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
    contract: getInitialContract(selectedClub.id, validPosition, player),
    loan: null,
    loanRequestedRound: null,
    lastMove: null,
    futureMove: null,
    form: 62,
    fatigue: 12,
    medical: { injury: null, history: [] },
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
  career.currentDate = player.path === 'academy' ? shiftDate(career.schedule[0][0].date,-14) : career.schedule[0][0].date;
  career.contract.signedDate = career.currentDate;
  ensureEconomy(career);
  initSocial(career);
  recordSocialEvent(career, { id: 'welcome', type: 'signing', date: career.currentDate, club: selectedClub });
  initCompetitions(career, getClubs(career.leagueId, career));
  prepareUpcomingCompetition(career);
  saveCareer(career);
  return career;
}

// Only seal completed seasons. They are immutable after the next schedule is
// generated. Keep the current match and team directly readable in every save.
// LZW over UTF-8 uses one safe, non-surrogate UTF-16 code unit per token.
// No synchronous re-compression of the full career on a ball touch.
const packedYears = new WeakMap();
const TOKENS = 0xd800 - 0x80;
function packYear(season, reports) {
  const cached = packedYears.get(season);
  if (cached) return cached;
  const bytes = new TextEncoder().encode(JSON.stringify([season, reports]));
  const dictionary = new Map(), output = [];
  let previous = bytes[0], free = 256;
  for (let i=1; i<bytes.length; i++) {
    const key = previous * 256 + bytes[i];
    const found = dictionary.get(key);
    if (found != null) previous = found;
    else {
      output.push(String.fromCharCode(previous + 128));
      if (free < TOKENS) dictionary.set(key, free++);
      previous = bytes[i];
    }
  }
  output.push(String.fromCharCode(previous + 128));
  const compressed = output.join('');
  packedYears.set(season, compressed);
  return compressed;
}

function unpackYear(text, budget) {
  requireSave(isText(text, 1_000_000) && text.charCodeAt(0) < 384);
  let length = 0;
  let bytes = new Uint8Array(64_000);
  const dic = Array.from({length:256}, (_,i) => String.fromCharCode(i));
  let prev = '';
  for (let i=0; i<text.length; i++) {
    const code = text.charCodeAt(i) - 128;
    requireSave(code >= 0 && code <= dic.length && code < TOKENS);
    const word = code === dic.length ? prev + prev[0] : dic[code];
    budget.left -= word.length;
    requireSave(budget.left >= 0 && length + word.length < 6_000_000);
    if (length + word.length > bytes.length) {
      const larger = new Uint8Array(bytes.length * 2);
      larger.set(bytes);
      bytes = larger;
    }
    for (let k=0; k<word.length; k++) bytes[length++] = word.charCodeAt(k);
    if (i && dic.length < TOKENS) dic.push(prev + word[0]);
    prev = word;
  }
  const [season, reports] = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
  requireSave(isRecord(season) && Array.isArray(reports) && reports.every(r => r?.season === season.season));
  packedYears.set(season, text);
  return {season, reports};
}

export function encodeCareer(career) {
  if (career.history.length < 2) return JSON.stringify(career);
  const history = career.history.map(year => packYear(year, career.reports.filter(r => r.season === year.season)));
  return JSON.stringify({...career, history, reports: career.reports.filter(r => r.season === career.season), archive:1});
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInteger = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const isNumber = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const isText = (value, max = 180, empty = false) => typeof value === 'string' && value.length <= max && (empty || value.length > 0);
const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));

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

function validateFixture(fixture, season, leagueId, registry, decided, members) {
  requireSave(isRecord(fixture) && fixture.season === season && isInteger(fixture.round, 0, 79)
    && members.has(fixture.homeId) && members.has(fixture.awayId)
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
  if (report.kind != null) requireSave(report.kind === (fixture.kind || 'league') && report.date === fixture.date);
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
      && isNumber(report.effects.wage, -10000000, 10000000));
  }
  delete report.goalsLedger;
  delete report.goalEvents;
}

function validateActiveMatch(match, fixture, career) {
  const sideId = fixture?.controlledId || career.clubId;
  requireSave(isRecord(match) && fixture && match.fixtureId === fixture.id && match.clubId === sideId
    && match.home?.id === fixture.homeId && match.away?.id === fixture.awayId && match.player?.id === PLAYER_ID
    && ['sim', 'live', 'halftime', 'fulltime'].includes(match.phase) && ['home', 'away'].includes(match.ownSide)
    && isNumber(match.minute, 0, 90) && isInteger(match.homeScore, 0, 90) && isInteger(match.awayScore, 0, 90)
    && isInteger(match.seed, 0, 4294967295) && [-1, 1].includes(match.attackDir)
    && Array.isArray(match.events) && Array.isArray(match.actions) && Array.isArray(match.goals)
    && isRecord(match.selection) && isRecord(match.stats) && isRecord(match.ball) && Array.isArray(match.players)
    && match.players.length > 0 && match.players.length <= 30
    && match.players.every((player) => isRecord(player) && isText(player.id) && isNumber(player.x, -6, 112) && isNumber(player.y, -6, 76))
    && (match.phase !== 'live' || isRecord(match.episode)));
  match.home = { ...fixtureTeam(fixture.homeId, career, fixture), strength: match.home.strength };
  match.away = { ...fixtureTeam(fixture.awayId, career, fixture), strength: match.away.strength };
  match.player = { ...career.player, fatigue: career.fatigue, form: career.form };
  requireSave(isNumber(match.home.strength, 0, 120) && isNumber(match.away.strength, 0, 120));
  match.competition = matchCompetition(career, fixture);
}

export function decodeCareer(text) {
  let career;
  try {
    career = JSON.parse(text);
  } catch {
    throw new Error('Не удалось прочитать JSON-файл карьеры.');
  }
  if (!isRecord(career) || ![1, 2, SAVE_VERSION].includes(career.version)) {
    throw new Error('Эта версия файла карьеры не поддерживается.');
  }
  if (career.archive === 1) {
    requireSave(Array.isArray(career.history) && career.history.length <= 160 && Array.isArray(career.reports));
    const budget = {left:80_000_000};
    const archive = career.history.map(row => unpackYear(row, budget));
    career.history = archive.map(row => row.season);
    career.reports = archive.flatMap(row => row.reports).concat(career.reports);
    delete career.archive;
  }
  const upgrading = career.version !== SAVE_VERSION;
  if (career.version === 1) migrateLegacy(career);
  const { player } = career;
  const league = getLeague(career);
  requireSave(validWorld(career.world, career.season, career.seed));
  requireSave(league.id === career.leagueId && hasClub(career.clubId) && getCareerClub(career.clubId, career).leagueId === league.id
    && isRecord(player) && player.id === PLAYER_ID && isText(player.name, 38)
    && isText(player.country, 80) && (player.countryId === null || Boolean(getCountry(player.countryId)))
    && (player.appearance == null || ['string', 'number'].includes(typeof player.appearance))
    && Object.hasOwn(BASE_SKILLS, player.position) && Object.hasOwn(PROFILE_BONUSES, player.profile)
    && ['left', 'right'].includes(player.foot) && isInteger(player.age, 16, 220)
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

  const leagueClubs = getClubs(career.leagueId, career);
  const schedule = makeSchedule(career.season, career.leagueId, career);
  const members = new Set(leagueClubs.map(c => c.id));
  requireSave(career.schedule.length === schedule.length);
  const fixtures = new Map();
  const pairings = new Set();
  for (const [round, group] of career.schedule.entries()) {
    requireSave(Array.isArray(group) && group.length === Math.floor(leagueClubs.length / 2));
    const paired = new Set();
    for (const fixture of group) {
      validateFixture(fixture, career.season, career.leagueId, fixtures, round < career.round, members);
      const pairing = `${fixture.homeId}/${fixture.awayId}`;
      requireSave(fixture.round === round && !paired.has(fixture.homeId) && !paired.has(fixture.awayId) && !pairings.has(pairing));
      pairings.add(pairing);
      paired.add(fixture.homeId);
      paired.add(fixture.awayId);
    }
  }
  for (const season of career.history) {
    requireSave(isRecord(season) && isInteger(season.season, 1900, career.season - 1)
      && getLeague(season.leagueId).id === season.leagueId && hasClub(season.winnerId)
      && Array.isArray(season.fixtures) && Array.isArray(season.table) && isRecord(season.stats));
    requireSave(['appearances', 'minutes', 'goals', 'assists'].every((key) => isInteger(season.stats[key], 0, 10000))
      && isNumber(season.stats.rating, 0, 10));
    const historicalIds = new Set(season.table.map(row => row?.clubId));
    requireSave(historicalIds.has(season.winnerId) && historicalIds.size === season.table.length);
    for (const fixture of season.fixtures) validateFixture(fixture, season.season, season.leagueId, fixtures, true, historicalIds);
    if (season.competitions) requireSave(season.competitions.season === season.season && registerCompetitionFixtures(season.competitions, fixtures, hasClub));
    for (const row of season.table) {
      requireSave(isRecord(row) && hasClub(row.clubId) && getLeague(CLUBS_BY_ID[row.clubId].leagueId).countryId === getLeague(season.leagueId).countryId
        && isInteger(row.played, 0, 80) && isInteger(row.points, 0, 240));
    }
  }
  if (!upgrading) requireSave(career.competitions?.season === career.season && registerCompetitionFixtures(career.competitions, fixtures, hasClub));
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
  if (career.activeMatch !== null) validateActiveMatch(career.activeMatch, fixtures.get(career.activeMatch?.fixtureId), career);
  if (career.futureMove !== null) {
    const move = career.futureMove;
    requireSave(isRecord(move) && hasClub(move.clubId) && getLeague(CLUBS_BY_ID[move.clubId].leagueId).countryId === getLeague(move.leagueId).countryId
      && move.season === career.season + 1 && isInteger(move.seasons, 1, 4) && isText(move.role));
  }
  if (career.loan !== null) {
    requireSave(isRecord(career.loan) && hasClub(career.loan.originalClubId) && career.loan.originalClubId === career.contract.clubId
      && isNumber(career.loan.wage, 0, 10000000));
  }
  if (upgrading) {
    career.version = SAVE_VERSION;
    for (const report of career.reports) {
      const fixture = fixtures.get(report.fixtureId);
      report.kind = 'league';
      report.date = fixture.date;
      report.competitionName = getLeague(report.leagueId || career.leagueId).name;
    }
    career.currentDate = career.activeMatch ? fixtures.get(career.activeMatch.fixtureId).date
      : career.reports.at(-1)?.date || career.schedule[0][0].date;
    if (career.currentDate < career.schedule[0][0].date) career.currentDate = career.schedule[0][0].date;
    const table = career.history.at(-1)?.table;
    const qualified = table ? continentalQualifiers(table, career.history.at(-1).leagueId, career.seed, career.season - 1) : [];
    initCompetitions(career, getClubs(career.leagueId, career), qualified);
    prepareUpcomingCompetition(career);
  }
  requireSave(isDate(career.currentDate));
  career.medical ??= { injury: null, history: [] };
  validateMedical(career.medical, career.currentDate);
  hydrateEconomy(career);
  initSocial(career);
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

function nextLeagueFixture(career) {
  return career.schedule[career.round]?.find(({ homeId, awayId }) => homeId === career.clubId || awayId === career.clubId) || null;
}

function additionalFixtures(career) {
  return career.competitions ? getCompetitionFixtures(career) : [];
}

export function getFixture(career, id) {
  if (!id) return null;
  const current = career.schedule.flat().find((fixture) => fixture.id === id)
    || additionalFixtures(career).find((fixture) => fixture.id === id);
  if (current) return current;
  for (const year of career.history) {
    const fixture = year.fixtures.find((fixture) => fixture.id === id)
      || additionalFixtures(year).find((fixture) => fixture.id === id);
    if (fixture) return fixture;
  }
  return null;
}

function prepareUpcomingCompetition(career) {
  if (career.activeMatch) return;
  advanceCompetitions(career, nextLeagueFixture(career)?.date ?? null,
    (fixture) => simulateFixture(fixture, career.seed, {}, career));
  const upcoming = getNextCompetitionFixture(career, nextLeagueFixture(career)?.date ?? null);
  if (upcoming?.kind === 'national') {
    const team = getCareerClub(upcoming.controlledId);
    const level = upcoming.level === 'u21' ? 'молодёжную' : 'основную';
    addMilestone(career, `national-${upcoming.level}`, 'Первый вызов в сборную', `Получен первый вызов в ${level} сборную «${career.player.country}».`);
    recordSocialEvent(career, { id: `callup-${upcoming.id}`, type: 'callup', date: career.currentDate, team, competition: upcoming.competitionName });
  }
}

export function getNextFixture(career) {
  if (career.activeMatch) return getFixture(career, career.activeMatch.fixtureId);
  const nextLeague = nextLeagueFixture(career);
  return (career.competitions && getNextCompetitionFixture(career, nextLeague?.date ?? null)) || nextLeague;
}

export function getLastFixture(career) {
  return getFixture(career, career.reports.at(-1)?.fixtureId);
}

export function getCareerCalendar(career) {
  const current = (fixture) => [fixture.homeId, fixture.awayId].includes(career.clubId);
  const reportIds = new Set(career.reports.filter(({ season }) => season === career.season).map(({ fixtureId }) => fixtureId));
  return [...career.schedule.flat(), ...additionalFixtures(career)].filter((fixture) =>
    current(fixture) || reportIds.has(fixture.id) || fixture.controlledId
  ).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

function fixtureKind(fixture) {
  return fixture?.kind || 'league';
}

function matchCompetition(career, fixture) {
  const league = getLeague(career);
  return {
    id: fixture.competitionId || league.id,
    name: fixture.competitionName || league.name,
    short: fixture.kind === 'league' || !fixture.kind ? league.short : fixture.competitionName,
    kind: fixtureKind(fixture),
    stage: fixture.stage || null,
    level: fixture.level || null,
  };
}

function daysBetween(first, second) {
  return first && second ? Math.max(0, Math.round((Date.parse(second) - Date.parse(first)) / DAY)) : 7;
}

function shiftDate(date, days) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

function validateMedical(medical, date) {
  const validInjury = (injury) => isRecord(injury) && isText(injury.id)
    && Object.hasOwn(INJURIES, injury.kind) && injury.name === INJURIES[injury.kind]
    && isText(injury.fixtureId) && getCareerClub(injury.clubId) && isDate(injury.started)
    && isDate(injury.returnDate) && isDate(injury.cautionUntil)
    && injury.started <= date && injury.started < injury.returnDate && injury.returnDate <= injury.cautionUntil
    && (injury.planWeek == null || isDate(injury.planWeek) && injury.planWeek <= date)
    && ['normal', 'careful', 'rush'].includes(injury.plan) && isInteger(injury.rushed, 0, 2)
    && typeof injury.relapse === 'boolean';
  requireSave(isRecord(medical) && Array.isArray(medical.history)
    && (medical.injury === null || validInjury(medical.injury))
    && medical.history.every((injury) => validInjury(injury) && isDate(injury.closed) && injury.closed <= date));
}

export function getMedicalStatus(career, date = career.currentDate) {
  const injury = career.medical?.injury ?? null;
  const phase = injury && date < injury.returnDate ? 'injured' : injury && date < injury.cautionUntil ? 'returning' : 'fit';
  const remainingDays = injury ? daysBetween(date, injury.returnDate) : 0;
  const canChoose = phase === 'injured' && !career.activeMatch && injury.planWeek !== financeWeek(date) && remainingDays > 3;
  const choices = [
    { id: 'careful', name: 'План физиотерапевта', description: 'Возвращение до 3 дней раньше. Первые матчи после допуска — с ограничением минут.', available: canChoose },
    { id: 'rush', name: 'Ускорить возвращение', description: 'Возвращение до 7 дней раньше. Ограничение минут короче, риск рецидива в ближайшие три недели выше.',
      available: canChoose && remainingDays > 8 && injury.rushed < 2 },
  ];
  return { injury, phase, remainingDays, choices, history: career.medical?.history || [] };
}

export function chooseRecovery(career, id) {
  const status = getMedicalStatus(career);
  if (!status.choices.some((choice) => choice.id === id && choice.available)) return false;
  const injury = status.injury;
  const rush = id === 'rush';
  injury.returnDate = shiftDate(injury.returnDate, -Math.min(status.remainingDays - 2, rush ? 7 : 3));
  injury.planWeek = financeWeek(career.currentDate);
  injury.plan = rush ? 'rush' : injury.rushed ? 'normal' : 'careful';
  if (rush) injury.rushed += 1;
  injury.cautionUntil = shiftDate(injury.returnDate, injury.rushed ? 21 : 8);
  prepareUpcomingCompetition(career);
  saveCareer(career);
  return true;
}

function updateMedicalAfterMatch(career, report, fixture, beforeFatigue) {
  const state = career.medical ??= { injury: null, history: [] };
  const previous = state.injury;
  const recovering = previous && fixture.date < previous.cautionUntil;
  const fit = previous && fixture.date >= previous.returnDate;
  if (previous && !recovering) {
    state.history.push({ ...previous, closed: fixture.date });
    state.injury = null;
  }
  if (fit && report.minutes) {
    addMilestone(career, 'comeback', 'Возвращение после травмы', `Первые ${report.minutes} мин. после восстановления. ${report.competitionName}, ${fixture.date}.`);
  }
  if (report.minutes < 12) {
    if (previous && !fit) {
      career.form = Math.max(32, career.form - 1);
      report.medical = { outcome: 'missed', name: previous.name, returnDate: previous.returnDate };
    }
    return;
  }
  const last = career.reports.at(-2);
  const crowded = last?.minutes + report.minutes >= 120 && daysBetween(last.date, fixture.date) <= 4;
  const contacts = Math.min(7, (report.stats.tackles || 0) + (report.stats.losses || 0));
  const relapseRisk = recovering && fit && previous.rushed ? .10 + (previous.plan === 'rush' ? .04 : 0) : 0;
  const risk = .003 + Math.max(0, beforeFatigue - 31) * .0014 + contacts * .0024 + (crowded ? .019 : 0) + relapseRisk;
  const random = randomFrom(stableSeed(`${career.seed}:${fixture.id}:medical`));
  if (random() >= risk) return;
  if (recovering) {
    state.history.push({ ...previous, closed: fixture.date });
  }
  const serious = random() < (relapseRisk ? .62 : .21 + beforeFatigue * .002);
  const kind = serious ? 'ligament' : 'muscle';
  const duration = serious ? 36 + Math.floor(random() * 22) : 9 + Math.floor(random() * 10);
  const returnDate = shiftDate(fixture.date, duration);
  const injury = {
    id: 'injury-' + fixture.id, fixtureId: fixture.id, clubId: report.clubId, kind, name: INJURIES[kind],
    started: fixture.date, returnDate, cautionUntil: shiftDate(returnDate, 8),
    plan: 'normal', planWeek: null, rushed: 0, relapse: Boolean(relapseRisk),
  };
  state.injury = injury;
  report.medical = { outcome: injury.relapse ? 'relapse' : 'injury', name: injury.name, returnDate };
  career.form = Math.max(32, career.form - (serious ? 6 : 3));
  addMilestone(career, 'injury', 'Первый вынужденный перерыв', `${injury.name} после матча от ${fixture.date}. ${duration} дн. до допуска по первому прогнозу.`);
}

export function getNextWeek(career) {
  const fixture = getNextFixture(career);
  const end = fixture ? new Date(Date.parse(fixture.date) + 7 * 86400000).toISOString().slice(0, 10) : null;
  const fixtures = fixture ? getCareerCalendar(career).filter((game) => !game.result && game.date >= fixture.date && game.date <= end) : [];
  const decision = fixture ? getDecision(career, fixture) : null;
  return {
    fixture, fixtures, decision, objective: getTacticalObjective(career, fixture),
    outlook: getFixtureOutlook(career, fixture),
    days: fixture ? daysBetween(career.currentDate, fixture.date) : 0,
    coachMessage: career.preparation?.coachMessage || '',
  };
}

export function getFixtureOutlook(career, fixture) {
  if (!fixture) return null;
  const ownId = fixture.controlledId || career.clubId;
  const opponentId = fixture.homeId === ownId ? fixture.awayId : fixture.homeId;
  const table = fixtureKind(fixture) === 'league' ? getTable(career) : [];
  const own = table.find(row => row.clubId === ownId);
  const opponent = table.find(row => row.clubId === opponentId);
  const final = /^(финал|final)$/i.test(fixture.stage || '');
  let meaning;
  switch (fixtureKind(fixture)) {
    case 'playoff':
      meaning = final ? 'Место в высшем дивизионе решится в этом матче.' : 'Победитель сыграет в финале за повышение.';
      break;
    case 'youth':
      meaning = 'Кубок академий U21. Задание тренера или оценка от 7,0 дадут дополнительные минуты во взрослом чемпионате.';
      break;
    case 'cup':
      meaning = final ? 'Финал. Победитель забирает кубок.' : 'Матч на вылет. Победа выводит в следующий раунд, поражение оставляет матчи чемпионата.';
      break;
    case 'continental':
      meaning = final ? 'Финал. Победитель забирает континентальный трофей.' : 'Континентальный матч на вылет. Победа выводит в следующий раунд.';
      break;
    case 'national':
      meaning = 'Матч за сборную. Минуты и результат пойдут в отдельную статистику.';
      break;
    default:
      if (own?.played > 0 && opponent?.played > 0) {
        const difference = own.points - opponent.points;
        const places = [table.indexOf(own) + 1, table.indexOf(opponent) + 1];
        const opponentName = getCareerClub(opponentId).name;
        meaning = difference >= -2 && difference < 0
          ? `Победа позволит обойти «${opponentName}» по очкам. Сейчас соперник на ${places[1]}-м месте.`
          : difference === 0 ? `У вас с «${opponentName}» поровну очков. Победа создаст отрыв.`
            : difference > 0 && difference < 3
              ? `«${opponentName}» отстаёт на ${difference} ${difference === 1 ? 'очко' : 'очка'}. Победа увеличит отрыв.`
              : `Вы на ${places[0]}-м месте, «${opponentName}» — на ${places[1]}-м.`;
      } else {
        meaning = 'Первые очки сезона. Удачный матч поможет закрепиться в составе.';
      }
  }
  return { meaning, opponentId, form: opponent?.form || [] };
}

function getRivalForm(career, club, competitor, fixture) {
  const recent = career.reports.filter(report => report.clubId === club.id
    && report.kind !== 'national' && (!fixture?.date || !report.date || report.date < fixture.date)).slice(-4);
  const appearances = recent.map(report => {
    const minutes = report.started ? 0 : 90 - clamp(report.minutes || 0, 0, 90);
    const result = getFixture(career, report.fixtureId)?.result;
    const ownHome = report.homeId === club.id;
    const difference = ownHome ? report.homeScore - report.awayScore : report.awayScore - report.homeScore;
    const contributions = competitor ? (result?.goals || []).reduce((total, goal) =>
      total + Number(goal.scorerId === competitor.id) + Number(goal.assistId === competitor.id), 0) : 0;
    return {
      date: report.date, minutes, contributions,
      signal: clamp(difference, -1, 1) * (minutes / 90) + contributions * 1.65,
    };
  });
  const weight = appearances.length * (appearances.length + 1) / 2;
  const form = weight ? clamp(appearances.reduce((sum, match, index) =>
    sum + match.signal * (index + 1), 0) / weight, -1.5, 3.5) : 0;
  const workload = appearances.reduce((sum, game) => {
    const days = daysBetween(game.date, fixture?.date);
    return days <= 4 ? sum + game.minutes * (days <= 3 ? 1 : .65) : sum;
  }, 0);
  return {
    form, workload,
    matches: appearances.length,
    minutes: appearances.reduce((sum, game) => sum + game.minutes, 0),
    contributions: appearances.reduce((sum, game) => sum + game.contributions, 0),
    lastMinutes: appearances.at(-1)?.minutes || 0,
  };
}

// Game rules: club competitions share a ban, academy and international matches
// have separate records. Only final reports advance the ban, never opening a menu.
function priorDiscipline(career,kind) {
  const scope=kind==='national' || kind==='youth' ? kind : 'club';
  return career.reports.findLast(r=>(r.scope || 'club')===scope)?.discipline;
}

function recordDiscipline(career,report,selection) {
  const previous=priorDiscipline(career,report.kind);
  const old=previous?.season===report.season ? Number(previous.bookings)||0 : 0;
  const red=report.stats.redCards>0;
  const bookings=old + (red ? 0 : (report.stats.yellowCards || 0));
  const cause=red ? report.stats.yellowCards>=2 ? 'Вторая жёлтая' : 'Красная карточка' :
    bookings>=4 ? 'Четвёртая жёлтая за сезон' : '';
  return {season:report.season,bookings:bookings%4,ban:Boolean(cause),cause,served:Boolean(selection?.suspended)};
}

export function getDecision(career, fixture = getNextFixture(career)) {
  if (career.activeMatch && career.activeMatch.fixtureId === fixture?.id) return career.activeMatch.selection;
  const kind = fixtureKind(fixture);
  const club = fixtureTeam(fixture?.controlledId || career.clubId, career, fixture);
  const medical = getMedicalStatus(career, fixture?.date);
  const national = kind === 'national' ? getNationalSelection(career, fixture) : null;
  const competitor = national?.competitor || club.roster.find(p => p.position === career.player.position);
  const ban=priorDiscipline(career,kind);
  if (ban?.ban) {
    return {role:'unavailable', suspended:true, entryMinute:91, competitor, formation:club.formation,
      reason:ban.cause+'. Этот матч ты пропускаешь из-за дисквалификации. После него снова сможешь выйти на поле при допуске врача.'};
  }
  if (medical.phase === 'injured') {
    return { role: 'unavailable', entryMinute: 91, competitor, formation: club.formation,
      reason: `${medical.injury.name}. Медштаб исключил тебя из заявки. Допуск со дня ${medical.injury.returnDate}.` };
  }
  const returning = medical.phase === 'returning';
  const limited = returning && !(medical.injury.plan === 'rush' && daysBetween(medical.injury.returnDate, fixture?.date) >= 3);
  if (limited) {
    return { role: 'bench', entryMinute: medical.injury.plan === 'rush' ? 70 : 77, competitor, formation: club.formation,
      reason: medical.injury.plan === 'rush'
        ? 'Допуск получен по ускоренному плану. Начнёшь в запасе, а врач просит избегать полной нагрузки.'
        : 'Возвращаешься после травмы. Планируем до 13 минут, чтобы проверить готовность.' };
  }
  if (national) return national;
  if (kind === 'youth') return {role:'starter', entryMinute:0, competitor, formation:club.formation,
    reason: 'Ты в основе академии U21. Выполни задание тренера или получи оценку от 7,0, чтобы заслужить больше минут во взрослой команде.'};
  const academy = career.reports.filter(r => r.kind === 'youth' && r.clubId === club.id);
  const audition = academy.some(r => r.objective?.completed || r.rating >= 7);
  const invited = audition && career.reports.filter(r => r.kind !== 'youth' && r.clubId === club.id).length < 3;
  const recent = career.reports.filter((report) => report.clubId === club.id && report.kind !== 'youth' && report.minutes > 0).slice(-3);
  const average = recent.length ? recent.reduce((sum, report) => sum + report.rating, 0) / recent.length : 6;
  const objectives = recent.filter((report) => report.objective?.completed).length;
  const { position, skills } = career.player;
  const [first, second] = ROLE_SKILLS[position];
  const roleScore = skills[first] * 0.55 + skills[second] * 0.45
    + (career.form - 62) * 0.32 + (average - 6) * 3.2
    + (career.coachTrust - 50) * 0.2 + objectives * 1.4 - Math.max(0, career.fatigue - 20) * 0.25;
  const fit = position === 'st' && club.formation === '4–4–2' ? 3 : 0;
  const guaranteedDebutSub = recent.length === 0 && club.id === 'mayak' && kind === 'league';
  const prior = career.reports.findLast((report) => report.clubId === club.id);
  const crowded = prior && daysBetween(prior.date, fixture?.date) < 5;
  const rival = getRivalForm(career, club, competitor, fixture);
  const opponentLoad = rival.workload;
  const rotation = kind === 'cup' ? 4 + opponentLoad * 0.065 : opponentLoad * 0.04;
  const congestion = getCareerCalendar(career).find(game => !game.result && game.id !== fixture?.id
    && game.date > fixture?.date && daysBetween(fixture?.date, game.date) <= 4);
  const shortTurnaround = congestion ? (career.fatigue > 35 ? -2.3 : opponentLoad >= 50 ? 1.2 : 0) : 0;
  const priorAssist = recent.at(-1)?.assists > 0 || recent.at(-1)?.goals > 0;
  const lastAppearance = recent.at(-1);
  const repeatedLosses = (lastAppearance?.stats?.losses || 0) >= 3;
  const effectiveCameo = lastAppearance && !lastAppearance.started && lastAppearance.minutes <= 27 &&
    (priorAssist || lastAppearance.rating >= 6.8 && lastAppearance.objective?.completed) && !repeatedLosses;
  const agreedRole = career.preparation?.id === 'coach-talk' && career.preparation.fixtureId === fixture?.id;
  const fresh = career.fatigue < 45;
  const unavailable = career.fatigue >= 78;
  const threshold = (competitor?.level ?? club.strength) - 1 + rival.form;
  const starter = fresh && !guaranteedDebutSub && (roleScore + fit + rotation + shortTurnaround + Number(agreedRole) + (invited ? 5 : 0) >= threshold || recent.length === 0 && club.id === 'temp');
  const youthReserve = !starter && fresh && career.player.age <= 21 && !career.loan
    && club.strength >= 78 && threshold - roleScore >= 6 && !effectiveCameo;
  let reason;
  if (unavailable) {
    reason = `Накопилась усталость (${Math.round(career.fatigue)}%). Проведёшь матч в запасе, чтобы восстановиться к следующему туру.`;
  } else if (!fresh) {
    reason = `После последних нагрузок усталость достигла ${Math.round(career.fatigue)}%. Начнёшь в запасе, чтобы провести концовку в высоком темпе.`;
  } else if (guaranteedDebutSub) {
    reason = `Со старта играет ${competitor.name}. В дебюте получишь около двадцати минут, когда у соперника появятся свободные зоны.`;
  } else if (starter && kind === 'cup' && crowded && opponentLoad >= 50) {
    reason = `${competitor?.name || 'Основной игрок'} набрал много минут в чемпионате. Ты свеж и выйдешь в старте кубкового матча.`;
  } else if (starter && effectiveCameo) {
    reason = `После удачного выхода на ${lastAppearance.minutes} мин. (оценка ${lastAppearance.rating.toFixed(1).replace('.', ',')}) выбираю тебя в старт. ${competitor?.name || 'Конкурент'} начнёт в запасе.`;
  } else if (repeatedLosses) {
    reason = `В прошлом матче ты ${lastAppearance.stats.losses} раза потерял мяч. Сейчас сыграй проще и ищи ближайшего партнёра. ${starter ? 'Ты в стартовом составе.' : 'В основе '+(competitor?.name || 'конкурент')+'.'}`;
  } else if (starter && recent.length && average >= 6.5) {
    reason = `В последних матчах за клуб твоя средняя оценка ${average.toFixed(1).replace('.', ',')}. Ты заслужил место в основе.`;
  } else if (starter && fit) {
    reason = 'Штаб ценит твои рывки в нападении. Выходи с первых минут и ищи передачу за спины защитникам.';
  } else if (starter && competitor) {
    reason = `Ты лучше готов к матчу и начнёшь в основе. ${competitor.name} будет ждать своего шанса.`;
  } else if (starter) {
    reason = 'Текущая форма позволяет выпустить тебя с первых минут.';
  } else if (kind === 'cup' && crowded && opponentLoad >= 50) {
    reason = `${competitor?.name || 'Основной игрок'} устал после чемпионата. Начнёт в основе, а тебя планирую выпустить раньше обычного.`;
  } else if (youthReserve) {
    reason = `Ты в молодёжном резерве первой команды. На твоей позиции начнёт ${competitor?.name || 'более опытный игрок'}. ${kind === 'cup'
      ? 'Кубок даст тебе больше времени, чтобы заслужить место в ротации.'
      : 'Сегодня планируем короткий выход. Через аренду можно набрать минуты быстрее.'}`;
  } else if (priorAssist) {
    reason = 'В прошлом матче ты повлиял на счёт. Пока начнёшь в запасе, но получишь больше времени раньше.';
  } else if (competitor && rival.form >= 1.1 && rival.contributions) {
    reason = `${competitor.name} участвует в голах команды и сохраняет место в старте. Твои минуты — шанс изменить выбор к следующему туру.`;
  } else if (!competitor) {
    reason = `Сегодня начнёшь в запасе. Для места в старте подними форму и заслужи доверие тренера.`;
  } else {
    reason = `На твоей позиции начнёт ${competitor.name}. Выход со скамейки даст шанс повлиять на концовку.`;
  }
  let entryMinute = career.form >= 68 ? 62 : 70;
  const extraMinutes = repeatedLosses ? -5 : effectiveCameo ? 10 : priorAssist ? 7 : 0;
  entryMinute -= extraMinutes;
  if (kind === 'cup') entryMinute -= crowded ? 8 : 4;
  if (youthReserve) entryMinute += kind === 'cup' ? 3 : 11;
  if (agreedRole && career.coachTrust >= 45) entryMinute -= 3;
  if (invited && fresh) {
    entryMinute -= 14;
    reason = 'Ты отличился в академии U21. ' + (starter ? 'Проверю тебя в стартовом составе первой команды.' : 'Выйдешь на 14 минут раньше обычного.');
  }
  if (guaranteedDebutSub) entryMinute = 68;
  if (career.fatigue >= 55) entryMinute = 78;
  if (unavailable) entryMinute = 90;
  if (starter) entryMinute = 0;
  return { role: starter ? 'starter' : 'bench', entryMinute, reason, competitor, rival,
    formation: club.formation, competitorMinutes: rival.lastMinutes,
    scheduleNote: congestion ? `Через ${daysBetween(fixture.date, congestion.date)} дн. — ${congestion.competitionName || getLeague(career).name}. Штаб учитывает, кто успеет восстановиться.` : '',
    minutesNote: !starter && fresh && extraMinutes > 0 && !guaranteedDebutSub
      ? `Ориентир — ${90-entryMinute} мин. Удачный прошлый матч добавил к плану ${extraMinutes} мин.` : '',
  };
}

export function getTacticalObjective(career, fixture = getNextFixture(career)) {
  if (!fixture || getMedicalStatus(career, fixture.date).phase === 'injured' || priorDiscipline(career,fixtureKind(fixture))?.ban) return null;
  const clubId = fixture.controlledId || career.clubId;
  const opponentId = fixture.homeId === clubId ? fixture.awayId : fixture.homeId;
  const opponent = fixtureTeam(opponentId, career, fixture);
  const role = career.player.position;
  const opponentPresses = /прессинг/i.test(opponent.style || '') || opponent.strength - fixtureTeam(clubId, career, fixture).strength > 8;
  const previous = career.reports.findLast(report=>report.clubId === clubId && report.minutes>0);
  if ((previous?.stats?.losses || 0) >= 3) {
    return {id:'secure',title:'Упростить первые передачи',
      description:'После потерь в предыдущей игре найди свободного партнёра рядом. Сделай две точные передачи.',metric:'passes',target:2};
  }
  if (role === 'rw') {
    return { id: 'flank', title: 'Дать атаке ширину', description: 'Откройся у линии и создай момент. Засчитывается голевая передача, созданный шанс или два открывания.', metric: 'flankPlay', target: 2 };
  }
  if (role === 'st') {
    return { id: 'finish', title: 'Завершить атаку', description: 'Найди пространство между защитниками и нанеси удар.', metric: 'shots', target: 1 };
  }
  if (role === 'cb') {
    return { id: 'protect', title: 'Закрыть путь к воротам', description: 'Перехвати передачу или отними мяч у соперника.', metric: 'defensiveActions', target: 1 };
  }
  return { id: 'control', title: 'Продвинуть мяч через центр', description: opponentPresses
    ? 'Выйди из-под прессинга двумя точными передачами или прерви атаку перехватом.'
    : 'Сделай две точные передачи через центр или перехвати мяч.', metric: 'midfieldPlay', target: 2 };
}

function buildMatch(career, fixture) {
  const table = getTable(career);
  const [home, away] = [fixture.homeId, fixture.awayId].map((clubId) => {
    const club = fixtureTeam(clubId, career, fixture);
    const row = table.find((entry) => entry.clubId === clubId);
    return { ...club, strength: club.strength + formValue(row) * 0.7 };
  });
  const match = createMatch({
    home,
    away,
    clubId: fixture.controlledId || career.clubId,
    player: { ...career.player, fatigue: career.fatigue, form: career.form },
    selection: getDecision(career, fixture),
    season: career.season,
    round: fixture.round,
    seed: stableSeed(`${career.seed}:${fixture.id}`),
    fixtureId: fixture.id, date: fixture.date,
  });
  match.competition = matchCompetition(career, fixture);
  match.objective = getTacticalObjective(career, fixture);
  return match;
}

export function getDressingLineup(career, fixture = getNextFixture(career)) {
  if (!fixture) return [];
  const active = career.activeMatch;
  const match = active?.fixtureId === fixture.id ? active : buildMatch(career, fixture);
  return match.players.filter(player => player.side === match.ownSide);
}

export function startMatch(career) {
  if (career.activeMatch) return career.activeMatch;
  const fixture = getNextFixture(career);
  if (!fixture || fixture.result) return null;
  const match = buildMatch(career, fixture);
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
  return row?.form?.reduce((sum, form) => sum + (form === 'W' ? 1 : form === 'L' ? -1 : 0), 0) || 0;
}

function simulateFixture(fixture, seed, standings, career) {
  const random = randomFrom(stableSeed(`${seed}:${fixture.id}:${fixtureKind(fixture)}`));
  const home = fixtureTeam(fixture.homeId, career, fixture);
  const away = fixtureTeam(fixture.awayId, career, fixture);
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

function goalsForMatch(fixture, match, homeScore, awayScore, seed, career) {
  const goals = [];
  const random = randomFrom(seed);
  for (const [clubId, score] of [[fixture.homeId, homeScore], [fixture.awayId, awayScore]]) {
    const club = fixtureTeam(clubId, career, fixture);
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
    : objective.metric === 'flankPlay' ? (stats.runs || 0) + 2 * ((stats.chances || 0) + (stats.assists || 0))
    : objective.metric === 'midfieldPlay' ? (stats.passes || 0) + 2 * (stats.interceptions || 0)
    : stats[objective.metric] || 0;
  return { ...objective, progress, completed: progress >= objective.target };
}

function actionWeight(action) {
  if (Number.isFinite(action.delta)) return action.delta;
  const text = action.text || '';
  if (action.type === 'loss' || /слишком рано|оставил сопернику|потерял/i.test(text)) return -.25;
  if (/голевой|завершил атаку/i.test(text)) return .7;
  if (action.type === 'recovery' || /перехват|отбор|накрыл/i.test(text)) return .35;
  if (/на удар|опасную зону/i.test(text)) return .2;
  return action.type === 'action' ? .1 : 0;
}

export function getReportMoments(report) {
  const actions = (report?.actions || []).filter(action => Number.isFinite(action.minute) && action.text);
  return {
    positive: actions.filter(action => actionWeight(action) > 0).sort((a, b) => actionWeight(b) - actionWeight(a))[0],
    improve: actions.filter(action => actionWeight(action) < 0).sort((a, b) => actionWeight(a) - actionWeight(b))[0],
  };
}

function coachFeedback(report, goals, discussed) {
  const staff = report.kind === 'national' ? 'Штаб сборной' : 'Тренер';
  if (report.discipline?.served) return `${staff} · Дисквалификация отбыта. На следующую игру снова рассматриваем тебя в составе.`;
  if (!report.minutes) return `${staff}: «В этот раз ты не вышел. На решение повлияли состав и готовность к матчу».`;
  const decisivePass = goals.find(({ assistId }) => assistId === PLAYER_ID);
  const ownGoal = goals.find(({ scorerId }) => scorerId === PLAYER_ID);
  const { positive, improve } = getReportMoments(report);
  const opening = decisivePass
    ? `На ${decisivePass.minute}-й минуте ${decisivePass.scorerName} забил с твоей передачи.`
    : ownGoal ? `Ты забил на ${ownGoal.minute}-й минуте.`
    : positive ? `Разберём удачное действие на ${positive.minute}-й минуте. ${positive.text}`
    : report.objective?.completed ? 'Задание выполнено.'
    : 'В этот раз задачу выполнить не удалось.';
  const next = improve
    ? `Отдельно вернёмся к ${improve.minute}-й минуте. ${improve.text} ${improve.type === 'loss'
      ? 'Проверь, кто страхует передачу до следующего касания.'
      : /слишком рано|офсайд/i.test(improve.text)
        ? 'Сверься с линией защитников перед рывком.'
        : 'При потере партнёра первым делом закрой игрока перед штрафной.'}`
    : report.objective?.completed
      ? discussed ? 'Продолжай работать над тем, что обсудили перед матчем.' : 'Это выступление учту при выборе состава.'
      : positive ? 'На следующей игре свяжи это с заданием на матч.' : 'Перед следующим матчем разберём, где можно было открыться раньше.';
  return `${staff}: «${opening} ${next}»`;
}

const roundCoord = n => Math.round(n * 10) / 10;

export function finishMatch(career, match = career.activeMatch) {
  if (!match) return null;
  const existing = career.reports.find((report) => report.fixtureId === match.fixtureId);
  if (existing) return existing;
  const fixture = getNextFixture(career);
  if (!fixture || fixture.result || match.fixtureId !== fixture.id || match.phase !== 'fulltime') return null;

  const homeScore = match.homeScore;
  const awayScore = match.awayScore;
  const goals = goalsForMatch(fixture, match, homeScore, awayScore, career.seed, career);
  const before = { form: career.form, fatigue: career.fatigue, coachTrust: career.coachTrust };
  const kind = fixtureKind(fixture);
  const club = fixtureTeam(match.clubId, career, fixture);
  const firstAppearance = !career.reports.some((report) => report.minutes > 0 && report.clubId === club.id && report.kind !== 'youth');
  const result = { homeScore, awayScore, goals };
  if (kind === 'league') {
    const previousTable = Object.fromEntries(getTable(career).map((row) => [row.clubId, row]));
    fixture.result = result;
    for (const other of career.schedule[career.round]) {
      if (other !== fixture) other.result = simulateFixture(other, career.seed, previousTable, career);
    }
  } else {
    settleCompetitionFixture(career, fixture, result);
  }

  const minutes = Math.round(clamp(match.minutesPlayed || 0, 0, 90));
  const report = {
    fixtureId: fixture.id,
    clubId: club.id,
    leagueId: career.leagueId,
    season: career.season,
    round: fixture.round,
    homeId: fixture.homeId,
    awayId: fixture.awayId,
    homeScore,
    awayScore,
    kind,
    date: fixture.date,
    competitionId: fixture.competitionId || career.leagueId,
    competitionName: fixture.competitionName || getLeague(career).name,
    stage: fixture.stage || null,
    level: fixture.level || null,
    scope: kind === 'national' ? 'national' : kind === 'youth' ? 'youth' : 'club',
    shootout: fixture.result.shootout || null,
    winnerId: fixture.result.winnerId || null,
    minutes,
    rating: minutes ? Math.round(clamp(match.rating || 6.0, 1, 10) * 10) / 10 : 0,
    goals: goals.filter(({ scorerId }) => scorerId === PLAYER_ID).length,
    assists: goals.filter(({ assistId }) => assistId === PLAYER_ID).length,
    events: Array.isArray(match.events) ? match.events.slice() : [],
    actions: Array.isArray(match.actions) ? match.actions.slice() : [],
    stats: { ...match.stats },
    teamStats: match.teamStats ? JSON.parse(JSON.stringify(match.teamStats)) : null,
    heat: match.heat?.map(n => Math.round(n * 10) / 10),
    kickLedger: match.kickLedger?.map(({x,y,tx,ty,kind,minute}) =>
      ({x:roundCoord(x),y:roundCoord(y),tx:roundCoord(tx),ty:roundCoord(ty),kind,minute})),
    mode: match.mode || 'highlights', weather: match.weather,
    objective: objectiveOutcome(match.objective || getTacticalObjective(career, fixture), match.stats || {}),
    started: match.selection?.role === 'starter' || minutes >= 86,
  };
  report.discipline=recordDiscipline(career,report,match.selection);
  const previousBest = getCareerStats(career).bestRating;
  career.reports.push(report);

  const additionalMinutes = Math.round(minutes * (0.25 - career.player.skills.stamina / 1000));
  const recovery = Math.min(20, daysBetween(career.currentDate, fixture.date) * 1.8 + recoveryBonus(career, getCareerClub(career.clubId, career))) + (minutes ? 3 : 8);
  career.fatigue = clamp(career.fatigue + additionalMinutes - recovery, 0, 88);
  const discussed = career.preparation?.id === 'coach-talk';
  if (minutes > 0) {
    career.form = clamp(career.form + (report.rating - 6.05) * 4.2 + report.goals * 0.8 + report.assists * 0.6, 32, 93);
    if (kind !== 'national') {
      const trust = (report.rating - 6.15) * 1.4 + (report.objective?.completed ? 3 + Number(discussed) : minutes >= 45 ? -1 : 0)
        + report.goals * 1.5 + report.assists * 2 - Math.max(0, (report.stats.losses || 0) - 2) * 0.6;
      career.coachTrust = clamp(career.coachTrust + Math.round(trust), 0, 100);
    }
    const growth = (minutes / 90) * clamp(report.rating - 3.5, 0, 6.5) * 0.08;
    const [main, secondary] = ROLE_SKILLS[career.player.position];
    growSkills(career, { [main]: growth, [secondary]: growth * 0.65, stamina: growth * 0.5 });
    if (kind === 'national') addMilestone(career, `debut-${report.level}`, 'Дебют за сборную', `Первые минуты за «${club.name}» в матче против «${getCareerClub(fixture.homeId === club.id ? fixture.awayId : fixture.homeId).name}».`);
    else if (kind === 'youth') addMilestone(career, 'academy', 'Первый матч U21', 'Кубок академий, «' + club.name + '».');
    else addMilestone(career, 'debut', 'Профессиональный дебют', `Первые минуты за «${club.name}». ${report.competitionName}.`);
    if (report.started && !['national','youth'].includes(kind)) addMilestone(career, 'start', 'Первый матч в основе', `Первый старт за «${club.name}» в матче от ${fixture.date}.`);
    if (report.goals) addMilestone(career, 'goal', 'Первый гол', `Первый мяч за «${club.name}». ${report.competitionName}.`);
    if (report.assists) addMilestone(career, 'assist', 'Первая голевая передача', `Партнёр завершил созданный тобой момент за «${club.name}». ${report.competitionName}.`);
    if (report.rating >= 8.5 && report.rating > previousBest) {
      addMilestone(career, 'excellent', 'Первый большой матч', `Оценка ${report.rating.toFixed(1).replace('.', ',')} за выступление.`);
    }
  }

  const employed = getCareerClub(career.clubId, career);
  updateMedicalAfterMatch(career, report, fixture, before.fatigue);
  report.coachMessage = coachFeedback(report, goals, discussed);
  if (kind === 'youth') {
    report.coachMessage += report.objective?.completed || report.rating >= 7
      ? ' Штаб первой команды приглашает тебя на сборы. В первых трёх матчах будет шанс получить больше минут.'
      : ' Взрослый состав пока не гарантирован. Новые шансы дадут тренировки и кубковые матчи.';
  }
  if (report.medical) {
    const { name, outcome, returnDate } = report.medical;
    const note = outcome === 'missed' ? 'Матч пропущен по медицинским показаниям' :
      outcome === 'relapse' ? 'Повторное повреждение во время возвращения' : 'После матча нужна реабилитация';
    report.coachMessage += ` ${note}. ${name}. План допуска — ${returnDate}.`;
  }
  const finance = settleFinance(career, report, fixture, { club: employed, competition: kind });
  report.effects = {
    form: Math.round((career.form - before.form) * 10) / 10,
    fatigue: Math.round((career.fatigue - before.fatigue) * 10) / 10,
    coachTrust: career.coachTrust - before.coachTrust,
    wage: finance.total,
    bonus: finance.bonus,
  };
  report.finance = finance.operations;
  career.currentDate = fixture.date;
  const opponent = getCareerClub(fixture.homeId === club.id ? fixture.awayId : fixture.homeId);
  recordSocialMatch(career, report, { fixture, home: getCareerClub(fixture.homeId), away: getCareerClub(fixture.awayId), goals,
    ownClub: club, opponent, competition: report.competitionName, firstAppearance, derby: kind !== 'national' && Boolean(club.city && club.city === opponent.city) });
  if (kind === 'league') career.round += 1;
  career.preparation = null;
  career.activeMatch = null;
  career.pendingReportId = report.fixtureId;
  if (kind === 'league' && career.round === career.schedule.length) {
    const finalTable = getTable(career);
    if (isLower(career.leagueId)) createPlayoff(career, finalTable.filter(row => eligibleForPromotion(row.clubId)).slice(2,6).map(row => row.clubId));
    const champion = finalTable[0].clubId;
    if (champion === career.clubId) {
      addMilestone(career, `title-${career.season}`, 'Чемпион лиги', `«${club.name}» занял первое место. ${getLeague(career).name}, ${getSeasonLabel(career)}.`);
      recordSocialEvent(career, { id: `trophy-${career.season}-${career.leagueId}`, type: 'trophy', date: career.currentDate, club, competition: getLeague(career).name });
    }
  }
  if ((kind === 'cup' || kind === 'continental') && /^(финал|final)$/i.test(fixture.stage) && fixture.result.winnerId === club.id) {
    addMilestone(career, `trophy-${fixture.competitionId}-${career.season}`, report.competitionName, `Первое место с «${club.name}» в сезоне ${getSeasonLabel(career)}.`);
    recordSocialEvent(career, { id: `trophy-${fixture.id}`, type: 'trophy', date: career.currentDate, club, competition: report.competitionName });
  }
  prepareUpcomingCompetition(career);
  saveCareer(career);
  return report;
}

export function train(career, id) {
  const training = TRAININGS.find((entry) => entry.id === id);
  const fixture = getNextFixture(career);
  if (!training || career.preparation || career.activeMatch || !fixture || getMedicalStatus(career).phase === 'injured') return false;
  const effort = Object.fromEntries(Object.entries(training.skills).map(([skill, maximum]) => {
    const expertise = Math.max(0, career.player.skills[skill] - 68);
    return [skill, maximum * Math.max(.25, 1 - expertise / 34)];
  }));
  growSkills(career, effort);
  career.fatigue = clamp(career.fatigue + training.fatigue, 0, 88);
  career.preparation = { id, round: career.round, season: career.season, fixtureId: fixture.id };
  if (id === 'coach-talk') {
    const objective = getTacticalObjective(career, fixture);
    const decision = getDecision(career, fixture);
    career.preparation.coachMessage = !objective ? decision.reason : `«${decision.reason} ${objective.description} Выполни задачу, и я учту наш разговор после матча».`;
  }
  recordSocialEvent(career, { id: `preparation-${fixture.id}`, type: 'training', date: career.currentDate, trainingId: id, text: training.name });
  saveCareer(career);
  return true;
}

export function getTable(career) {
  const rows = Object.fromEntries(getClubs(career.leagueId, career).map((club) => [club.id, {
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
  return summarize(career.reports.filter(({ season, kind }) => season === career.season && !['national','youth'].includes(kind)));
}

export function getCareerStats(career) {
  return summarize(career.reports.filter(({ kind }) => !['national','youth'].includes(kind)));
}

export function getNationalStats(career) {
  const national = career.reports.filter(({ kind }) => kind === 'national');
  return {
    u21: summarize(national.filter(({ level }) => level === 'u21')),
    senior: summarize(national.filter(({ level }) => level === 'senior')),
    total: summarize(national),
  };
}

export function getClubStats(career) {
  return CLUBS.flatMap((club) => {
    const reports = career.reports.filter(({ clubId,kind }) => clubId === club.id && kind !== 'youth');
    return reports.length ? [{ clubId: club.id, ...summarize(reports) }] : [];
  });
}

export function getCareerProspects(career) {
  const recent = career.reports.filter((report) => !['national','youth'].includes(report.kind)).slice(-12).filter((report) => report.minutes > 0);
  const minutes = recent.reduce((sum, report) => sum + report.minutes, 0);
  const rating = minutes ? recent.reduce((sum, report) => sum + report.rating * report.minutes, 0) / minutes : 6;
  const [main, secondary] = ROLE_SKILLS[career.player.position];
  const ability = .55 * career.player.skills[main] + .45 * career.player.skills[secondary];
  const marketLevel = Math.round(clamp(ability * .76 + career.form * .24 + (rating - 6) * 4.5
    + clamp((career.coachTrust - 50) * .056, -2.5, 2.8) + Math.min(minutes / 150, 6), 30, 99));
  const tier = getLeague(career).level || 1;
  const medical = getMedicalStatus(career);
  const firstTeam = recent.filter((report) => report.started).length;
  const requiredRating = hasActiveAgent(career) ? 6.65 : 6.85;
  const readyForStep = medical.phase !== 'injured' && minutes >= 450 && rating >= requiredRating;
  const established = medical.phase === 'fit' && minutes >= 690 && rating >= 7.15 && firstTeam >= 6;
  return { minutes, rating, marketLevel, firstTeam, tier, readyForStep, established,
    summary: medical.phase === 'injured' ? 'Переходы отложены до допуска к матчам.'
      : established ? 'Скауты оценивают тебя для перехода в более сильный чемпионат.'
      : readyForStep ? 'Регулярные минуты и оценки открывают переговоры с более сильными клубами.'
      : `Для шага вверх скауты ждут 450 минут и среднюю оценку от ${requiredRating.toFixed(2).replace('.', ',')} за последние 12 клубных матчей.`,
  };
}

function makeOffer(career, club, type, reason, marketLevel = getCareerProspects(career).marketLevel) {
  const competitor = getCompetitor(club.id, career.player.position, career);
  const depth = (competitor?.level ?? club.strength) - marketLevel;
  const role = type === 'renewal' ? career.contract.role
    : depth >= 9 ? 'Резерв' : depth >= 3 ? 'Игрок ротации' : 'Борьба за основу';
  const joinsSeason = type !== 'renewal' && (club.leagueId !== career.leagueId || !getNextFixture(career))
    ? career.season + 1 : career.season;
  const seasons = type === 'loan' || type === 'renewal' && career.contract.endSeason <= career.season && career.coachTrust < 48 ? 1 : 2;
  const signedSeason = type === 'renewal' ? Math.max(career.season, career.contract.endSeason + 1) : joinsSeason;
  const wage = type === 'renewal' ? Math.round(career.contract.wage * (career.coachTrust >= 55 ? 1.1 : 0.96)) : undefined;
  const terms = buildContractTerms({ clubId: club.id, strength: club.strength, season: signedSeason, seasons, role,
    age: career.player.age, status: Math.round((career.form + career.coachTrust) / 2), wage });
  return { ...terms, id: `${type}-${club.id}`, type, leagueId: club.leagueId, competitor, reason, joinsSeason,
    selectionGap: Math.round(depth) };
}

export function getTransferWindow(career) {
  const date = career.currentDate || career.schedule[0][0].date;
  const next = getNextFixture(career);
  if (!next) return { open: true, label: 'Межсезонье', reason: 'Можно подписать договор на следующий сезон.', date };
  const [, month, day] = date.split('-').map(Number);
  if (month >= 7 && (month <= 8 || month === 9 && day <= 2)) {
    return { open: true, label: 'Летнее окно', reason: 'Регистрация переходов до 2 сентября.', date };
  }
  if (month === 1 || month === 2 && day <= 2) {
    return { open: true, label: 'Зимнее окно', reason: 'Регистрация переходов до 2 февраля.', date };
  }
  const winterOpen = `${career.season + 1}-01-01`;
  if (date < winterOpen && next.date > winterOpen && daysBetween(date, next.date) > 24) {
    return { open: true, label: 'Зимнее окно', reason: 'Открывается во время паузы календаря.', date: winterOpen };
  }
  return { open: false, label: 'Окно закрыто', reason: 'Переходы и аренды доступны летом и зимой. С клубом можно обсуждать продление договора.', date };
}

export function needsNewContract(career) {
  return !getNextFixture(career) && !career.futureMove && career.contract.endSeason <= career.season;
}

export function getOffers(career) {
  if (career.activeMatch) return [];
  const currentClub = getCareerClub(career.clubId, career);
  const last = career.reports.at(-1);
  const window = getTransferWindow(career);
  const offseason = !getNextFixture(career);
  const movable = career.round >= 1 && last && (career.lastMove === null || career.lastMove.season !== career.season || career.round - career.lastMove.round >= 3);
  const offers = [];
  const outlook = getCareerProspects(career);
  const marketLevel = outlook.marketLevel;

  if (movable && window.open && !career.loan && !career.futureMove && getMedicalStatus(career, window.date).phase !== 'injured') {
    const position = career.player.position;
    const alternatives = getClubs(career.leagueId, career).filter(({ id }) => id !== currentClub.id);
    alternatives.sort((a, b) => competitorLevel(a.id, position, career) - competitorLevel(b.id, position, career));
    const opening = career.leagueId === LEGACY_LEAGUE_ID
      ? CLUBS_BY_ID[currentClub.id === 'temp' ? 'iskra' : 'temp'] : alternatives.find((candidate) =>
        outlook.minutes > 0 && competitorLevel(candidate.id, position, career) <= marketLevel + (outlook.rating < 6 ? -2 : 3)
        && (outlook.rating >= 6 || candidate.strength <= currentClub.strength));
    const positionName = POSITIONS.find(({ id }) => id === career.player.position).name.toLowerCase();
    if (opening) offers.push(makeOffer(career, opening, 'transfer',
      `Клубу «${opening.name}» нужен ${positionName}. Скаут посмотрел ${outlook.minutes} мин. твоей недавней игры.`, marketLevel));
    if (outlook.readyForStep) {
      const step = alternatives.filter(({ strength, id }) => strength > currentClub.strength
        && strength - currentClub.strength <= (outlook.established ? 14 : 9) && id !== opening?.id
        && competitorLevel(id, position, career) <= marketLevel + (outlook.established ? 10 : 6));
      const ambitious = career.leagueId === LEGACY_LEAGUE_ID && currentClub.id !== 'rubezh' ? CLUBS_BY_ID.rubezh
        : step.sort((a, b) => b.strength - a.strength)[0];
      if (ambitious) offers.push(makeOffer(career, ambitious, 'transfer',
        `«${ambitious.name}» предлагает шаг вверх после ${outlook.minutes} мин. со средней оценкой ${outlook.rating.toFixed(2).replace('.', ',')}.`, marketLevel));
    }
    if (career.loanRequestedRound && (!offseason || career.contract.endSeason > career.season)) {
      const parentLeague = getLeague(career);
      const lower = offseason && LEAGUES.find(league => league.countryId === parentLeague.countryId && league.level > parentLeague.level);
      const loanOptions = [...(lower ? getClubs(lower.id, career) : []), ...alternatives].filter(candidate =>
        competitorLevel(candidate.id, position, career) <= marketLevel + 4);
      loanOptions.sort((a, b) => competitorLevel(a.id, position, career) - competitorLevel(b.id, position, career));
      const loanClub = career.leagueId === LEGACY_LEAGUE_ID ? CLUBS_BY_ID[currentClub.id === 'bastion' ? 'iskra' : 'bastion'] : loanOptions[0];
      if (loanClub) offers.push(makeOffer(career, loanClub, 'loan', `«${loanClub.name}» хочет закрыть твою позицию ${offseason ? 'на весь следующий сезон' : 'до конца сезона'}. После аренды действует основной контракт.`, marketLevel));
    }
    if (offseason && outlook.readyForStep && career.leagueId !== LEGACY_LEAGUE_ID) {
      const strengthLimit = currentClub.strength + (outlook.established ? 12 : 6);
      const foreign = WORLD_CLUBS.map(c => careerTeam(c, career.world)).filter((club) => club.leagueId !== career.leagueId && getLeague(club.leagueId).level === 1
        && club.strength >= currentClub.strength - 2 && club.strength <= strengthLimit
        && competitorLevel(club.id, position, career) <= marketLevel + (outlook.established ? 10 : 5));
      foreign.sort((a, b) => b.strength - a.strength || competitorLevel(a.id, position, career) - competitorLevel(b.id, position, career));
      const domesticStep = outlook.tier > 1 && foreign.find(candidate => getLeague(candidate.leagueId).countryId === getLeague(career).countryId);
      const step = [domesticStep, ...foreign].filter(Boolean).filter((club, index, list) => list.indexOf(club) === index)
        .slice(0, outlook.established ? 2 : 1);
      for (const candidate of step) offers.push(makeOffer(career, candidate, 'transfer',
        `Скауты «${candidate.name}» изучили ${outlook.minutes} мин. и ${outlook.firstTeam} стартов. Перейдёшь в клуб чемпионата «${getLeague(candidate.leagueId).name}» к следующему сезону.`, marketLevel));
    }
  }
  const employer = getCareerClub(career.contract.clubId, career);
  if (!career.futureMove && (!career.loan || offseason) && career.contract.endSeason <= career.season + 1 && career.round >= Math.floor(career.schedule.length / 2)) {
    offers.push(makeOffer(career, employer, 'renewal', career.contract.endSeason <= career.season
      ? 'Действующий договор заканчивается этим летом. Клуб предлагает новый срок, чтобы сохранить место в составе.'
      : 'Тренер рассчитывает на тебя и готов сохранить место в команде на следующий сезон.'));
  }
  const available = offers.map((offer) => negotiatedOffer(career, offer)).filter(Boolean);
  if (needsNewContract(career) && !available.length) {
    const renewal = makeOffer(career, employer, 'renewal', 'После завершения переговоров клуб оставил фиксированный договор на один сезон с прежним окладом.');
    available.push({ ...renewal, id: renewal.id + '-bridge', fixed: true, seasons: 1, endSeason: career.season + 1, wage: career.contract.wage });
  }
  return available;
}

export function canRequestLoan(career) {
  if (career.round < 1 || career.activeMatch || career.loan || career.loanRequestedRound || career.futureMove || needsNewContract(career)
    || getMedicalStatus(career).phase === 'injured') return false;
  return career.lastMove?.season !== career.season || career.round - career.lastMove.round >= 3;
}

export function requestLoan(career) {
  if (!canRequestLoan(career)) return false;
  career.loanRequestedRound = { season: career.season, round: career.round };
  recordSocialEvent(career,{id:`request-loan-${career.season}-${career.round}`,
    type:'loan-request',date:career.currentDate,club:getCareerClub(career.clubId, career)});
  saveCareer(career);
  return true;
}

function applyClubMove(career, offer, date, previousClub) {
  const terms = { wage: offer.wage, bonuses: offer.bonuses, seasons: offer.seasons, signedDate: date };
  if (offer.type === 'loan') {
    career.loan = { ...terms, originalClubId: career.clubId, endSeason: career.season, role: offer.role };
  } else {
    career.contract = offer.wage == null
      ? contractFor(offer.clubId, career.season, offer.seasons, offer.role, career.player.age, career.coachTrust)
      : { ...terms, clubId: offer.clubId, signedSeason: career.season, endSeason: offer.endSeason, role: offer.role };
  }
  career.clubId = offer.clubId;
  career.coachTrust = 50;
  career.preparation = null;
  career.clubHistory.push({ clubId: offer.clubId, season: career.season, round: career.round, type: offer.type, date });
  career.lastMove = { season: career.season, round: career.round };
  career.loanRequestedRound = null;
  addMilestone(career, offer.type, offer.type === 'loan' ? 'Первая аренда' : 'Первый трансфер', `Начинаешь новый этап в клубе «${getCareerClub(offer.clubId, career).name}».`);
  recordSocialEvent(career, { id: `${offer.id || offer.type+'-'+offer.clubId}-${career.season}-${career.round}`,
    type: offer.type, date, club: getCareerClub(offer.clubId, career), previousClub, text: offer.reason });
}

export function acceptOffer(career, id) {
  const offer = getOffers(career).find((candidate) => candidate.id === id);
  if (!offer) return false;
  const previousClub = getCareerClub(career.clubId, career);
  const signedDate = getTransferWindow(career).date;
  const contract = { wage: offer.wage, bonuses: offer.bonuses, seasons: offer.seasons, signedDate };
  settleFinanceTo(career, signedDate, { club: previousClub });
  if (offer.type === 'renewal') {
    career.contract = { ...career.contract, ...contract, endSeason: offer.endSeason };
  } else if (offer.joinsSeason > career.season) {
    career.futureMove = { ...contract, clubId: offer.clubId, leagueId: offer.leagueId, season: offer.joinsSeason, role: offer.role, type: offer.type };
  } else {
    career.currentDate = signedDate;
    applyClubMove(career, offer, signedDate, previousClub);
    prepareUpcomingCompetition(career);
  }
  closeNegotiation(career, offer.id);
  saveCareer(career);
  return true;
}

export function startNextSeason(career) {
  if (career.activeMatch || getNextFixture(career) || career.round !== career.schedule.length || needsNewContract(career)) return false;
  const table = getTable(career);
  const outcomes = career.leagueId === LEGACY_LEAGUE_ID ? null : seasonOutcomes(career, table);
  const qualified = outcomes?.qualified || continentalQualifiers(table, career.leagueId, career.seed, career.season);
  const nextWorld = outcomes ? advanceWorld(career, outcomes) : null;
  const nextClub = career.futureMove?.clubId || career.loan?.originalClubId || career.clubId;
  const nextLeagueId = nextWorld?.teams[nextClub]?.leagueId || CLUBS_BY_ID[nextClub].leagueId;
  const nextSchedule = makeSchedule(career.season + 1, nextLeagueId, {world:nextWorld});
  const nextDate = nextSchedule[0][0].date;
  const previousClub = getCareerClub(career.clubId, career);
  const beforeNext = new Date(Date.parse(financeWeek(nextDate)) - 86400000).toISOString().slice(0, 10);
  settleFinanceTo(career, beforeNext, { club: previousClub });
  career.history.push({
    season: career.season,
    leagueId: career.leagueId,
    winnerId: table[0].clubId,
    table,
    stats: getSeasonStats(career),
    leaders: getLeaders(career),
    fixtures: career.schedule.flat(),
    competitions: career.competitions,
    outlook: getLeagueOutlook(career), moves: outcomes?.moves, champions: outcomes?.champions,
  });
  const changed = nextWorld?.teams[career.clubId]?.leagueId;
  if (changed && changed !== career.leagueId) addMilestone(career, 'rank-' + career.season,
    isLower(changed) ? 'Вылет' : 'Повышение', '«' + previousClub.name + '» переходит в турнир «' + getLeague(changed).name + '».');
  career.world = nextWorld;
  career.leagueId = nextLeagueId;
  career.season += 1;
  career.round = 0;
  career.currentDate = nextDate;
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
    career.leagueId = nextLeagueId;
    career.clubHistory.push({ clubId: career.clubId, season: career.season, round: 0, type: 'return', date: nextDate });
    career.loan = null;
  }
  if (career.futureMove?.season === career.season) {
    const move = career.futureMove;
    career.leagueId = nextLeagueId;
    applyClubMove(career, { ...move, type: move.type || 'transfer', endSeason: career.season + move.seasons - 1 }, nextDate, previousClub);
    career.futureMove = null;
  }
  career.schedule = nextSchedule;
  initCompetitions(career, getClubs(career.leagueId, career), qualified);
  if (qualified.includes(career.clubId)) addMilestone(career, `continental-${career.season}`, 'Квалификация в Кубок континента',
    `«${getCareerClub(career.clubId, career).name}» участвует в континентальной сетке нового сезона.`);
  prepareUpcomingCompetition(career);
  saveCareer(career);
  return true;
}

export function getLeagueOutlook(career) {
  const league = getLeague(career);
  if (!hasLadder(league.id)) return league.level === 1 && league.id !== LEGACY_LEAGUE_ID
    ? 'Два первых места дают путёвки в Кубок континента.' : '';
  const table = getTable(career);
  const completed = career.round === career.schedule.length;
  if (league.level === 1) {
    if (completed) return table.slice(-3).some(r => r.clubId === career.clubId)
      ? 'Вылет во второй дивизион. Следующий сезон клуб начнёт на ступень ниже.'
      : table.slice(0, 2).some(r => r.clubId === career.clubId)
        ? 'Клуб вышел в Кубок континента.' : 'Клуб сохранил место в высшем дивизионе.';
    return 'Игровой регламент · первые два клуба выходят в Кубок континента, последние три вылетают.';
  }
  if (!eligibleForPromotion(career.clubId)) return 'Дублирующие команды участвуют в чемпионате вне конкурса за повышение.';
  const eligible = table.filter(r => eligibleForPromotion(r.clubId));
  const place = eligible.findIndex(r => r.clubId === career.clubId) + 1;
  if (!completed) return 'Игровой регламент · два места наверх напрямую. Места 3–6 играют за третью путёвку. Дубли не участвуют в борьбе за выход.';
  const playoff = career.competitions.playoff;
  if (place <= 2 || playoff?.championId === career.clubId) return 'Повышение! В новом сезоне клуб сыграет в высшем дивизионе.';
  if (place <= 6 && !playoff?.championId) return 'Плей-офф за место в высшем дивизионе. На каждой стадии один матч.';
  return 'Клуб остаётся во втором дивизионе ещё на сезон.';
}
