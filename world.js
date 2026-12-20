import { TIER_CLUBS, TIER_PLAYERS, TIER_SOURCES, BIRTH_YEARS } from './world-data/tiers-2026-27.js';
import { CLUB_ROWS, PLAYER_ROWS, SOURCES } from './world-data/squads-2026-27.js';
import {
  CHAMPIONSHIP_CLUB_ROWS, CHAMPIONSHIP_PLAYER_ROWS, CHAMPIONSHIP_SOURCES,
} from './world-data/championship-2026-27.js';

export const WORLD_DATA = {
  season: '2026/27',
  releaseDate: '2026-12-03',
  release: 'https://github.com/florentfougeres/OpenFootballBase-Data/releases/tag/data-1.38.1',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  credits: './world-data/CREDITS.md',
  note: 'Опубликованные составы сезона. Рейтинги, тактика, форма и распределение по игровым ролям смоделированы.',
};

export const COUNTRIES = [
  { id: 'ENG', name: 'Англия', flag: '🏴' },
  { id: 'ESP', name: 'Испания', flag: '🇪🇸' },
  { id: 'ITA', name: 'Италия', flag: '🇮🇹' },
  { id: 'GER', name: 'Германия', flag: '🇩🇪' },
  { id: 'FRA', name: 'Франция', flag: '🇫🇷' },
  { id: 'RUS', name: 'Россия', flag: '🇷🇺' },
];

const leagueRows = [
  ['eng-pl', 'ENG', 'Премьер-лига', 'АПЛ', 'en.1'],
  ['esp-ll', 'ESP', 'Ла Лига', 'Ла Лига', 'es.1'],
  ['ita-sa', 'ITA', 'Серия А', 'Серия А', 'it.1'],
  ['ger-bl', 'GER', 'Бундеслига', 'Бундеслига', 'de.1'],
  ['fra-l1', 'FRA', 'Лига 1', 'Лига 1', 'fr.1'],
  ['rus-rpl', 'RUS', 'Премьер-лига', 'РПЛ', null],
];

export const LEAGUES = leagueRows.map(([id, countryId, name, short, fixtureCode]) => ({
  id,
  countryId,
  name,
  short,
  level: 1,
  season: WORLD_DATA.season,
  source: fixtureCode
    ? `https://github.com/openfootball/football.json/blob/master/2026-27/${fixtureCode}.json`
    : 'https://www.premierliga.ru/clubs/fakel/',
  rosterSource: WORLD_DATA.release,
  rosterDate: 'Выпуск 03.12.2026',
})).concat({
  id: 'eng-ch',
  countryId: 'ENG',
  name: 'Чемпионшип',
  short: 'ЧШ',
  level: 2,
  season: WORLD_DATA.season,
  source: 'https://github.com/openfootball/football.json/blob/e6744429ee395bc86f247348c6184bb08d4eb361/2026-27/en.2.json',
  rosterSource: WORLD_DATA.release,
  rosterDate: 'Составы 01–12.11.2026',
  startDay: 14,
  endDay: 1,
  note: '24 клуба и 46 туров. Календарь модели, составы среза ноября 2026 года.',
});

for (const [id, countryId, name, short] of [
  ['esp-sd', 'ESP', 'Сегунда', 'Сегунда'],
  ['ita-sb', 'ITA', 'Серия B', 'Серия B'],
  ['ger-b2', 'GER', 'Вторая Бундеслига', '2. БЛ'],
  ['fra-l2', 'FRA', 'Лига 2', 'Лига 2'],
]) {
  LEAGUES.push({
    id, countryId, name, short, level: 2, season: WORLD_DATA.season,
    source: WORLD_DATA.release, rosterSource: WORLD_DATA.release, rosterDate: 'Срез 01.09–12.11.2026',
    note: 'Опубликованные сезонные заявки с исключением неоднозначных регистраций. Игровой календарь и регламент.',
    startDay: 14, endDay: 10,
  });
}

function clubFromRows(row, playersByClub, sourcesByClub) {
  const [id, leagueId, name, short, city, strength, color, awayColor, secondary, formation, style, rosterDate, sourceName] = row;
  const rosterSources = sourcesByClub[id];
  const roster = playersByClub[id].map(([key, playerName, sourcePosition, position, number, level, sourceIndex]) => ({
    id: `${id}-${key}`,
    name: playerName,
    birthYear: BIRTH_YEARS[key],
    position,
    sourcePosition,
    number,
    level,
    sourceIndex,
  }));
  return {
    id, leagueId, name, short, city, strength, color, awayColor, secondary, formation, style, rosterDate, sourceName,
    coach: 'Тренерский штаб',
    roster,
    rosterSource: rosterSources[0],
    rosterSources,
    rosterCoverage: `Срез сезона ${WORLD_DATA.season} · игроков в базе ${roster.length} · игровые роли смоделированы`,
  };
}

export const WORLD_CLUBS = [
  ...CLUB_ROWS.map(row => clubFromRows(row, PLAYER_ROWS, SOURCES)),
  ...TIER_CLUBS.map(row => clubFromRows(row, TIER_PLAYERS, TIER_SOURCES)),
  ...CHAMPIONSHIP_CLUB_ROWS.map(row => clubFromRows(row, CHAMPIONSHIP_PLAYER_ROWS, CHAMPIONSHIP_SOURCES)),
];
