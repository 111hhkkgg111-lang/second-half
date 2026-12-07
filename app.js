import {
  CLUBS_BY_ID, CATALOG_COUNTRIES, CATALOG_LEAGUES, POSITIONS, PROFILES, TRAININGS, SKILLS,
  createCareer, loadCareer, saveCareer, getLeague, getSeasonLabel, getClubs, getTacticalObjective,
  getPendingReport, acknowledgeReport, completeTutorial, encodeCareer, decodeCareer,
  deleteCareer, getInitialClubs, getStartingRole, getCompetitor, getNextFixture, getDecision,
  getTable, getLeaders, getSeasonStats, getCareerStats, getClubStats, startMatch, finishMatch,
  train, getOffers, acceptOffer, canRequestLoan, requestLoan, startNextSeason,
} from './career.js';
import { createPractice } from './match.js';
import { mountMatchView } from './pitch-view.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#confirm');
const club = (id) => CLUBS_BY_ID[id];
const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const number = (value) => nf.format(value);
const safe = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const icons = {
  home:'M3 10 12 3l9 7v10H3z M9 20v-6h6v6', player:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8v-2a7 5 0 0 1 14 0v2', calendar:'M4 6h16v15H4z M4 10h16 M8 3v5m8-5v5 M8 14h2m4 0h2m-8 4h2', trophy:'M8 4h8v8a4 4 0 0 1-8 0z M8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 4v4m-4 0h8', offers:'M3 8h17m-4-4 4 4-4 4m5 4H4m4-4-4 4 4 4', exit:'M10 4H4v16h6m4-13 5 5-5 5m-6-5h11', forward:'M4 12h15m-6-6 6 6-6 6', play:'M9 5l11 7-11 7z', back:'M20 12H5m6-6-6 6 6 6', bolt:'M13 2 4 14h7l-1 8 10-12h-8z', sun:'M12 5V2m0 20v-3M5 12H2m20 0h-3M7 7 5 5m14 14-2-2M7 17l-2 2M19 5l-2 2m0 5a5 5 0 1 1-10 0 5 5 0 0 1 10 0z', boot:'M5 5h8l1 7 6 3a2 2 0 0 1 0 4H4v-4z M7 19v2m6-2v2m6-2v2', target:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zm-5 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0zm-4 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z', check:'m5 12 5 5 9-10', dot:'M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0z', pitch:'M3 5h18v14H3zm9 0v14m0-4a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 9h3v6H3m18-6h-3v6h3',
};
function icon(name, size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
}
const brand = `<span class="brand"><img src="./assets/mark.svg" alt="" width="44" height="44"><span>ВТОРОЙ<br>ТАЙМ<span class="brand-period">.</span></span></span>`;
const nav = [
  ['home', 'Карьера'], ['player', 'Мой игрок'], ['calendar', 'Календарь'], ['trophy', 'Чемпионат'], ['offers', 'Предложения'],
];
const trainingIcons = { rest:'sun', tech:'target', weakFoot:'boot', fitness:'bolt' };
const legacyCountries = ['Аргентина','Армения','Бразилия','Грузия','Казахстан','Португалия','Сербия','Хорватия'];
const countries = [...CATALOG_COUNTRIES, ...legacyCountries.map(name => ({id:name, name}))].filter((value,index,all) => all.findIndex(row => row.name === value.name) === index).sort((a,b) => a.name.localeCompare(b.name,'ru'));
const publishedLeagues = CATALOG_LEAGUES.filter(league => league.id !== 'northern');
const selectableLeagues = publishedLeagues.length ? publishedLeagues : CATALOG_LEAGUES;
const currentLeague = () => getLeague(career);
const leagueName = () => safe(currentLeague()?.name || 'Северная лига');
const seasonLabel = () => safe(getSeasonLabel(career));
const nationName = id => CATALOG_COUNTRIES.find(country => country.id === id)?.name || 'Вымышленная лига';
const appearances = ['./assets/player-portrait.webp','./assets/player-portrait-2.webp','./assets/player-portrait-3.webp'];
const avatar = (index) => appearances[Number(index)] || appearances[0];
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'long', timeZone:'UTC' });
const fixtureDate = (fixture) => dateFormat.format(new Date(fixture.date));
const labelRole = (role) => role === 'starter' ? 'Стартовый состав' : 'Запас';
const reportLatest = () => career?.reports.at(-1);
const userPos = () => POSITIONS.find(({id}) => id === career.player.position);
const badge = (id, variant = '') => `<span class="club-badge ${variant}" style="--club:${club(id).color};--kit:${club(id).secondary}" aria-label="${club(id).name}"><svg viewBox="0 0 48 53" aria-hidden="true"><path d="M4 5 24 1l20 4v19c0 12-10 21-20 27C14 45 4 36 4 24Z" fill="var(--club)" stroke="var(--kit)" stroke-width="2"/><path d="m9 30 30-13v8L11 37z" fill="var(--kit)" opacity=".34"/><path d="m14 11 10-3 10 3" fill="none" stroke="var(--kit)" stroke-width="1.5"/><text x="24" y="29" text-anchor="middle" fill="#fff" font-size="12" font-weight="850" font-family="system-ui">${club(id).short}</text></svg></span>`;
const button = (label, action, kind = 'primary', glyph = 'forward') => `<button class="btn ${kind}" data-action="${action}">${label}${glyph ? icon(glyph, 18) : ''}</button>`;
const tag = (value, variant = '') => `<span class="tag ${variant}">${value}</span>`;
const headline = (label, action, code) => `<div class="section-title"><h2>${label}</h2>${action ? `<button class="text-btn" data-action="${code}">${action} ${icon('forward',16)}</button>` : ''}</div>`;
const empty = (message) => `<p class="empty">${message}</p>`;
let career = loadCareer();
let screen = career && getPendingReport(career) ? 'report' : 'landing';
let draft = {name:'', countryId:countries.find(item => item.name === 'Россия')?.id, position:'rw', foot:'right', appearance:0, profile:'balanced'};
let regionId = selectableLeagues[0]?.countryId;
let selectedLeagueId = selectableLeagues[0]?.id;
let clubQuery = '';
let focusedClubId;
let matchViewCleanup;
let selectedReport = career && getPendingReport(career);
let practiceReturn = 'dressing';
let notice = '';

