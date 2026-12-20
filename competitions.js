import { LEAGUES, WORLD_CLUBS } from './world.js';
import { careerTeam } from './pyramid.js';

const DAY_MS = 86400000;
const NATIONAL_NAMES = [
  ['ENG', 'Англия', 'АНГ', 86, '#f4f4f1', '#bb102b'],
  ['ESP', 'Испания', 'ИСП', 86, '#bd202f', '#f1cc39'],
  ['ITA', 'Италия', 'ИТА', 81, '#2370bf', '#f4f5f2'],
  ['GER', 'Германия', 'ГЕР', 85, '#f3f4f0', '#242525'],
  ['FRA', 'Франция', 'ФРА', 88, '#234a87', '#e7eaef'],
  ['RUS', 'Россия', 'РОС', 75, '#b52535', '#f5e9e9'],
  ['ARG', 'Аргентина', 'АРГ', 86, '#76b4e0', '#172546'],
  ['ARM', 'Армения', 'АРМ', 66, '#b42b41', '#e1d5cd'],
  ['BRA', 'Бразилия', 'БРА', 86, '#ecd749', '#343f91'],
  ['GEO', 'Грузия', 'ГРУ', 72, '#c33741', '#f1e7eb'],
  ['KAZ', 'Казахстан', 'КАЗ', 65, '#d7bb43', '#254d8d'],
  ['POR', 'Португалия', 'ПОР', 85, '#bc2c3f', '#d2ebdf'],
  ['SRB', 'Сербия', 'СРБ', 76, '#b23744', '#e7ebf2'],
  ['CRO', 'Хорватия', 'ХОР', 80, '#d94250', '#213e6d'],
];
const ROSTER_SHAPE = [
  ['gk', 1, 'Вратарь'], ['cb', 4, 'Центральный защитник'], ['cb', 5, 'Защитник'],
  ['cm', 8, 'Опорный полузащитник'], ['cm', 10, 'Полузащитник'],
  ['rw', 7, 'Правый вингер'], ['rw', 11, 'Вингер'],
  ['st', 9, 'Нападающий'], ['st', 19, 'Резервный нападающий'],
];
const POSITION_SKILLS = {
  rw: ['pace', 'control'], st: ['shooting', 'control'],
  cm: ['passing', 'control'], cb: ['defense', 'passing'],
};
const CUP_NAMES = {
  'eng-pl': 'Кубок Англии', 'eng-ch': 'Кубок Чемпионшипа', 'esp-ll': 'Кубок Испании', 'ita-sa': 'Кубок Италии',
  'ger-bl': 'Кубок Германии', 'fra-l1': 'Кубок Франции', 'rus-rpl': 'Кубок России',
  'ger-b2': 'Кубок второй Бундеслиги', 'ita-sb': 'Кубок Серии B', 'fra-l2':'Кубок Лиги 2', 'esp-sd':'Кубок Сегунды',
  northern: 'Северный кубок',
};
const LEVELS = ['u21', 'senior'];
const CUP_FORMAT = 'Клубы своего чемпионата, один матч на вылет. При ничьей — автоматическая серия пенальти.';
const CONTINENTAL_FORMAT = 'Игровой континентальный кубок на вылет для 12 клубов. Квалифицируются по два клуба из шести чемпионатов за прошлый сезон. Остальные чемпионаты симулируются.';
const NATIONAL_FORMAT = 'Молодёжная сборная U21 и основная сборная. Товарищеские матчи с отдельной статистикой. Остальные игроки сборных представлены игровыми ролями.';

const nationalTeams = new Map(LEVELS.flatMap((level) => NATIONAL_NAMES.map(
  ([code, country, short, base, color, awayColor]) => {
    const id = 'national-' + level + '-' + code;
    const strength = level === 'u21' ? base - 9 : base;
    const roster = ROSTER_SHAPE.map(([position, number, name], index) => ({
      id: id + '-' + number, name: name + ' №' + number, position, number,
      level: strength + [0, 1, -3, 1, -3, 1, -4, 2, -7][index],
    }));
    return [id, {
      id, name: level === 'u21' ? country + ' U21' : country, country, level, short, strength,
      color, awayColor, secondary: awayColor, style: 'Сбалансированная игра',
      formation: '4–3–3', coach: level === 'u21' ? 'Тренер U21' : 'Тренер сборной', roster,
    }];
  },
)));

