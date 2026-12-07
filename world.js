import { CLUB_ROWS, PLAYER_ROWS, SOURCES } from './world-data/squads-2026-27.js';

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
}));

export const WORLD_CLUBS = CLUB_ROWS.map((row) => {
  const [id, leagueId, name, short, city, strength, color, awayColor, secondary, formation, style, rosterDate, sourceName] = row;
  const rosterSources = SOURCES[id];
  const roster = PLAYER_ROWS[id].map(([key, playerName, sourcePosition, position, number, level, sourceIndex]) => ({
    id: `${id}-${key}`,
    name: playerName,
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
});