function layout(body, page, subtitle = '') {
  const hasCareer = Boolean(career) && !['landing','create','clubs','data'].includes(page);
  const links = hasCareer ? nav.map(([id,text]) => `<button data-action="nav:${id}" class="nav-link ${page === id ? 'selected' : ''}" ${page === id ? 'aria-current="page"' : ''}>${icon(id)}<span>${text}</span>${id === 'offers' && getOffers(career).length ? '<i class="nav-dot"></i>' : ''}</button>`).join('') : '';
  return `<div class="shell ${hasCareer ? 'has-career' : 'public-shell'}">
    <aside class="sidebar"><button class="brand-button" data-action="nav:${hasCareer ? 'home' : 'landing'}" aria-label="Второй тайм, главная">${brand}</button>
      ${hasCareer ? `<span class="nav-caption">МОЯ КАРЬЕРА</span><nav aria-label="Разделы карьеры">${links}</nav><div class="sidebar-bottom"><div class="league-emblem">${icon('trophy',18)}</div><span>${leagueName()}<small>Сезон ${seasonLabel()}</small></span></div><button class="nav-link exit-link" data-action="nav:landing">${icon('exit',18)}<span>Главное меню</span></button>` : `<div class="sidebar-line"></div><div class="sidebar-public"><div class="league-emblem">${icon('pitch',20)}</div><span>Второй тайм<small>Футбольная карьера</small></span></div>`}
    </aside>
    <div class="main">
      <header class="topbar"><button class="mobile-brand brand-button" data-action="nav:${hasCareer ? 'home' : 'landing'}" aria-label="Главная">${brand}</button>
      <span class="crumb">${hasCareer ? leagueName()+' <i>/</i> '+subtitle : subtitle || 'Футбольная карьера'}</span>
      ${hasCareer ? `<button class="top-player" data-action="nav:player"><span><strong>${safe(career.player.name)}</strong><small>${club(career.clubId).name} · ${userPos().short}</small></span><img src="${avatar(career.player.appearance)}" alt=""></button><button class="menu-mobile" data-action="nav:landing" aria-label="Главное меню">${icon('exit',19)}</button>` : tag('КАРЬЕРА ИГРОКА', 'header-tag')}</header>
      <main class="content ${page}-page">${notice ? `<div class="notice" role="status">${icon('check',18)} ${safe(notice)}</div>` : ''}${body}</main>
      <footer class="footer"><span>ВТОРОЙ ТАЙМ.</span><button class="text-btn" data-action="nav:data">Футбольные данные</button></footer>
      ${hasCareer ? `<nav class="mobile-nav" aria-label="Разделы карьеры">${links}</nav>` : ''}
    </div></div>`;
}

function landing() {
  const resume = career ? `<section class="resume card"><img src="${avatar(career.player.appearance)}" alt=""><div><h2>${safe(career.player.name)}</h2><p>«${club(career.clubId).name}» · Сезон ${seasonLabel()} · ${career.activeMatch ? 'Матч в игре' : getPendingReport(career) ? 'Отчёт о матче' : career.round >= career.schedule.length ? 'Сезон завершён' : 'Тур '+(career.round + 1)}</p></div>${button('Продолжить', 'continue')}</section>` : '';
  return layout(`<section class="hero landing-hero">
      <div class="hero-content"><span class="eyebrow"><i></i> ФУТБОЛЬНАЯ КАРЬЕРА</span>
      <h1>Второй<br>тайм<span>.</span></h1>
      <p>Один футболист. Свой клуб, свой дебют, своя карьера.</p>
      ${button(career ? 'Продолжить' : 'Новая карьера', career ? 'continue' : 'new', 'primary', 'play')}
      ${career ? button('Новая карьера', 'new', 'outline-light', '') : ''}</div>
    </section>
    ${resume}
    <section class="landing-features">
      <article class="card"><span class="feature-icon">${icon('pitch')}</span><h2>Играй эпизоды</h2><p>Двигайся джойстиком, открывайся под передачу, выбирай силу паса и удара.</p></article>
      <article class="card"><span class="feature-icon">${icon('player')}</span><h2>Заработай место</h2><p>Выбери позицию и клуб. Тренер учитывает форму, усталость и последние матчи.</p></article>
      <article class="card"><span class="feature-icon">${icon('trophy')}</span><h2>Дойди до титула</h2><p>Сыграй полный сезон, принимай предложения клубов и сохраняй историю выступлений.</p></article>
    </section>${saveTools()}`, 'landing');
}

function dataPage() {
  const count = publishedLeagues.reduce((total, league) => total + getClubs(league.id).length, 0);
  return layout(`<button class="text-btn back-btn" data-action="nav:${career ? 'home' : 'landing'}">${icon('back',17)} Назад</button>
    <div class="page-heading"><span class="kicker">СОСТАВЫ И МЕТОДИКА</span><h1>Футбольные данные</h1><p>${count} клубов · ${publishedLeagues.length} высших дивизионов.</p></div>
    <section class="card panel"><div class="list">${publishedLeagues.map(league => `<div class="list-row data-row"><span>${safe(nationName(league.countryId))}</span><strong>${safe(league.name)}</strong><span>${getClubs(league.id).length} клубов · ${safe(league.season || league.seasonLabel || '2026/27')}</span></div>`).join('')}</div></section>
    <section class="card panel"><h2>Источники составов</h2><p>Составы сезона взяты из открытых снимков. Позиции для игры сгруппированы, а сила, роль, тактика и форма моделируются симуляцией.</p>
    <div class="save-tools"><a href="https://github.com/florentfougeres/OpenFootballBase-Data/releases/tag/data-1.38.1" target="_blank" rel="noopener noreferrer">Срез OpenFootballBase</a><a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a><a href="./world-data/CREDITS.md" target="_blank" rel="noopener noreferrer">Ревизии источников по клубам</a></div>
    </section>`, 'data', 'Источники');
}