function stableSeed(...parts) {
  let hash = 2166136261;
  for (const character of parts.join('/')) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function randomFrom(seed) {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function shuffled(items, seed) {
  const values = items.slice();
  const random = randomFrom(seed);
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [values[index], values[swap]] = [values[swap], values[index]];
  }
  return values;
}

function addDays(date, days) {
  return new Date(Date.parse(date) + DAY_MS * days).toISOString().slice(0, 10);
}

function openingSize(count) {
  return 2 ** Math.floor(Math.log2(count));
}

function makeDates(career) {
  const dates = career.schedule.map((fixtures) => fixtures[0].date);
  const used = new Set(dates);
  return (round, gap = 3) => {
    const base = dates[Math.min(round, dates.length - 1)];
    const excess = Math.max(0, round - dates.length + 1);
    let date = addDays(base, gap + excess * 7);
    while (used.has(date)) date = addDays(date, 1);
    used.add(date);
    return date;
  };
}

function stageName(size) {
  return ({ 2: 'Финал', 4: 'Полуфинал', 8: 'Четвертьфинал', 16: '1/8 финала', 32: '1/16 финала' })[size]
    || '1-й раунд';
}

function createFixture(career, competition, stage, index, homeId, awayId) {
  return {
    id: ['extra', career.season, competition.id, index + 1, homeId, awayId].join('-'),
    season: career.season, round: index, date: stage.date, homeId, awayId, result: null,
    kind: competition.kind, competitionId: competition.id, competitionName: competition.name,
    stage: stage.name,
  };
}

function seedStage(career, competition, index, teams) {
  const stage = competition.stages[index];
  const order = shuffled(teams, stableSeed(career.seed, career.season, competition.id, index));
  stage.fixtures = [];
  for (let slot = 0; slot + 1 < order.length; slot += 2) {
    stage.fixtures.push(createFixture(career, competition, stage, index, order[slot], order[slot + 1]));
  }
}

function createCup(career, teams, conf, calendar, offsets) {
  if (teams.length < 2) return null;
  const count = teams.length;
  const sideCount = openingSize(count);
  const preliminary = sideCount !== count;
  const sizes = preliminary ? [count] : [];
  for (let size = sideCount; size > 1; size /= 2) sizes.push(size);
  const participants = teams.map(({ id }) => id);
  const stages = sizes.map((size, index) => ({
    name: index === 0 && preliminary ? 'Предварительный раунд' : stageName(size),
    date: calendar(career.round + (offsets[index] ?? offsets.at(-1) + (index + 1) * 2)),
    fixtures: [], byes: [],
  }));
  const cup = { ...conf, participants, stages, championId: null };
  let first = participants;
  if (preliminary) {
    const seeded = teams.slice().sort((a, b) => b.strength - a.strength || a.id.localeCompare(b.id));
    const preliminaryTeams = (count - sideCount) * 2;
    stages[0].byes = seeded.slice(0, -preliminaryTeams).map(({ id }) => id);
    first = seeded.slice(-preliminaryTeams).map(({ id }) => id);
  }
  seedStage(career, cup, 0, first);
  return cup;
}

function leagueScore(mean, random) {
  const limit = Math.exp(-mean);
  let sample = random();
  let goals = 0;
  while (sample > limit && goals < 7) {
    goals += 1;
    sample *= random();
  }
  return goals;
}

function otherLeagueTopTwo(leagueId, seed, season) {
  const clubs = WORLD_CLUBS.filter((club) => club.leagueId === leagueId);
  const random = randomFrom(stableSeed(seed, season, leagueId, 'continental-qualifiers'));
  const table = new Map(clubs.map(({ id }) => [id, { id, points: 0, difference: 0, goals: 0 }]));
  for (const home of clubs) {
    for (const away of clubs) {
      if (home.id === away.id) continue;
      const gap = (home.strength - away.strength) / 18;
      const homeGoals = leagueScore(Math.min(3.3, Math.max(0.3, 1.43 + gap)), random);
      const awayGoals = leagueScore(Math.min(3.2, Math.max(0.3, 1.17 - gap)), random);
      const homeRow = table.get(home.id);
      const awayRow = table.get(away.id);
      homeRow.goals += homeGoals;
      awayRow.goals += awayGoals;
      homeRow.difference += homeGoals - awayGoals;
      awayRow.difference += awayGoals - homeGoals;
      homeRow.points += homeGoals > awayGoals ? 3 : Number(homeGoals === awayGoals);
      awayRow.points += awayGoals > homeGoals ? 3 : Number(homeGoals === awayGoals);
    }
  }
  return [...table.values()].sort((a, b) => b.points - a.points || b.difference - a.difference
    || b.goals - a.goals || a.id.localeCompare(b.id)).slice(0, 2).map(({ id }) => id);
}

export function continentalQualifiers(table, leagueId, seed, season) {
  return LEAGUES.filter((league) => league.level === 1).flatMap((league) => league.id === leagueId
    ? table.slice(0, 2).map(({ clubId }) => clubId)
    : otherLeagueTopTwo(league.id, seed, season));
}

function nationalWindows(career, calendar) {
  const rounds = career.schedule.length;
  const remaining = rounds - career.round;
  if (remaining < 4) return [];
  const windows = [
    ['u21', Math.max(career.round + 4, Math.floor(rounds * .19))],
    ['senior', Math.max(career.round + 6, Math.floor(rounds * .52))],
  ];
  return windows.filter(([, round]) => round < rounds).map(([grade, round]) => ({
    grade, date: calendar(round, 2), evaluated: false, callup: null, fixture: null,
  }));
}

export function createPlayoff(career, seeds) {
  if (career.competitions.playoff || seeds.length !== 4) return;
  const dates = [5, 12].map(offset => addDays(career.schedule.at(-1)[0].date, offset));
  const playoff = {
    id: 'playoff-' + career.leagueId, kind: 'playoff', name: 'Плей-офф за повышение',
    format: 'Игровой регламент. Места 3–6 разыгрывают третью путёвку. Полуфиналы 3–6 и 4–5. При ничьей — автоматические пенальти.',
    participants: seeds, championId: null,
    stages: dates.map((date, index) => ({name:index ? 'Финал' : 'Полуфинал', date, fixtures: [], byes: []})),
  };
  const semis = playoff.stages[0];
  semis.fixtures = [0,1].map(i => createFixture(career, playoff, semis, 0, seeds[i], seeds[3-i]));
  career.competitions.playoff = playoff;
}

export function initCompetitions(career, leagueClubs, qualifiedClubIds = []) {
  if (career.competitions?.season === career.season) return career.competitions;
  const calendar = makeDates(career);
  const academyClubs = [
    leagueClubs.find(club => club.id === career.clubId),
    ...shuffled(leagueClubs.filter(club => club.id !== career.clubId), stableSeed(career.seed, 'academy')).slice(0,3),
  ];
  const academy = career.player.path === 'academy' && !career.history.length && career.round === 0
    ? createCup(career, academyClubs, {
      id: 'academy-' + career.leagueId, kind: 'youth', name: 'Кубок академий U21',
      format: 'Игровой предсезонный турнир четырёх клубов. Составы юниоров смоделированы. Минуты U21 не входят во взрослую статистику.',
    }, round => addDays(career.schedule[0][0].date, round), [-14,-7]) : null;
  const domestic = career.schedule.length - career.round >= 4 ? createCup(career, leagueClubs, {
    id: 'cup-' + career.leagueId, kind: 'cup', name: CUP_NAMES[career.leagueId] || 'Национальный кубок', format: CUP_FORMAT,
  }, calendar, [0, 1, 5, 11, 19]) : null;
  const continental = qualifiedClubIds.length >= 2 ? createCup(
    career, WORLD_CLUBS.filter(({ id }) => qualifiedClubIds.includes(id)).map(c => careerTeam(c, career.world)), {
      id: 'continental', kind: 'continental', name: 'Кубок континента', format: CONTINENTAL_FORMAT,
      qualifiedFromSeason: career.season - 1,
    }, calendar, [3, 10, 17, 25],
  ) : null;
  career.competitions = {
    season: career.season, domestic, continental, academy, playoff: null,
    international: { name: 'Сборные', format: NATIONAL_FORMAT, windows: nationalWindows(career, calendar) },
  };
  return career.competitions;
}

export function getCompetitionTeam(id) {
  return nationalTeams.get(id) || null;
}

function nationalityCode(player) {
  return NATIONAL_NAMES.find(([code, name]) => code === player.countryId || name === player.country)?.[0];
}

function callupForm(career) {
  const recent = career.reports.filter((report) => !['national','youth'].includes(report.kind) && report.competitionId !== 'national'
    && report.season === career.season && report.minutes > 0).slice(-8);
  const minutes = recent.reduce((total, report) => total + report.minutes, 0);
  const rating = minutes ? recent.reduce((total, report) => total + report.rating * report.minutes, 0) / minutes : 6;
  const abilities = POSITION_SKILLS[career.player.position] || POSITION_SKILLS.cm;
  const level = abilities.reduce((total, skill) => total + Number(career.player.skills[skill] || 55), 0) / abilities.length;
  const score = level * .58 + career.form * .32 + (rating - 6) * 4.25 + Math.min(minutes / 55, 8);
  return { minutes, rating, score };
}

function evaluateWindow(career, window, index) {
  window.evaluated = true;
  const code = nationalityCode(career.player);
  if (!code) {
    window.reason = 'Для этого гражданства в игровом календаре пока нет сборной.';
    return;
  }
  if (career.medical?.injury?.returnDate > window.date) {
    window.reason = 'Штаб просмотрел данные медосмотра. Дата допуска к матчам позже этого окна сборных.';
    return;
  }
  const level = window.grade;
  const team = getCompetitionTeam('national-' + level + '-' + code);
  const competitor = team.roster.find((player) => player.position === career.player.position);
  const impression = callupForm(career);
  const isYouth = level === 'u21';
  const requirement = ((competitor?.level || team.strength) + team.strength) / 2 - (isYouth ? 4 : 1);
  const eligible = (!isYouth || career.player.age <= 21) && impression.minutes >= (isYouth ? 100 : 280)
    && career.form >= (isYouth ? 56 : 65) && impression.score >= requirement;
  if (!eligible) {
    window.reason = isYouth && career.player.age > 21 ? 'Возрастной лимит молодёжной сборной — 21 год.'
      : 'В этом окне штаб выбрал другого футболиста твоей позиции. Форма и минуты в клубе меняют шансы.';
    return;
  }
  const opponentCandidates = NATIONAL_NAMES.map(([countryId]) => getCompetitionTeam('national-' + level + '-' + countryId))
    .filter((country) => country.id !== team.id)
    .sort((a, b) => Math.abs(a.strength - team.strength) - Math.abs(b.strength - team.strength));
  const random = randomFrom(stableSeed(career.seed, career.season, window.date, level));
  const opponent = opponentCandidates[Math.floor(random() * 4)];
  const home = random() >= .5 ? team : opponent;
  const away = home.id === team.id ? opponent : team;
  const name = isYouth ? 'Сборная U21' : 'Основная сборная';
  window.callup = {
    teamId: team.id, level, minutes: impression.minutes, form: Math.round(career.form),
    reason: 'Вызов за форму ' + Math.round(career.form) + ' и ' + impression.minutes + ' минут в недавних матчах клуба.',
  };
  window.fixture = {
    id: ['extra', career.season, 'national', level, index + 1, home.id, away.id].join('-'),
    season: career.season, round: index, date: window.date, homeId: home.id, awayId: away.id, result: null,
    kind: 'national', competitionId: 'national-' + level, competitionName: name,
    stage: 'Товарищеский матч', level, controlledId: team.id, callup: window.callup,
  };
}

export function getNationalSelection(career, fixture) {
  const team = getCompetitionTeam(fixture.controlledId);
  if (!team) return null;
  const competitor = team.roster.find((player) => player.position === career.player.position);
  const impression = callupForm(career);
  const starter = impression.score >= (competitor?.level || team.strength) + 2 && career.fatigue < 48;
  return {
    role: starter ? 'starter' : 'bench', entryMinute: starter ? 0 : career.fatigue >= 55 ? 74 : 62,
    reason: (starter ? 'Штаб сборной выбрал тебя в старт. ' : 'Штаб сборной планирует выпустить тебя во втором тайме. ')
      + (fixture.callup?.reason || 'Место зависит от формы, нагрузки и конкуренции.'),
    competitor, formation: team.formation,
  };
}

function cupList(competitions) {
  return [competitions?.domestic, competitions?.continental, competitions?.playoff, competitions?.academy].filter(Boolean);
}

export function getCompetitionFixtures(career) {
  const competitions = career.competitions;
  if (!competitions) return [];
  return [
    ...cupList(competitions).flatMap((cup) => cup.stages.flatMap((stage) => stage.fixtures)),
    ...competitions.international.windows.flatMap((window) => window.fixture ? [window.fixture] : []),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

function belongsToPlayer(career, fixture) {
  return fixture.controlledId ? fixture.controlledId === 'national-' + fixture.level + '-' + nationalityCode(career.player)
    : [fixture.homeId, fixture.awayId].includes(career.clubId);
}

export function getNextCompetitionFixture(career, beforeDate = null) {
  return getCompetitionFixtures(career).find((fixture) => !fixture.result && belongsToPlayer(career, fixture)
    && (!beforeDate || fixture.date < beforeDate)) || null;
}

function advanceCupStage(career, cup, index) {
  const stage = cup.stages[index];
  if (!stage.fixtures.length || stage.fixtures.some((fixture) => !fixture.result)) return;
  const winners = [...stage.byes, ...stage.fixtures.map((fixture) => fixture.result.winnerId)];
  const next = cup.stages[index + 1];
  if (!next) cup.championId = winners[0];
  else if (!next.fixtures.length) seedStage(career, cup, index + 1, winners);
}

export function settleCompetitionFixture(career, fixture, result) {
  if (fixture.result) return fixture.result;
  fixture.result = { ...result };
  if (fixture.kind === 'national') return fixture.result;
  let winner;
  if (result.homeScore === result.awayScore) {
    const random = randomFrom(stableSeed(career.seed, 'penalties', fixture.id));
    const winningSide = random() < .5 ? 'home' : 'away';
    const penaltyTotal = 3 + Math.floor(random() * 4);
    fixture.result.shootout = {
      home: winningSide === 'home' ? penaltyTotal : penaltyTotal - 1,
      away: winningSide === 'away' ? penaltyTotal : penaltyTotal - 1,
    };
    winner = winningSide === 'home' ? fixture.homeId : fixture.awayId;
  } else {
    winner = result.homeScore > result.awayScore ? fixture.homeId : fixture.awayId;
  }
  fixture.result.winnerId = winner;
  const cup = cupList(career.competitions).find((competition) => competition.id === fixture.competitionId);
  if (cup) advanceCupStage(career, cup, fixture.round);
  return fixture.result;
}

export function advanceCompetitions(career, beforeDate, simulate) {
  const competitions = career.competitions;
  if (!competitions) return null;
  for (;;) {
    const queue = [];
    for (const cup of cupList(competitions)) {
      const stage = cup.stages.find((round) => round.fixtures.some((fixture) => !fixture.result));
      if (stage) queue.push({ date: stage.date, stage });
    }
    const windows = competitions.international.windows;
    for (let index = 0; index < windows.length; index += 1) {
      const window = windows[index];
      if (!window.evaluated || window.fixture && !window.fixture.result) queue.push({ date: window.date, window, index });
    }
    const next = queue.sort((a, b) => a.date.localeCompare(b.date))[0];
    if (!next || beforeDate && next.date >= beforeDate) return null;
    if (next.window) {
      if (!next.window.evaluated) evaluateWindow(career, next.window, next.index);
      if (next.window.fixture) return next.window.fixture;
      continue;
    }
    const ownFixture = next.stage.fixtures.find((fixture) => !fixture.result && belongsToPlayer(career, fixture));
    if (ownFixture) return ownFixture;
    for (const fixture of next.stage.fixtures) {
      if (!fixture.result) settleCompetitionFixture(career, fixture, simulate(fixture));
    }
  }
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.length > 0 && value.length <= 250;
const isTeamId = (value) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(value)
  && !Object.hasOwn(Object.prototype, value);
const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
const isScore = (value) => Number.isInteger(value) && value >= 0 && value <= 90;

function validResult(result, sides, national) {
  if (result === null) return true;
  if (!isRecord(result) || !isScore(result.homeScore) || !isScore(result.awayScore)
    || !Array.isArray(result.goals) || result.goals.length !== result.homeScore + result.awayScore) return false;
  const allValid = result.goals.every((goal) => isRecord(goal) && isScore(goal.minute)
    && sides.includes(goal.clubId) && ['scorerId', 'scorerName', 'assistId', 'assistName']
      .every((key) => goal[key] == null || isText(goal[key])));
  if (!allValid || result.goals.filter((goal) => goal.clubId === sides[0]).length !== result.homeScore) return false;
  if (national) return result.shootout == null && result.winnerId == null;
  if (result.homeScore !== result.awayScore) {
    return result.shootout == null && result.winnerId === sides[Number(result.awayScore > result.homeScore)];
  }
  const shootout = result.shootout;
  return isRecord(shootout) && isScore(shootout.home) && isScore(shootout.away)
    && shootout.home !== shootout.away && result.winnerId === sides[Number(shootout.away > shootout.home)];
}

function registerFixture(fixture, registry, context) {
  if (!isRecord(fixture) || fixture.season !== context.season || fixture.round !== context.round
    || fixture.date !== context.date || fixture.kind !== context.kind
    || fixture.competitionId !== context.competitionId || fixture.competitionName !== context.competitionName
    || fixture.stage !== context.stage || !context.teams.includes(fixture.homeId)
    || !context.teams.includes(fixture.awayId) || fixture.homeId === fixture.awayId
    || registry.has(fixture.id)) return false;
  const national = context.kind === 'national';
  const id = national
    ? ['extra', context.season, 'national', context.level, context.round + 1, fixture.homeId, fixture.awayId].join('-')
    : ['extra', context.season, context.competitionId, context.round + 1, fixture.homeId, fixture.awayId].join('-');
  if (fixture.id !== id || !validResult(fixture.result, [fixture.homeId, fixture.awayId], national)) return false;
  if (national && (fixture.level !== context.level || fixture.controlledId !== context.controlledId
    || ![fixture.homeId, fixture.awayId].includes(fixture.controlledId))) return false;
  registry.set(fixture.id, fixture);
  return true;
}

export function registerCompetitionFixtures(competitions, registry, knownClub) {
  if (!isRecord(competitions) || !Number.isInteger(competitions.season) || competitions.season < 1900
    || competitions.season > 2200 || !isRecord(competitions.international)
    || !Array.isArray(competitions.international.windows) || competitions.international.windows.length > LEVELS.length) return false;
  const season = competitions.season;
  for (const cup of [competitions.domestic, competitions.continental, competitions.playoff ?? null, competitions.academy ?? null]) {
    if (cup === null) continue;
    if (!isRecord(cup) || !isText(cup.id) || !isText(cup.name) || !isText(cup.format)
      || !['cup', 'continental', 'playoff', 'youth'].includes(cup.kind) || !Array.isArray(cup.participants)
      || !Array.isArray(cup.stages) || !cup.stages.length || cup.stages.length > 6
      || cup.participants.length < 2 || cup.participants.length > 32
      || new Set(cup.participants).size !== cup.participants.length
      || !cup.participants.every((id) => isTeamId(id) && Boolean(knownClub(id)))
      || !(cup.championId === null || cup.participants.includes(cup.championId))) return false;
    for (const [round, stage] of cup.stages.entries()) {
      if (!isRecord(stage) || !isText(stage.name) || !isDate(stage.date) || !Array.isArray(stage.fixtures)
        || !Array.isArray(stage.byes) || stage.fixtures.length * 2 + stage.byes.length > cup.participants.length
        || !stage.byes.every((id) => cup.participants.includes(id))) return false;
      const occupied = new Set(stage.byes);
      for (const fixture of stage.fixtures) {
        if (!registerFixture(fixture, registry, {
          season, round, date: stage.date, kind: cup.kind, competitionId: cup.id,
          competitionName: cup.name, stage: stage.name, teams: cup.participants,
        }) || occupied.has(fixture.homeId) || occupied.has(fixture.awayId)) return false;
        occupied.add(fixture.homeId);
        occupied.add(fixture.awayId);
      }
    }
  }
  const { international } = competitions;
  if (!isText(international.name) || !isText(international.format)) return false;
  for (const [round, window] of international.windows.entries()) {
    if (!isRecord(window) || !LEVELS.includes(window.grade) || !isDate(window.date)
      || typeof window.evaluated !== 'boolean') return false;
    if (window.fixture === null) {
      if (window.callup !== null) return false;
      continue;
    }
    const name = window.grade === 'u21' ? 'Сборная U21' : 'Основная сборная';
    if (!window.evaluated || !isRecord(window.callup) || getCompetitionTeam(window.callup.teamId)?.level !== window.grade
      || window.callup.level !== window.grade || !isText(window.callup.reason) || !Number.isInteger(window.callup.minutes)
      || window.callup.minutes < 0 || window.callup.minutes > 720 || !Number.isInteger(window.callup.form)
      || window.callup.form < 0 || window.callup.form > 100
      || !isRecord(window.fixture?.callup) || window.fixture.callup.reason !== window.callup.reason
      || !registerFixture(window.fixture, registry, {
        season, round, date: window.date, kind: 'national', competitionId: 'national-' + window.grade,
        competitionName: name, stage: 'Товарищеский матч', teams: [...nationalTeams.values()].filter((team) => team.level === window.grade).map((team) => team.id),
        level: window.grade, controlledId: window.callup.teamId,
      })) return false;
  }
  return true;
}