function creator() {
  return layout(`<button class="text-btn back-btn" data-action="nav:landing">${icon('back',17)} Главное меню</button>
    <div class="page-heading"><span class="kicker">СОЗДАНИЕ КАРЬЕРЫ · 1 ИЗ 2</span><h1>Мой футболист</h1><p>Выбери гражданство и игровую позицию. Клуб можно подписать в другой стране.</p></div>
    <form id="creator" class="creator-grid">
      <div class="card form-panel"><h2>Профиль</h2>
      <label class="form-label">Имя футболиста<input name="name" maxlength="38" value="${safe(draft.name)}" placeholder="Алекс Волков" autocomplete="off"></label>
      <div class="form-cols"><label class="form-label">Гражданство<select name="countryId">${countries.map((entry) => `<option value="${safe(entry.id)}" ${entry.id === draft.countryId ? 'selected' : ''}>${safe(entry.name)}</option>`).join('')}</select></label>
      <label class="form-label">Ведущая нога<select name="foot"><option value="right" ${draft.foot === 'right' ? 'selected' : ''}>Правая</option><option value="left" ${draft.foot === 'left' ? 'selected' : ''}>Левая</option></select></label></div>
      <fieldset><legend>Внешность</legend><div class="appearance-choices">${appearances.map((path,i) => `<label class="appearance"><input type="radio" name="appearance" value="${i}" aria-label="Внешность ${i+1}" ${Number(draft.appearance) === i ? 'checked' : ''}><img src="${path}" alt=""></label>`).join('')}</div></fieldset></div>
      <div class="card form-panel"><h2>На поле</h2><label class="form-label">Позиция<select name="position">${POSITIONS.map((pos) => `<option value="${pos.id}" ${pos.id === draft.position ? 'selected' : ''}>${pos.name}</option>`).join('')}</select></label><p class="field-description" data-description="position"></p>
        <label class="form-label">Стартовый профиль<select name="profile">${PROFILES.map((profile) => `<option value="${profile.id}" ${profile.id === draft.profile ? 'selected' : ''}>${profile.name}</option>`).join('')}</select></label><p class="field-description" data-description="profile"></p>
        <button class="btn primary" type="submit">Выбрать клуб${icon('forward',18)}</button></div>
    </form>`, 'create', 'Новая карьера');
}

function saveTools() {
  return `<div class="save-tools"><button class="text-btn" data-action="import">Импортировать карьеру</button>
    ${career ? '<button class="text-btn" data-action="export">Экспортировать карьеру</button><button class="text-btn delete" data-action="delete">Удалить сохранённую карьеру</button>' : ''}
    <input id="career-import" type="file" accept=".json,application/json" hidden></div>`;
}

function rosterPosition(id) {
  return POSITIONS.find(pos => pos.id === id)?.short || ({gk:'ВР',def:'ЗАЩ',mid:'ПЗ',fw:'НАП',lw:'ЛВ',lb:'ЛЗ',rb:'ПЗ',dm:'ОП',am:'АП'})[id] || '—';
}

function chosenLeague() {
  return selectableLeagues.find(league => league.id === selectedLeagueId) || selectableLeagues[0];
}

function realLeagueOptions() {
  return selectableLeagues.filter(league => league.countryId === regionId);
}

function clubList() {
  const league = chosenLeague();
  const teams = league ? getClubs(league.id) : getInitialClubs();
  const normalize = value => String(value || '').normalize('NFD').replace(/\p{Mark}/gu,'').toLocaleLowerCase('ru');
  const query = normalize(clubQuery).trim();
  return [...teams].sort((a,b) => a.name.localeCompare(b.name,'ru')).filter((team) =>
    [team.name, team.city, team.sourceName].some(value => normalize(value).includes(query)));
}

function renderClubList() {
  const results = app.querySelector('[data-club-list]');
  const detail = app.querySelector('[data-club-detail]');
  if (!results || !detail) return;
  const teams = clubList();
  if (!teams.some(team => team.id === focusedClubId)) focusedClubId = teams[0]?.id;
  results.innerHTML = teams.length ? teams.map(team => `<button class="club-picker ${focusedClubId === team.id ? 'chosen' : ''}" data-action="view-club:${team.id}" aria-pressed="${focusedClubId === team.id}">${badge(team.id)}<span><strong>${safe(team.name)}</strong><small>${safe(team.city || '')}</small></span><b>${team.strength}</b></button>`).join('') : empty('По этому запросу клубы не найдены.');
  const team = focusedClubId ? club(focusedClubId) : null;
  if (!team) {
    detail.innerHTML = empty('Выбери клуб, чтобы посмотреть условия.');
    return;
  }
  const competitor = getCompetitor(team.id,draft.position);
  const role = getStartingRole(team.id,draft.position);
  const expected = /основ/iu.test(role) && !/борьба/iu.test(role) ? 'Вероятен старт' : /ротац/iu.test(role) ? 'Выходы со скамейки' : 'Минуты нужно заработать';
  const league = chosenLeague();
  const source = team.rosterSources?.[competitor?.sourceIndex] || team.rosterSource || league?.rosterSource || league?.source;
  const sourceUrl = typeof source === 'string' && /^https:\/\//.test(source) ? source : source?.url;
  const squad = team.roster || [];
  const rosterDate = source?.date || team.rosterDate || league?.rosterDate || team.dataDate || league?.season || '';
  const previewSquad = competitor ? [competitor,...squad.filter(person => person.id !== competitor.id)] : squad;
  detail.innerHTML = `<div class="club-feature" style="--club-color:${team.color}">${badge(team.id,'large')}<div><span class="kicker">${safe(league?.name || 'Северная лига')}</span><h2>${safe(team.name)}</h2><p>${safe(team.city || '')} · ${safe(team.formation || '')}</p></div></div>
    <div class="club-signing"><div><span class="kicker">ТВОЯ РОЛЬ</span><strong>${safe(role)}</strong><small>${expected} · контракт на 2 сезона</small></div>
    <div><span class="kicker">КОНКУРЕНТ НА ПОЗИЦИИ</span><strong>${competitor?.name ? safe(competitor.name) : 'Данных пока нет'}</strong><small>${safe(POSITIONS.find(p => p.id === draft.position).name)}${competitor?.level ? ' · '+competitor.level+'/100' : ''}${team.rosterSources ? ' · игровая роль' : ''}</small></div></div>
    <div class="squad-preview"><div class="section-title"><h3>Состав</h3><span>${safe(rosterDate)}</span></div>
    ${previewSquad.length ? `<ul>${previewSquad.slice(0,9).map(person => `<li><span>${rosterPosition(person.position)}</span><strong>${safe(person.name)}</strong></li>`).join('')}</ul>` : empty('Проверенный состав пока недоступен.')}
    <p>${squad.length ? safe(team.rosterCoverage || 'Проверенная часть состава') : 'Имена футболистов не подтверждены.'}${sourceUrl ? ` · <a href="${safe(sourceUrl)}" target="_blank" rel="noopener noreferrer">Источник состава</a>` : ''}</p>
    </div>${button('Подписать контракт','choose:'+team.id,'primary','check')}`;
}

function clubChoice() {
  const regionOptions = [...new Set(selectableLeagues.map(item => item.countryId))];
  return layout(`<button class="text-btn back-btn" data-action="nav:create">${icon('back',17)} Мой футболист</button>
      <div class="page-heading"><span class="kicker">СОЗДАНИЕ КАРЬЕРЫ</span><h1>Первый контракт</h1><p>Выбери чемпионат и узнай, с кем предстоит бороться за место.</p></div>
      <div class="club-filters card">
        <label class="form-label">Страна начала карьеры<select data-select="region">${regionOptions.map(id => `<option value="${safe(id)}" ${id === regionId ? 'selected' : ''}>${safe(nationName(id))}</option>`).join('')}</select></label>
        <label class="form-label">Лига<select data-select="league">${realLeagueOptions().map(league => `<option value="${safe(league.id)}" ${league.id === selectedLeagueId ? 'selected' : ''}>${safe(league.name)}${(league.season || league.seasonLabel) ? ' · '+safe(league.season || league.seasonLabel) : ''}</option>`).join('')}</select></label>
        <label class="form-label">Поиск клуба<input type="search" data-club-search value="${safe(clubQuery)}" placeholder="Название или город"></label>
      </div>
      <div class="club-browser"><div class="card club-list" data-club-list></div><article class="card club-detail" data-club-detail></article></div>`, 'clubs','Новая карьера');
}

function matchup(home, away, score, mode = '') {
  return `<div class="matchup ${mode}"><div>${badge(home,'large')}<strong>${club(home).name}</strong></div><span class="fixture-score">${score}</span><div>${badge(away,'large')}<strong>${club(away).name}</strong></div></div>`;
}

function standings(rows, compact = false) {
  return `<div class="table-wrap"><table class="standings"><thead><tr><th scope="col">#</th><th scope="col">Клуб</th><th scope="col">И</th>${compact ? '' : '<th scope="col">В</th><th scope="col">Н</th><th scope="col">П</th><th scope="col">ЗМ</th><th scope="col">ПМ</th><th scope="col">РМ</th>'}<th scope="col">О</th>${compact ? '' : '<th scope="col">Форма</th>'}</tr></thead>
  <tbody>${rows.map((row,index) => `<tr class="${row.clubId === career.clubId ? 'own-row' : ''}"><td>${index + 1}</td><th scope="row">${badge(row.clubId,'small')} ${club(row.clubId).name}</th><td>${row.played}</td>${compact ? '' : `<td>${row.won}</td><td>${row.drawn}</td><td>${row.lost}</td><td>${row.gf}</td><td>${row.ga}</td><td>${row.gd > 0 ? '+' : ''}${row.gd}</td>`}<td class="points">${row.points}</td>${compact ? '' : `<td><div class="form-line">${row.form.map((value) => `<span class="form-dot form-${value}" title="${{W:'Победа',D:'Ничья',L:'Поражение'}[value]}">${{W:'В',D:'Н',L:'П'}[value]}</span>`).join('') || '—'}</div></td>`}</tr>`).join('')}</tbody></table></div>`;
}

function preparation() {
  const chosen = career.preparation?.id;
  return `<section class="prep-section">${headline('Подготовка к туру')}<div class="training-grid">${TRAININGS.map((exercise) => `<button class="card training ${chosen === exercise.id ? 'chosen' : ''}" data-action="train:${exercise.id}" ${chosen || career.activeMatch ? 'disabled' : ''}><span class="feature-icon">${icon(trainingIcons[exercise.id])}</span><span><strong>${exercise.name}</strong><small>${exercise.description}</small></span>${chosen === exercise.id ? icon('check',17) : ''}</button>`).join('')}</div></section>`;
}

function dashboard() {
  const f = getNextFixture(career);
  const coach = getDecision(career);
  const currentClub = club(career.clubId);
  const table = getTable(career);
  const last = reportLatest();
  const season = getSeasonStats(career);
  const turningPoint = last?.actions?.find(item => item.delta > 0) || last?.actions?.[0];
  return layout(`<div class="page-heading dashboard-heading"><div><span class="kicker">${leagueName().toUpperCase()} · СЕЗОН ${seasonLabel()}</span><h1>Моя карьера</h1></div><div class="round-label">${icon('calendar',19)} ${f ? 'Тур '+(career.round+1)+' из '+career.schedule.length : 'Сезон завершён'}</div></div>
    ${f ? `<section class="hero career-hero"><div class="hero-content"><span class="eyebrow"><i></i> БЛИЖАЙШИЙ МАТЧ · ${fixtureDate(f).toUpperCase()}</span>
    ${matchup(f.homeId,f.awayId,'—','hero-matchup')}<div class="hero-actions">${button(career.activeMatch ? 'Продолжить матч' : 'В раздевалку',career.activeMatch ? 'play' : 'nav:dressing','primary','play')}<span>${career.activeMatch ? Math.floor(career.activeMatch.minute)+'′ · Матч в игре' : labelRole(coach.role)}</span></div></div></section>` :
    `<section class="hero career-hero"><div class="hero-content"><span class="eyebrow"><i></i> ИТОГИ СЕЗОНА ${seasonLabel()}</span><h2>Чемпион — «${club(table[0].clubId).name}»</h2><p>«${currentClub.name}» занял ${table.findIndex(({clubId}) => clubId === career.clubId)+1}-е место.</p>${button('Начать новый сезон','season')}</div></section>`}
    <div class="dashboard-grid"><div>
      ${f ? `<section class="card coach-card"><div class="coach-header"><span class="feature-icon">${icon('player')}</span><div><span class="kicker">РЕШЕНИЕ ТРЕНЕРА</span><h2>${currentClub.coach}</h2></div>${tag(labelRole(coach.role))}</div><p>${safe(coach.reason)}</p><div class="coach-meta"><span>Доверие <strong>${Math.round(career.coachTrust ?? 50)}</strong></span><span>Схема <strong>${currentClub.formation}</strong></span><span>Конкурент <strong>${safe(coach.competitor?.name || 'Состав уточняется')}${coach.competitor?.level ? ' · '+coach.competitor.level : ''}</strong></span></div></section>` : ''}
      ${f && !career.activeMatch ? preparation() : ''}
      ${f && !career.tutorialCompleted && !career.activeMatch ? `<section class="card latest-card"><div><span class="kicker">ТРЕНИРОВОЧНОЕ ПОЛЕ</span><h2>Освой управление</h2><p>Движение, передача и удар за несколько минут.</p></div>${button('Тренировка','practice','secondary','play')}</section>` : ''}
      ${last ? `<section class="card latest-card"><div><span class="kicker">ПОСЛЕДНИЙ МАТЧ</span><h2>${club(last.homeId).name} ${last.homeScore}:${last.awayScore} ${club(last.awayId).name}</h2><p>${last.minutes} мин. · Оценка ${last.minutes ? number(last.rating) : '—'}</p>${turningPoint ? `<p class="latest-action">${Math.floor(turningPoint.minute)}′ · ${safe(turningPoint.text || turningPoint.label)}</p>` : ''}</div>${button('Отчёт','latest','secondary')}</section>` : ''}
    </div><aside class="dashboard-aside">
      <section class="card compact-profile"><div class="profile-top"><img src="${avatar(career.player.appearance)}" alt=""><div><span class="kicker">МОЙ ФУТБОЛИСТ</span><h2>${safe(career.player.name)}</h2><p>${userPos().name} · ${career.player.age} лет</p></div></div>
      <div class="metric-bars"><div><span>Форма <b>${Math.round(career.form)}</b></span><progress max="100" value="${career.form}"></progress></div><div><span>Усталость <b>${Math.round(career.fatigue)}</b></span><progress class="fatigue" max="100" value="${career.fatigue}"></progress></div></div>
      <div class="mini-stats"><span><b>${season.appearances}</b>Матчи</span><span><b>${season.goals}</b>Голы</span><span><b>${season.assists}</b>Ассисты</span></div></section>
      <section class="card compact-table">${headline('Таблица','Чемпионат','nav:trophy')}${standings(table,true)}</section>
    </aside></div>`, 'home', 'Карьера');
}

function dressingRoom() {
  const match = getNextFixture(career);
  if (!match) return dashboard();
  const decision = getDecision(career);
  const own = club(career.clubId);
  const opposite = club(match.homeId === career.clubId ? match.awayId : match.homeId);
  const objective = getTacticalObjective(career, match);
  return layout(`<button class="text-btn back-btn" data-action="nav:home">${icon('back',17)} К карьере</button>
    <div class="page-heading"><span class="kicker">${leagueName().toUpperCase()} · ТУР ${career.round+1}</span><h1>Раздевалка</h1></div>
    <section class="dressing-stage" style="--club-color:${own.color}"><div><span class="eyebrow"><i></i>${fixtureDate(match).toUpperCase()} · ${match.homeId === career.clubId ? 'ДОМА' : 'В ГОСТЯХ'}</span>
    ${matchup(match.homeId,match.awayId,'—','hero-matchup')}
    ${button(career.activeMatch ? 'Продолжить матч' : 'Выйти на поле','play','primary','play')}
    ${!career.activeMatch && !career.tutorialCompleted ? button('Тренировка управления','practice','outline-light','') : ''}</div>
    <img src="${avatar(career.player.appearance)}" alt=""></section>
    <div class="dressing-grid"><section class="card panel"><div class="section-title"><h2>План на матч</h2>${tag(labelRole(decision.role))}</div>
    <div class="brief-callout"><span class="feature-icon">${icon('target')}</span><div><h3>${safe(objective?.title || 'Играй по позиции')}</h3><p>${safe(objective?.description || decision.reason)}</p></div></div>
    <p>${safe(decision.reason)}</p>
    <div class="coach-meta"><span>${safe(own.formation)}</span><span>${safe(decision.competitor?.name || 'Состав уточняется')}</span>${decision.role === 'bench' && decision.entryMinute < 90 ? `<span>Выход около ${decision.entryMinute}′</span>` : ''}</div></section>
    <section class="card panel"><h2>Соперник</h2><div class="club-option-title">${badge(opposite.id)}<strong>${safe(opposite.name)}</strong></div><p>${safe(opposite.style)} · ${safe(opposite.formation)}</p><p>Сила команды ${opposite.strength}/100.</p></section></div>`, 'dressing','Раздевалка');
}

function statStrip(stats) {
  return `<div class="stat-strip">${[['Матчи',stats.appearances],['Минуты',stats.minutes],['Голы',stats.goals],['Ассисты',stats.assists],['Средняя оценка',stats.appearances ? number(stats.rating) : '—']].map(([label,value]) => `<div><strong>${value}</strong><span>${label}</span></div>`).join('')}</div>`;
}

function playerPage() {
  const player = career.player;
  return layout(`<div class="page-heading"><span class="kicker">ПРОФИЛЬ ИГРОКА</span><h1>Мой футболист</h1></div>
    <section class="card player-card"><img src="${avatar(player.appearance)}" alt=""><div><span class="kicker">${userPos().name}</span><h2>${safe(player.name)}</h2><p>${safe(player.country)} · ${player.age} лет · ${player.foot === 'left' ? 'Левая' : 'Правая'} нога</p><div class="player-club">${badge(career.clubId,'small')} «${club(career.clubId).name}»</div></div></section>
    <div class="dashboard-grid"><div><section class="card panel"><h2>Сезон ${seasonLabel()}</h2>${statStrip(getSeasonStats(career))}</section>
    <section class="card panel"><h2>Вся карьера</h2>${statStrip(getCareerStats(career))}
    <div class="list">${getClubStats(career).map((row) => `<div class="list-row">${badge(row.clubId,'small')} <strong>${club(row.clubId).name}</strong><span>${row.appearances} мат. · ${row.goals} гол. · ${row.assists} асс.</span></div>`).join('')}</div></section>
    <section class="card panel"><h2>События карьеры</h2>${career.milestones.length ? `<div class="list">${[...career.milestones].reverse().map((item) => `<div class="list-row"><span class="feature-icon">${icon('bolt',15)}</span><div><strong>${safe(item.name)}</strong><p>${safe(item.description)}</p></div><span>${item.season}</span></div>`).join('')}</div>` : empty('Здесь появятся дебют и другие события карьеры.')}</section></div>
    <aside><section class="card panel"><h2>Навыки</h2><div class="metric-bars">${Object.entries(SKILLS).map(([id,label]) => `<div><span>${label}<b>${number(player.skills[id])}</b></span><progress max="100" value="${player.skills[id]}"></progress></div>`).join('')}</div></section>
    <section class="card panel"><h2>Контракт</h2><p>«${club(career.contract.clubId).name}» · До конца сезона ${career.contract.endSeason}</p><p>${number(career.contract.wage)} кр. в неделю</p>${career.loan ? '<p>Текущий сезон проводишь в аренде.</p>' : ''}</section></aside></div>`, 'player','Мой игрок');
}

function calendarPage() {
  return layout(`<div class="page-heading"><span class="kicker">СЕЗОН ${seasonLabel()}</span><h1>Календарь</h1><p>${leagueName()} · ${career.schedule.length} туров. Каждый клуб играет дома и на выезде.</p></div>
    <div class="calendar-rounds">${career.schedule.map((fixtures,round) => `<section class="card panel calendar-round ${round === career.round ? 'current-round' : ''}"><div class="section-title"><h2>Тур ${round+1}</h2><span>${fixtureDate(fixtures[0])}</span></div>${fixtures.map((fixture) => {
      const rep = career.reports.find(({fixtureId}) => fixtureId === fixture.id);
      const own = [fixture.homeId,fixture.awayId].includes(career.clubId);
      const row = `<span>${badge(fixture.homeId,'small')}${club(fixture.homeId).name}</span><strong>${fixture.result ? fixture.result.homeScore+' : '+fixture.result.awayScore : '—'}</strong><span>${badge(fixture.awayId,'small')}${club(fixture.awayId).name}</span>`;
      return rep ? `<button class="calendar-row own-fixture" data-action="report:${fixture.id}">${row}</button>` : `<div class="calendar-row ${own ? 'own-fixture' : ''}">${row}</div>`;
    }).join('')}</section>`).join('')}</div>`, 'calendar','Календарь');
}

function archivedReports(year) {
  const matchIds = new Set(year.fixtures.map(fixture => fixture.id));
  const reports = career.reports.filter(report => matchIds.has(report.fixtureId));
  if (!reports.length) return '';
  return `<div class="archive-matches"><h3>Мои матчи</h3>${reports.map(report => `<button class="calendar-row own-fixture" data-action="report:${report.fixtureId}"><span>${badge(report.homeId,'small')}${club(report.homeId).name}</span><strong>${report.homeScore} : ${report.awayScore}</strong><span>${badge(report.awayId,'small')}${club(report.awayId).name}</span></button>`).join('')}</div>`;
}

function championsPage() {
  const leaders = getLeaders(career);
  const leaderboard = (category) => category.length ? `<ol class="leaders">${category.slice(0,8).map((item) => `<li>${badge(item.clubId,'small')}<span>${safe(item.name)}</span><strong>${item.total}</strong></li>`).join('')}</ol>` : empty('Появятся после первого тура.');
  return layout(`<div class="page-heading"><span class="kicker">СЕЗОН ${seasonLabel()}</span><h1>${leagueName()}</h1></div>
    <div class="dashboard-grid"><div><section class="card panel"><h2>Турнирная таблица</h2>${standings(getTable(career))}</section>
    <section class="card panel"><h2>История сезонов</h2>${career.history.length ? `<div class="list">${career.history.map((year) => `<details class="year"><summary>${year.season} · Чемпион «${club(year.winnerId).name}»</summary>${standings(year.table,true)}${statStrip(year.stats)}${archivedReports(year)}</details>`).join('')}</div>` : empty('Итоговая таблица появится после завершения сезона.')}</section></div>
    <aside><section class="card panel"><h2>Бомбардиры</h2>${leaderboard(leaders.scorers)}</section><section class="card panel"><h2>Ассистенты</h2>${leaderboard(leaders.assists)}</section></aside></div>`, 'trophy','Чемпионат');
}

function offersPage() {
  const offers = getOffers(career);
  const offerNames = { transfer:'Трансфер',loan:'Аренда',renewal:'Продление' };
  const enabled = canRequestLoan(career);
  return layout(`<div class="page-heading"><span class="kicker">КАРЬЕРНЫЕ РЕШЕНИЯ</span><h1>Предложения</h1><p>Сравни игровую роль, конкуренцию и условия контракта.</p></div>
    <section class="offer-intro card panel"><div><h2>Текущий контракт</h2><p>«${club(career.contract.clubId).name}» · До конца ${career.contract.endSeason} года · ${number(career.contract.wage)} кр. в неделю</p></div>${enabled ? button('Запросить аренду','loan','secondary') : career.loanRequestedRound !== null ? tag('Запрос отправлен') : ''}</section>
    <div class="club-choices">${offers.map((offer) => `<article class="card club-option"><div class="club-option-title">${badge(offer.clubId,'large')}<div><span class="kicker">${offerNames[offer.type]}</span><h2>${club(offer.clubId).name}</h2></div></div>
    <p class="offer-reason">${safe(offer.reason)}</p><div class="club-details"><div><span>Роль</span><strong>${safe(offer.role)}</strong></div><div><span>Конкурент</span><strong>${safe(offer.competitor?.name || 'Состав уточняется')}${offer.competitor?.level ? ' · '+offer.competitor.level : ''}</strong></div><div><span>Срок</span><strong>До конца ${offer.endSeason} г.</strong></div><div><span>Условия</span><strong>${number(offer.wage)} кр. в неделю</strong></div></div>
    ${button('Принять предложение','accept:'+offer.id,'primary','check')}</article>`).join('')}</div>${offers.length ? '' : `<section class="card panel">${empty(career.activeMatch ? 'Предложения доступны после финального свистка.' : 'Сейчас открытых предложений нет. Клубы следят за выступлениями в чемпионате.')}</section>`}`, 'offers','Предложения');
}

function reportPage() {
  const r = selectedReport || reportLatest();
  if (!r) return dashboard();
  const descriptions = r.actions?.length ? r.actions : (r.events || []).slice(-4).reverse();
  const goalRows = r.goalsLedger || r.goalEvents || career.schedule.flat().find(fixture => fixture.id === r.fixtureId)?.result?.goals || career.history.flatMap(season => season.fixtures).find(fixture => fixture.id === r.fixtureId)?.result?.goals || [];
  const displayDelta = value => (value > 0 ? '+' : '') + number(value);
  return layout(`<button class="text-btn back-btn" data-action="close-report">${icon('back',17)} К карьере</button>
    <div class="page-heading"><span class="kicker">СЕЗОН ${safe(getSeasonLabel({season:r.season,leagueId:r.leagueId || career.leagueId}))} · ТУР ${r.round+1}</span><h1>Отчёт о матче</h1></div>
    <div class="card report-score">${matchup(r.homeId,r.awayId,r.homeScore+' : '+r.awayScore)}<span class="tag">МАТЧ ЗАВЕРШЁН</span></div>
    <section class="card panel"><div class="section-title"><h2>${safe(career.player.name)}</h2>${tag(r.minutes ? 'Оценка '+number(r.rating) : 'Не выходил на поле','rating-tag')}</div>
    ${statStrip({appearances:r.minutes > 0 ? 1 : 0, minutes:r.minutes, goals:r.goals, assists:r.assists, rating:r.rating})}</section>
    <section class="card panel"><h2>Решающие действия</h2>${descriptions.length ? `<div class="list">${descriptions.slice(0,7).map((item) => `<div class="list-row"><strong>${Math.floor(item.minute)}′</strong><span>${safe(item.text || item.label)}</span>${item.delta ? `<b class="${item.delta < 0 ? 'negative' : 'positive'}">${item.delta > 0 ? '+' : ''}${number(item.delta)}</b>` : ''}</div>`).join('')}</div>` : empty('В этом матче оценённых действий не было.')}</section>
    ${goalRows.length ? `<section class="card panel"><h2>Голы и передачи</h2><div class="list">${goalRows.map(goal => `<div class="list-row goal-row"><strong>${goal.minute}′</strong>${badge(goal.clubId,'small')}<span>${safe(goal.scorerName)}${goal.assistName ? ' · пас '+safe(goal.assistName) : ''}</span></div>`).join('')}</div></section>` : ''}
    ${r.objective ? `<section class="card panel"><div class="section-title"><h2>Задание тренера</h2>${tag(r.objective.completed ? 'Выполнено' : r.minutes ? 'Не выполнено' : 'Без игрового времени')}</div><p>${safe(r.objective.description || r.objective.title)} ${r.objective.progress != null ? ` · ${r.objective.progress}/${r.objective.target}` : ''}</p>
    ${r.effects ? `<div class="effect-list"><span>Форма <b>${displayDelta(r.effects.form)}</b></span><span>Доверие <b>${displayDelta(r.effects.coachTrust)}</b></span><span>Усталость <b>${displayDelta(r.effects.fatigue)}</b></span><span>Доход <b>${displayDelta(r.effects.wage)} кр.</b></span></div>` : ''}</section>` : ''}
    ${button('Продолжить карьеру','close-report')}`, 'report','Отчёт');
}

function openMatch(match) {
  const ownsHome = match.clubId === match.home.id;
  const clubs = {own:club(match.clubId) || (ownsHome ? match.home : match.away),opp:club(ownsHome ? match.away.id : match.home.id) || (ownsHome ? match.away : match.home)};
  app.innerHTML = '<div id="match-root"></div>';
  matchViewCleanup = mountMatchView(app.querySelector('#match-root'), {
    match, clubs, player:career.player, leagueName: currentLeague()?.name,
    onCheckpoint: () => { if (career.activeMatch === match) saveCareer(career); },
    onComplete: () => { selectedReport = finishMatch(career, match); },
    onFinish: () => {
      selectedReport = finishMatch(career, match) || reportLatest();
      navigate('report');
    },
    onExit: () => navigate(getPendingReport(career) ? 'report' : 'home'),
  });
}

function openPractice() {
  const match = createPractice({player:career.player, home:club(career.clubId)});
  app.innerHTML = '<div id="match-root"></div>';
  matchViewCleanup = mountMatchView(app.querySelector('#match-root'), {
    match, clubs: {own:match.home,opp:match.away}, player:career.player,
    onFinish: () => {
      completeTutorial(career);
      navigate(practiceReturn, 'Тренировка завершена.');
    },
    onExit: () => navigate(practiceReturn),
  });
}

function exportSave() {
  const url = URL.createObjectURL(new Blob([encodeCareer(career)], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'vtoroy-taym-career.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importSave(file) {
  if (!file) return;
  let imported;
  try {
    if (file.size > 5_000_000) throw new Error('Файл сохранения слишком большой.');
    imported = decodeCareer(await file.text());
  } catch (error) {
    navigate('landing', error.message || 'Не удалось прочитать сохранение.');
    return;
  }
  const apply = () => {
    try {
      saveCareer(imported);
      career = imported;
      selectedReport = getPendingReport(imported);
      navigate('landing', 'Карьера импортирована.');
    } catch {
      navigate('landing', 'Браузер не смог записать сохранение.');
    }
  };
  if (career) confirmAction('Заменить текущую карьеру?', 'Импортированная карьера заменит сохранение в этом браузере.', 'Заменить', apply);
  else apply();
}

function syncDescriptions(form) {
  form.querySelector('[data-description="position"]').textContent = POSITIONS.find(({id}) => id === form.elements.position.value).description;
  form.querySelector('[data-description="profile"]').textContent = PROFILES.find(({id}) => id === form.elements.profile.value).description;
}

function render() {
  matchViewCleanup?.();
  matchViewCleanup = undefined;
  if (screen === 'practice') {
    openPractice();
    return;
  }
  if (screen === 'match') {
    openMatch(career.activeMatch);
    return;
  }
  const views = {landing,create:creator,clubs:clubChoice,home:dashboard,player:playerPage,calendar:calendarPage,trophy:championsPage,offers:offersPage,report:reportPage,dressing:dressingRoom,data:dataPage};
  app.innerHTML = views[screen]();
  const form = app.querySelector('#creator');
  if (form) syncDescriptions(form);
  if (screen === 'clubs') renderClubList();
}

function navigate(page, nextNotice = '') {
  screen = page;
  notice = nextNotice;
  render();
  window.scrollTo(0,0);
}

function confirmAction(title, text, label, action) {
  dialog.innerHTML = `<form method="dialog"><h2>${title}</h2><p>${text}</p><div class="dialog-actions"><button class="btn secondary" value="cancel" autofocus>Отмена</button><button class="btn primary" value="confirm">${label}</button></div></form>`;
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'confirm') action();
  }, {once:true});
  dialog.returnValue = 'cancel';
  dialog.showModal();
}

app.addEventListener('change', (event) => {
  const form = event.target.closest('#creator');
  if (form) syncDescriptions(form);
  if (event.target.id === 'career-import') importSave(event.target.files[0]);
  if (event.target.dataset.select === 'region') {
    regionId = event.target.value;
    selectedLeagueId = realLeagueOptions()[0]?.id;
    focusedClubId = null;
    clubQuery = '';
    render();
  }
  if (event.target.dataset.select === 'league') {
    selectedLeagueId = event.target.value;
    focusedClubId = null;
    clubQuery = '';
    render();
  }
});

app.addEventListener('input', (event) => {
  if (event.target.name === 'name' && event.target.closest('#creator')) draft.name = event.target.value;
  if (event.target.matches('[data-club-search]')) {
    clubQuery = event.target.value;
    renderClubList();
  }
});

app.addEventListener('submit', (event) => {
  if (event.target.id !== 'creator') return;
  event.preventDefault();
  draft = Object.fromEntries(new FormData(event.target));
  draft.country = countries.find(item => item.id === draft.countryId)?.name || 'Россия';
  navigate('clubs');
});

app.addEventListener('click', (event) => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const [action, ...args] = control.dataset.action.split(':');
  const id = args.join(':');
  switch (action) {
    case 'nav':
      if (screen === 'report' && id !== 'landing') acknowledgeReport(career);
      navigate(id);
      break;
    case 'new':
      if (career) {
        confirmAction('Начать новую карьеру?', 'Новый контракт заменит текущее сохранение.', 'К созданию игрока', () => navigate('create'));
      } else {
        navigate('create');
      }
      break;
    case 'delete':
      confirmAction('Удалить карьеру?', 'Матчи, история и прогресс игрока будут удалены из этого браузера.', 'Удалить карьеру', () => {
        deleteCareer();
        career = null;
        navigate('landing');
      });
      break;
    case 'continue':
      selectedReport = getPendingReport(career);
      navigate(career.activeMatch ? 'match' : selectedReport ? 'report' : 'home');
      break;
    case 'import':
      app.querySelector('#career-import').click();
      break;
    case 'export':
      exportSave();
      break;
    case 'view-club':
      focusedClubId = id;
      renderClubList();
      if (window.matchMedia('(max-width: 700px)').matches) app.querySelector('[data-club-detail]').scrollIntoView({block:'start'});
      break;
    case 'practice':
      practiceReturn = screen === 'dressing' ? 'dressing' : 'home';
      navigate('practice');
      break;
    case 'close-report':
      acknowledgeReport(career);
      navigate('home');
      break;
    case 'choose':
      career = createCareer({...draft,leagueId:chosenLeague()?.id,clubId:id});
      navigate('home');
      break;
    case 'play':
      if (career.activeMatch || startMatch(career)) navigate('match');
      break;
    case 'train':
      if (train(career,id)) navigate('home', 'Подготовка сохранена: '+TRAININGS.find((item) => item.id === id).name.toLowerCase()+'.');
      break;
    case 'latest':
    case 'report':
      selectedReport = id ? career.reports.find(({fixtureId}) => fixtureId === id) : reportLatest();
      navigate('report');
      break;
    case 'loan':
      if (requestLoan(career)) navigate('offers', 'Запрос на аренду отправлен.');
      break;
    case 'accept': {
      const offer = getOffers(career).find((item) => item.id === id);
      if (offer) confirmAction('Принять предложение?', `Клуб «${club(offer.clubId).name}» · ${offer.role} · До конца ${offer.endSeason} года.`, 'Подписать контракт', () => {
        if (acceptOffer(career,id)) navigate('home', 'Контракт подписан. История выступлений сохранена.');
      });
      break;
    }
    case 'season':
      if (startNextSeason(career)) navigate('home', 'Начался сезон '+career.season+'.');
      break;
  }
});

render();
