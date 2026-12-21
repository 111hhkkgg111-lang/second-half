import {
  getCareerClub, getFixture, getCareerCalendar, getNextWeek, getInitialContract, getNationalStats, getTransferWindow, needsNewContract, CATALOG_COUNTRIES, CATALOG_LEAGUES, POSITIONS, PROFILES, TRAININGS, SKILLS,
  createCareer, loadCareer, saveCareer, getLeague, getSeasonLabel, getClubs, getTacticalObjective,
  getPendingReport, acknowledgeReport, completeTutorial, encodeCareer, decodeCareer,
  deleteCareer, getInitialClubs, getStartingRole, getCompetitor, getNextFixture, getDecision, getDressingLineup, getFixtureOutlook, getReportMoments,
  getTable, getLeaders, getSeasonStats, getCareerStats, getClubStats, startMatch, finishMatch,
  train, getOffers, acceptOffer, canRequestLoan, requestLoan, startNextSeason, getMedicalStatus, chooseRecovery, getCareerProspects,
} from './career.js';
import { createQuickMatch, createPractice, choosePracticeStep, PRACTICE_STAGES } from './match.js';
import {
  ensureEconomy, getContractTerms, contractBonuses, getLifeOptions, getPurchaseQuote, purchaseLife, equipBoots,
  finishLesson, setSavingsGoal, getNegotiation, openNegotiation, negotiatedOffer,
} from './economy.js';
import {
  getSocialUnread, getComposer, publishPost, reactToPost, replyToMessage, decideSponsor,
  publishSponsorPost, toggleSocialNotifications, markSocialRead, commentOnPost,
} from './social.js';
import { mountMatchView } from './pitch-view.js';
import { athlete } from './athlete-editor.js';
import { openSlots, backupCurrent } from './slots.js';
import { phonePage, phoneAction, money } from './phone.js';
import * as matchAudio from './match-audio.js';
import * as worldCareer from './career.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#confirm');
const VERSION = '3.0.0-alpha.2';
const club = id => getCareerClub(id, ['create','clubs','landing','quick','data'].includes(screen) ? undefined : career);
const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const number = (value) => nf.format(value);

const safe = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const icons = {
  home:'M3 10 12 3l9 7v10H3z M9 20v-6h6v6', player:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8v-2a7 5 0 0 1 14 0v2', calendar:'M4 6h16v15H4z M4 10h16 M8 3v5m8-5v5 M8 14h2m4 0h2m-8 4h2', trophy:'M8 4h8v8a4 4 0 0 1-8 0z M8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 4v4m-4 0h8', offers:'M3 8h17m-4-4 4 4-4 4m5 4H4m4-4-4 4 4 4', exit:'M10 4H4v16h6m4-13 5 5-5 5m-6-5h11', forward:'M4 12h15m-6-6 6 6-6 6', play:'M9 5l11 7-11 7z', back:'M20 12H5m6-6-6 6 6 6', bolt:'M13 2 4 14h7l-1 8 10-12h-8z', sun:'M12 5V2m0 20v-3M5 12H2m20 0h-3M7 7 5 5m14 14-2-2M7 17l-2 2M19 5l-2 2m0 5a5 5 0 1 1-10 0 5 5 0 0 1 10 0z', boot:'M5 5h8l1 7 6 3a2 2 0 0 1 0 4H4v-4z M7 19v2m6-2v2m6-2v2', target:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zm-5 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0zm-4 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z', check:'m5 12 5 5 9-10', dot:'M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0z', pitch:'M3 5h18v14H3zm9 0v14m0-4a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 9h3v6H3m18-6h-3v6h3',
};
icons.life = 'M3 6h17v14H3z M3 6l14-3v3m3 5h-6v5h6m-4-2h1';
icons.social = 'M3 4h18v13H9l-5 4v-4H3z M7 9h10m-10 4h7';
function icon(name, size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
}
const brand = `<span class="brand"><img src="./assets/mark.svg" alt="" width="44" height="44"><span>ВТОРОЙ<br>ТАЙМ<span class="brand-period">.</span></span></span>`;
icons.team='M5 4 9 2c0 3 6 3 6 0l4 2 3 5-4 2v10H6V11L2 9Z M8 13h8';
icons.phone='M6 4Q6 2 8 2H16Q18 2 18 4V20Q18 22 16 22H8Q6 22 6 20Z M10 5h4 M11 19h2';
const nav = [['home','Главная'],['player','Футболист'],['team','Клуб'],['trophy','Мир футбола'],['phone','Телефон'],['life','Моя жизнь']];
const trainingIcons = { rest:'sun', tech:'target', weakFoot:'boot', fitness:'bolt', crosses:'target', 'coach-talk':'social' };
const legacyCountries = ['Аргентина','Армения','Бразилия','Грузия','Казахстан','Португалия','Сербия','Хорватия'];
const countries = [...CATALOG_COUNTRIES, ...legacyCountries.map(name => ({id:name, name}))].filter((value,index,all) => all.findIndex(row => row.name === value.name) === index).sort((a,b) => a.name.localeCompare(b.name,'ru'));
const publishedLeagues = CATALOG_LEAGUES.filter(league => league.id !== 'northern');
const selectableLeagues = publishedLeagues.length ? publishedLeagues : CATALOG_LEAGUES;
const currentLeague = () => getLeague(career);
const leagueName = () => safe(currentLeague()?.name || 'Северная лига');
const seasonLabel = () => safe(getSeasonLabel(career));
const nationName = id => CATALOG_COUNTRIES.find(country => country.id === id)?.name || 'Вымышленная лига';
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'long', timeZone:'UTC' });
const monthFormat = new Intl.DateTimeFormat('ru-RU', { month:'long', year:'numeric', timeZone:'UTC' });
const fixtureDate = (fixture) => {
  const time = Date.parse(fixture?.date);
  return Number.isFinite(time) ? dateFormat.format(time) : '—';
};
const fixtureTitle = fixture => [fixture.competitionName || leagueName(), fixture.stage].filter(Boolean).join(' · ');
const labelRole = (role) => ({starter:'Стартовый состав', unavailable:'Вне заявки'})[role] || 'Запас';
const reportLatest = () => career?.reports.at(-1);
const userPos = () => POSITIONS.find(({id}) => id === career.player.position);
const badge = (id, variant = '') => `<span class="club-badge ${variant}" style="--club:${club(id).color};--kit:${club(id).secondary}" aria-label="${club(id).name}"><svg viewBox="0 0 48 53" aria-hidden="true"><path d="M4 5 24 1l20 4v19c0 12-10 21-20 27C14 45 4 36 4 24Z" fill="var(--club)" stroke="var(--kit)" stroke-width="2"/><path d="m9 30 30-13v8L11 37z" fill="var(--kit)" opacity=".34"/><path d="m14 11 10-3 10 3" fill="none" stroke="var(--kit)" stroke-width="1.5"/><text x="24" y="29" text-anchor="middle" fill="#fff" font-size="12" font-weight="850" font-family="system-ui">${club(id).short}</text></svg></span>`;
const button = (label, action, kind = 'primary', glyph = 'forward') => `<button class="btn ${kind}" data-action="${safe(action)}">${label}${glyph ? icon(glyph, 18) : ''}</button>`;
const tag = (value, variant = '') => `<span class="tag ${variant}">${value}</span>`;
const headline = (label, action, code) => `<div class="section-title"><h2>${label}</h2>${action ? `<button class="text-btn" data-action="${code}">${action} ${icon('forward',16)}</button>` : ''}</div>`;
const empty = (message) => `<p class="empty">${message}</p>`;
let career = loadCareer();
let screen = career && getPendingReport(career) ? 'report' : 'landing';
let draft = {name:'', countryId:countries.find(item => item.name === 'Россия')?.id, position:'rw', foot:'right', appearance:0, profile:'balanced',height:181,weight:74,build:'regular',number:17,birthDate:'2008-05-04',hair:0,hairColor:'#24212a',skin:'#c97e56',beard:0,bootColor:'#ff8728',path:'professional'};
let regionId = selectableLeagues[0]?.countryId;
let selectedLeagueId = selectableLeagues[0]?.id;
let clubQuery = '';
let focusedClubId;
let matchViewCleanup;
let selectedReport = career && getPendingReport(career);
let practiceReturn = 'dressing';
let negotiationId;
let socialTab = 'feed';
let calendarFilter = 'all';
let lifeTab = 'account';
let notice = '';
let matchMode = 'highlights';
let duration = 3;
let soloDrill = null;
const matchTypes = {
  highlights:['Моменты','Играй опасные эпизоды в атаке и защите. Между ними время ускоряется.','bolt'],
  full:['Полный матч','Игра за своего футболиста с выхода на поле до замены или свистка.','pitch'],
  auto:['Без пауз','Доверь игру автопилоту и возьми управление в любой момент.','play'],
  quick:['Симуляция','Сразу к результату. Игроки действуют самостоятельно.','forward'],
};
function modePicker(active) {
  if (active) return '';
  const timed = matchMode === 'full' || matchMode === 'auto';
  return `<section class="mode-picker" aria-label="Режим матча">
    <div class="mode-list">${Object.entries(matchTypes).map(([id,[label,,glyph]])=>`<button data-action="mode:${id}" aria-pressed="${matchMode===id}">${icon(glyph)}${label}</button>`).join('')}</div>
    <div class="mode-brief"><p>${matchTypes[matchMode][1]}</p>${timed?`<label>Время игры <select name="duration">${[3,5,8,12,20].map(t=>`<option value="${t}" ${duration===t?'selected':''}>${t} мин</option>`).join('')}</select></label>`:''}</div>
  </section>`;
}


function layout(body, page, subtitle = '') {
  const hasCareer = Boolean(career) && !['landing','create','clubs','data'].includes(page);
  const section = ({dressing:'team',training:'team',offers:'team',calendar:'trophy',social:'phone',report:'home'})[page] || page;
  const clubSection = [['team','Состав'],['dressing','Раздевалка'],['training','База'],['offers','Контракты']];
  const worldSection = [['trophy','Турниры'],['calendar','Календарь']];
  const sub = section === 'team' ? clubSection : section === 'trophy' ? worldSection : [];
  const unread = hasCareer ? getSocialUnread(career) : 0;
  const links = hasCareer ? nav.map(([id,text]) =>
    `<button data-action="nav:${id}" class="nav-link ${section===id?'selected':''}" ${section===id?'aria-current="page"':''}>${icon(id)}<span>${text}</span>${id==='phone'&&unread?`<b class="nav-count">${unread}</b>`:''}</button>`).join('') : '';
  return `<div class="shell v3 ${hasCareer ? 'has-career' : 'public-shell'} ${page==='landing'?'start-shell':''}">
   <div class="main">
     <header class="masthead">
      <button class="brand-button" data-action="nav:${hasCareer?'home':'landing'}" aria-label="Второй тайм, главная">${brand}</button>
      ${hasCareer?`<nav class="major-nav" aria-label="Разделы">${links}</nav><div class="mast-player">
        <button data-action="nav:player" aria-label="Мой профиль">${athlete(career.player,club(career.clubId),'head')}<span>${safe(career.player.gameName || career.player.name)}</span></button>
        <button data-action="nav:landing" aria-label="Главное меню">${icon('exit')}</button></div>`:
        `<span class="mast-title">${safe(subtitle)}</span><span class="mast-release">3.0 <i>ALPHA</i></span>`}
     </header>
     ${sub.length?`<nav class="section-rail" aria-label="Подразделы">${sub.filter(([id])=>id!=='dressing'||getNextFixture(career)).map(([id,title])=>`<button data-action="nav:${id}" ${page===id?'aria-current="page"':''}>${title}</button>`).join('')}</nav>`:''}
     <main class="content ${page}-page">${notice?`<div class="notice" role="status">${icon('check',18)} ${safe(notice)}</div>`:''}${body}</main>
     <footer class="footer"><span>ВТОРОЙ ТАЙМ · ${VERSION}</span>${hasCareer?'<button class="text-btn" data-action="saves">Сохранения</button>':''}<button class="text-btn" data-action="nav:data">Футбольные данные</button></footer>
     ${hasCareer?`<nav class="mobile-nav" aria-label="Разделы карьеры">${links}</nav>`:''}
   </div></div>`;
}

// All lights and lines in this illustration are local vectors. The team's
// colours and the current player's kit are resolved anew for every appearance.
function spotlight(player, team, crop='full') {
  return `<div class="spotlight" style="--jersey:${team.color||'#2460d2'}">
    <strong aria-hidden="true">${String(Number(player.number)||17).padStart(2,'0')}</strong>
    <svg viewBox="0 0 640 410" class="stadium-art" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g fill="#060d20"><path d="M0 113Q261 307 640 101V400H0Z"/><path d="M0 336L640 308V410H0Z" fill="#192d4b"/></g>
      <g stroke="#bce3ff" fill="none">${[0,12,34,41,90,104].map(y=>`<path opacity="${y===41?.7:.22}" stroke-width="${y===34?4:1}" transform="translate(0 ${y})" d="M-12 104 Q261 307 656 91"/>`).join('')}
      ${[20,28,52,60,68,76,84].map((y,i)=>`<path transform="translate(0 ${y})" opacity=".4" stroke-width="2" stroke-dasharray="${1+i%3} ${3+i}" d="M-12 104 Q261 307 656 91"/>`).join('')}</g>
      <path d="M0 317H640V410H0Z" fill="var(--jersey)" opacity=".27"/>
      <path d="M0 345L640 320M232 333L99 410 M350 331L556 376" fill="none" stroke="#77a8cb" stroke-width="1.3" opacity=".43"/>
      <g fill="#e2ffff" transform="translate(110 152) rotate(21)">
       ${Array.from({length:16},(_,i)=>`<rect x="${(i%8)*6}" y="${Math.floor(i/8)*6}" width="5" height="4"/>`).join('')}
      </g>
      <g fill="#d4ffff" transform="translate(463 171) rotate(-17)">
       ${Array.from({length:16},(_,i)=>`<rect x="${(i%8)*6}" y="${Math.floor(i/8)*6}" width="5" height="4"/>`).join('')}
      </g>
      <path fill="#d8fbff" d="M110 154L100 395H438L154 170ZM505 161L558 401H117L462 177Z" opacity=".07"/>
    </svg>
    ${athlete(player,team,crop)}</div>`;
}

function landing() {
  const f=career && getNextFixture(career);
  const team=career?club(career.clubId):{color:'#225ed7',secondary:'#d8ff58'};
  const stage = career && (career.activeMatch ? 'Матч в игре' : getPendingReport(career) ? 'Готов отчёт о матче' : f ? fixtureDate(f) : 'Сезон завершён');
  const player=career?.player||{name:'Алекс Волков',number:17,hair:2,beard:1,bootColor:'#ee742e',accessory:'tape'};
  const latest=career && reportLatest();
  const status=career && f && getDecision(career,f);
  const unread=career && getSocialUnread(career);
  return layout(`<section class="cover" style="--team:${team.color}">
   ${spotlight(player,team)}
   <div class="cover-content">
     <div class="eyebrow"><i></i>${career?safe(team.name)+' · '+seasonLabel():'СЕЗОН 2026 / 27'}</div>
     <h1>Второй<br>тайм<span>.</span></h1>
     ${career ? `<h2>${safe(player.gameName || player.name)}</h2><p>${status?labelRole(status.role)+' · ':''}Готовность ${Math.round(100-career.fatigue)}%</p>` : '<p>Карьера одного футболиста</p>'}
     <div class="kickoff-actions">${career?button('Продолжить','continue','primary','play'):''}${button('Попробовать матч','quick',career?'outline-light':'primary','play')}${button('Новая карьера','new','outline-light','')}</div>
   </div>
   <div class="cover-ribbon">
      ${career ? `<button data-action="continue"><span>${safe(stage)}${f?' · '+safe(fixtureTitle(f)):''}</span><b>${f?safe(club(f.homeId).name)+' — '+safe(club(f.awayId).name):'Итоги сезона'}</b></button>
      <button data-action="nav:phone"><span>Телефон</span><b>${unread?'Новые события · '+unread:'Открыть приложения'}</b></button>
      ${latest?`<button data-action="latest"><span>Последний матч</span><b>${safe(club(latest.homeId).short)} ${latest.homeScore} : ${latest.awayScore} ${safe(club(latest.awayId).short)}</b></button>`:''}`:
      `<div><span>Твой старт</span><b>Академия или основа</b></div><div><span>Клубный футбол</span><b>${publishedLeagues.length} дивизионов · ${publishedLeagues.reduce((n,l)=>n+getClubs(l.id).length,0)} клубов</b></div><div><span>11 × 11</span><b>Четыре режима матча</b></div>`}
   </div>
   </section>${saveTools()}`, 'landing', 'Футбольная карьера');
}

function dataPage() {
  const count = publishedLeagues.reduce((total, league) => total + getClubs(league.id).length, 0);
  return layout(`<button class="text-btn back-btn" data-action="nav:${career ? 'home' : 'landing'}">${icon('back',17)} Назад</button>
    <div class="page-heading"><h1>Футбольные данные</h1><p>${count} клубов · ${publishedLeagues.length} дивизионов.</p></div>
    <section class="card panel"><div class="list">${publishedLeagues.map(league => `<div class="list-row data-row"><span>${safe(nationName(league.countryId))} · уровень ${league.level}</span><strong>${safe(league.name)}</strong><span>${getClubs(league.id).length} клубов · ${safe(league.season || league.seasonLabel || '2026/27')}</span></div>`).join('')}</div></section>
    <section class="card panel"><h2>Источники составов</h2><p>Составы сезона взяты из открытых снимков. Позиции для игры сгруппированы, а сила, роль, тактика и форма моделируются симуляцией.</p>
    <div class="save-tools"><a href="https://github.com/florentfougeres/OpenFootballBase-Data/releases/tag/data-1.38.1" target="_blank" rel="noopener noreferrer">Срез OpenFootballBase</a><a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a><a href="./world-data/CREDITS.md" target="_blank" rel="noopener noreferrer">Ревизии источников по клубам</a></div>
    </section>`, 'data', 'Источники');
}

function creator() {
  const pos=POSITIONS.map(p=>[p.id,p.name]);
  const nations=countries.map(n=>[n.id,n.name]);
  const combo=(key,title,values)=>`<label class="form-label">${title}<select name="${key}">${values.map(([id,text])=>`<option value="${safe(id)}" ${String(id)===String(draft[key])?'selected':''}>${safe(text)}</option>`).join('')}</select></label>`;
  const input=(key,title,placeholder,extra='')=>`<label class="form-label">${title}<input name="${key}" placeholder="${placeholder}" value="${safe(key==='name' ? draft.firstName??draft.name : draft[key]||'')}" autocomplete="off" ${extra}></label>`;
  const slider=(key,title,min,max)=>`<label class="form-label"><span>${title} <output data-val="${key}"></output></span><input name="${key}" type="range" min="${min}" max="${max}" value="${Number(draft[key])}"></label>`;
  const swatch=(key,title,tones)=>`<fieldset class="paint-row"><legend>${title}</legend>${tones.map(([code,label])=>`<label style="--swatch:${code}"><input type="radio" name="${key}" aria-label="${label}" value="${code}" ${draft[key]===code?'checked':''}><i></i></label>`).join('')}</fieldset>`;
  return layout(`<form id="creator">
    <aside class="studio"><div class="studio-header"><button type="button" class="text-btn" data-action="nav:landing">${icon('back',17)} Назад</button><button type="button" class="focus-face" aria-pressed="false" data-face>Крупный план</button></div>
      <div id="preview-player"></div>
      <div class="studio-coordinates"><strong data-player-name></strong><span data-player-info></span></div>
    </aside>
    <div class="wardrobe">
     <header><span class="kicker">НОВАЯ КАРЬЕРА · 1 / 2</span><h1>Мой футболист</h1></header>
     <div class="edit-tabs">${[['bio','Профиль'],['face','Внешность'],['kit','Экипировка']].map(([key,title])=>`<button data-edit="${key}" aria-pressed="${key==='bio'}" type="button">${title}</button>`).join('')}</div>
     <div class="edit-panel" data-part="bio">
       <div class="form-cols">
         ${input('name','Имя футболиста','Алекс','maxlength="38"')}${input('lastName','Фамилия','Волков','maxlength="28"')}
         ${combo('countryId','Гражданство',nations)}${input('birthDate','Дата рождения','','type="date" min="2005-08-16" max="2010-07-01" required')}
         ${combo('path','Путь',[['professional','Взрослый клуб'],['academy','Академия U21']])}${combo('position','Позиция',pos)}
         ${combo('profile','Стиль игры',PROFILES.map(p=>[p.id,p.name]))}${combo('foot','Ведущая нога',[['right','Правая'],['left','Левая']])}
       </div>
       <div class="bio-brief"><div class="creator-pitch" aria-hidden="true"><i></i><b data-position-marker></b></div><div><p data-description="position"></p><p data-description="profile"></p><p data-description="path"></p></div></div>
       <details class="extended-bio"><summary>Игровое имя и биография</summary>
       <div class="form-cols">${input('gameName','Игровое имя','На экране профиля','maxlength="20"')}${input('birthplace','Место рождения','Город','maxlength="36"')}${combo('secondCountry','Второе гражданство',[['','Нет'],...nations])}${combo('secondPosition','Вторая позиция',[['','Нет'],...pos])}</div>
       <p>Для вызова в сборную учитывается первое гражданство. Оценка зависит от основной позиции.</p></details>
     </div>
     <div class="edit-panel" data-part="face" hidden>
      <div class="form-cols">${slider('height','Рост, см',150,210)}${slider('weight','Вес, кг',50,112)}
      ${combo('build','Телосложение',[['slim','Худощавое'],['regular','Среднее'],['strong','Мощное']])}
      ${combo('hair','Причёска',[[0,'Короткая'],[1,'Кудри'],[2,'На бок'],[3,'Ёжик'],[4,'Пучок']])}
      ${combo('beard','Борода',[[0,'Нет'],[1,'Щетина'],[2,'Борода']])}</div>
      ${swatch('skin','Тон кожи',[['#f7bd98','Персиковый'],['#e1a171','Светлый'],['#c97e56','Медный'],['#a15e40','Бронзовый'],['#78432c','Каштановый'],['#542f24','Тёмный']])}
      ${swatch('hairColor','Цвет волос',[['#24212a','Чёрный'],['#673820','Шатен'],['#b45227','Рыжий'],['#deab58','Светлый'],['#d5dbe0','Платина'],['#ba417f','Розовый']])}
     </div>
     <div class="edit-panel" data-part="kit" hidden>
       <div class="form-cols">${input('number','Игровой номер','17','type="number" min="1" max="99" inputmode="numeric" required')}
       ${combo('accessory','Аксессуар',[['none','Нет'],['gloves','Перчатки'],['sleeve','Длинный рукав'],['tape','Тейп']])}</div>
       ${swatch('bootColor','Стартовые бутсы',[['#192b49','Синие'],['#323b47','Графит'],['#21bcaf','Бирюза'],['#ff8728','Оранжевые'],['#a265f6','Сиреневые']])}
       <p>На следующем шаге примерь форму команды. После подписания контракта новые пары появятся в магазине.</p>
     </div>
     <div class="studio-cta"><button class="btn primary" type="submit">Выбрать клуб${icon('forward',18)}</button></div>
    </div>
   </form>`, 'create', 'Создание футболиста');
}

function editPanel(form,section) {
  form.querySelectorAll('[data-edit]').forEach(node=>node.setAttribute('aria-pressed',String(node.dataset.edit===section)));
  form.querySelectorAll('[data-part]').forEach(node=>node.hidden=node.dataset.part!==section);
  form.querySelector('[data-face]').setAttribute('aria-pressed',String(section==='face'));
  syncDescriptions(form);
}

function collectPlayer(form) {
  const d=Object.fromEntries(new FormData(form));
  d.firstName=d.name.trim();
  d.name=[d.firstName||'Алекс', d.lastName.trim()||(!d.firstName?'Волков':'')].filter(Boolean).join(' ').slice(0,38);
  d.country=countries.find(item=>item.id===d.countryId)?.name||'Россия';
  return d;
}

function saveTools() {
  return `<div class="save-tools"><button class="text-btn" data-action="saves">Сохранения</button><button class="text-btn" data-action="import">Импортировать карьеру</button>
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

function roleOutlook(role) {
  if (role === 'Академия U21') return 'Покажи себя в молодёжном кубке перед стартом сезона.';
  if (role === 'Основа') return 'Готовься к стартовому составу.';
  if (role === 'Борьба за основу') return 'За место в старте можно бороться с первых туров.';
  if (role === 'Игрок ротации') return 'Первые минуты чаще приходят со скамейки и в кубке.';
  return 'Регулярные минуты придётся заработать со скамейки.';
}

function renderClubList() {
  const results = app.querySelector('[data-club-list]');
  const detail = app.querySelector('[data-club-detail]');
  if (!results || !detail) return;
  const teams = clubList();
  if (!teams.some(team => team.id === focusedClubId)) focusedClubId = teams[0]?.id;
  results.innerHTML = teams.length ? teams.map(team => `<button class="club-picker ${focusedClubId === team.id ? 'chosen' : ''}" data-action="view-club:${team.id}" aria-pressed="${focusedClubId === team.id}">${badge(team.id)}<span><strong>${safe(team.name)}</strong><small>${safe(getStartingRole(team.id,draft.position,draft))}</small></span><b title="Оклад в неделю">${money(getInitialContract(team.id,draft.position,draft).wage)}<small>в неделю</small></b></button>`).join('') : empty('По этому запросу клубы не найдены.');
  const team = focusedClubId ? club(focusedClubId) : null;
  if (!team) {
    detail.innerHTML = empty('Выбери клуб, чтобы посмотреть условия.');
    return;
  }
  const competitor = getCompetitor(team.id,draft.position);
  const role = getStartingRole(team.id,draft.position,draft);
  const league = chosenLeague();
  const source = team.rosterSources?.[competitor?.sourceIndex] || team.rosterSource || league?.rosterSource || league?.source;
  const sourceUrl = typeof source === 'string' && /^https:\/\//.test(source) ? source : source?.url;
  const squad = team.roster || [];
  const terms = getInitialContract(team.id, draft.position,draft);
  const rosterDate = source?.date || team.rosterDate || league?.rosterDate || team.dataDate || league?.season || '';
  const previewSquad = competitor ? [competitor,...squad.filter(person => person.id !== competitor.id)] : squad;
  const additionalSquad = previewSquad.slice(8);
  detail.innerHTML = `<div class="club-feature" style="--club-color:${team.color}">${athlete(draft,team,'bust')}${badge(team.id,'large')}<div><span class="kicker">${safe(league?.name || 'Северная лига')}</span><h2>${safe(team.name)}</h2><p>${safe(team.city || '')} · ${safe(team.formation || '')}</p></div></div>
    <div class="club-signing"><div><span class="kicker">ТВОЯ РОЛЬ</span><strong>${safe(role)}</strong><small>${roleOutlook(role)}</small></div>
    <div><span class="kicker">КОНКУРЕНТ НА ПОЗИЦИИ</span><strong>${competitor?.name ? safe(competitor.name) : 'Данных пока нет'}</strong><small>${safe(POSITIONS.find(p => p.id === draft.position).name)}${competitor?.level ? ' · '+competitor.level+'/100' : ''}${team.rosterSources ? ' · игровая роль' : ''}</small></div></div>
    <div class="club-contract">${contractTerms(terms)}${button('Подписать контракт','choose:'+team.id,'primary','check')}</div>
    <div class="squad-preview"><div class="section-title"><h3>Состав</h3><span>${safe(rosterDate)}</span></div>
    ${previewSquad.length ? rosterList(previewSquad.slice(0,8)) : empty('Проверенный состав пока недоступен.')}
    ${additionalSquad.length ? `<details class="full-squad"><summary>Остальные игроки (${additionalSquad.length})</summary>${rosterList(additionalSquad)}</details>` : ''}
    <p>${squad.length ? safe(team.rosterCoverage || 'Проверенная часть состава') : 'Имена футболистов не подтверждены.'}${sourceUrl ? ` · <a href="${safe(sourceUrl)}" target="_blank" rel="noopener noreferrer">Источник состава</a>` : ''}</p>
    </div>`;
}

function rosterList(squad) {
  return `<ul>${squad.map(person => `<li><span>${rosterPosition(person.position)}</span><strong>${safe(person.name)}</strong></li>`).join('')}</ul>`;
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

function contractTerms(terms) {
  if (!terms) return '';
  const labels = {debut:'Дебют',goal:'Гол',assist:'Ассист',performance:'Задание тренера'};
  return `<div class="contract-terms"><div><strong>${money(terms.wage)}</strong><span>Оклад в неделю</span></div><div><strong>${terms.endSeason}</strong><span>До конца сезона</span></div>
    <div class="contract-bonuses">${Object.entries(terms.bonuses || {}).map(([kind, amount]) => `<span>${labels[kind] || safe(kind)} <b>${money(amount)}</b></span>`).join('')}</div></div>`;
}

function calendarEntry(fixture, ownId = career.clubId) {
  const matchReport = career.reports.some(report => report.fixtureId === fixture.id);
  const own = fixture.controlledId || ownId;
  const opponent = club(fixture.homeId === own ? fixture.awayId : fixture.homeId);
  const title = fixtureTitle(fixture);
  const score = fixture.result ? fixture.result.homeScore+' : '+fixture.result.awayScore : '—';
  const penalties = fixture.result?.shootout;
  const content = `<time>${fixtureDate(fixture)}</time>${badge(opponent.id,'small')}<span><strong>${safe(club(fixture.homeId).name)} — ${safe(club(fixture.awayId).name)}</strong><small>${safe(title)}${penalties ? ` · пен. ${penalties.home}:${penalties.away}` : ''}</small></span><b>${score}</b>`;
  return matchReport ? `<button class="timeline-fixture" data-action="report:${fixture.id}">${content}</button>`
    : `<div class="timeline-fixture">${content}</div>`;
}

function weekPanel(week) {
  if (!week.fixture) return '';
  const fixtures = week.fixtures || [];
  return `<section class="card panel week-card"><div class="section-title"><h2>Футбольная неделя</h2>${tag(week.days ? 'До матча '+week.days+' дн.' : 'День матча')}</div>
    ${week.coachMessage ? `<p class="coach-quote">${safe(week.coachMessage)}</p>` : ''}
    <div class="week-fixtures">${fixtures.map(fixture => `<div class="${fixture.id === week.fixture.id ? 'next-fixture' : ''}">${calendarEntry(fixture)}</div>`).join('')}</div></section>`;
}

function preparation() {
  const chosen = career.preparation?.id;
  return `<section class="prep-section">${headline('Подготовка к туру')}<div class="training-grid">${TRAININGS.map((exercise) => `<button class="card training ${chosen === exercise.id ? 'chosen' : ''}" data-action="train:${exercise.id}" ${chosen || career.activeMatch ? 'disabled' : ''}><span class="feature-icon">${icon(trainingIcons[exercise.id] || 'target')}</span><span><strong>${exercise.name}</strong><small>${exercise.description}</small></span>${chosen === exercise.id ? icon('check',17) : ''}</button>`).join('')}</div></section>`;
}

function medicalPanel() {
  const {injury, phase, remainingDays, choices} = getMedicalStatus(career);
  if (!injury || phase === 'fit') return '';
  return `<section class="card panel medical-card">
    <div class="section-title"><h2>${safe(injury.name)}</h2>${tag(phase === 'injured' ? 'Восстановление' : 'Возвращение')}</div>
    <p>${phase === 'injured' ? `Ожидаемый допуск ${fixtureDate({date:injury.returnDate})} · осталось ${remainingDays} дн.` : 'Допуск получен. Штаб учитывает нагрузку при выборе состава.'}</p>
    ${phase === 'injured' && !career.activeMatch ? `<div class="medical-choices">${choices.map(choice => `<div><strong>${safe(choice.name)}</strong><p>${safe(choice.description)}</p>${choice.available ? button('Выбрать план','recovery:'+choice.id,'secondary','') : ''}</div>`).join('')}</div>
      ${choices.every(choice => !choice.available) ? '<p>Следующее решение доступно с новой игровой недели или после допуска.</p>' : ''}
    ` : ''}
  </section>`;
}

function decisionDetails(decision) {
  const { competitor, rival } = decision;
  return `<div class="selection-details">
    <div><span>Твой выход</span><strong>${decision.role === 'starter' ? 'С первых минут' : decision.suspended ? 'Дисквалификация' : decision.role === 'unavailable' ? 'Пропуск по здоровью' : decision.entryMinute < 90 ? 'Около '+decision.entryMinute+'′' : 'Плановый отдых'}</strong></div>
    ${competitor ? `<div><span>Прямой конкурент</span><strong>${safe(competitor.name)}</strong>${rival?.matches ? `<small>Около ${rival.minutes} мин. за посл. ${rival.matches} ${rival.matches === 1 ? 'матч' : 'матча'}${rival.contributions ? ' · гол+пас '+rival.contributions : ''}</small>` : ''}</div>` : ''}
  </div>`;
}

function reportHighlight(action, theme) {
  if (!action) return '';
  return `<div class="moment-tile ${theme}"><time>${Math.floor(action.minute)}′</time><div><span>${theme === 'up' ? 'Удалось' : 'Работа над ошибкой'}</span><strong>${safe(action.text)}</strong></div></div>`;
}

function dashboard() {
  const week = getNextWeek(career);
  const f = week.fixture;
  const coach = week.decision;
  const currentClub = club(career.clubId);
  const table = getTable(career);
  const last = reportLatest();
  const season = getSeasonStats(career);
  const moments = getReportMoments(last);
  const matchClub = f ? club(f.controlledId || career.clubId) : currentClub;
  return layout(`<div class="page-heading dashboard-heading"><div><span class="kicker">${leagueName().toUpperCase()} · СЕЗОН ${seasonLabel()}</span><h1>Моя карьера</h1></div><div class="round-label">${icon('calendar',19)} ${f ? safe(f.stage || (f.kind && f.kind !== 'league' ? f.competitionName : 'Тур '+(career.round+1)+' из '+career.schedule.length)) : 'Сезон завершён'}</div></div>
    ${f ? `<section class="hero career-hero fixture-hero" style="--club-color:${matchClub.color}"><div class="hero-content"><span class="eyebrow"><i></i> ${safe(fixtureTitle(f)).toUpperCase()} · ${fixtureDate(f).toUpperCase()}</span>
    ${matchup(f.homeId,f.awayId,career.activeMatch ? career.activeMatch.homeScore+' : '+career.activeMatch.awayScore : '—','hero-matchup')}<div class="hero-actions">${button(career.activeMatch ? 'Продолжить матч' : 'В раздевалку',career.activeMatch ? 'play' : 'nav:dressing','primary','play')}<span>${career.activeMatch ? Math.floor(career.activeMatch.minute)+'′ · Матч в игре' : labelRole(coach.role)}</span></div></div>${spotlight(career.player,matchClub)}<div class="fixture-brief"><div><span class="kicker">ЧТО РЕШАЕТ МАТЧ</span><p>${safe(week.outlook?.meaning)}</p></div><div><span class="kicker">ТВОЯ ЗАДАЧА</span><h2>${safe(week.objective?.title || (coach.suspended ? "Дисквалификация" : "Восстановление"))}</h2><p>${safe(week.objective?.description || coach.reason)}</p></div></div></section>` :
    `<section class="hero career-hero"><div class="hero-content"><span class="eyebrow"><i></i> ИТОГИ СЕЗОНА ${seasonLabel()}</span><h2>Чемпион — «${club(table[0].clubId).name}»</h2><p>«${currentClub.name}» занял ${table.findIndex(({clubId}) => clubId === career.clubId)+1}-е место.</p>${needsNewContract(career) ? button('Выбрать контракт','nav:offers') : button('Начать новый сезон','season')}</div></section>`}
    <div class="home-shortcuts">
      <button data-action="nav:calendar">${icon('calendar')}Календарь</button>
      <button data-action="nav:training">${icon('target')}Тренировка</button>
      <button data-action="nav:offers">${icon('offers')}Предложения</button>
      <button data-action="social-tab:inbox">${icon('social')}Сообщения${getSocialUnread(career)?' · '+getSocialUnread(career):''}</button>
    </div>
    <div class="dashboard-grid"><div>
      ${f ? `<section class="card coach-card"><div class="coach-header"><span class="feature-icon">${icon('player')}</span><div><span class="kicker">РЕШЕНИЕ ТРЕНЕРА</span><h2>${safe(matchClub.coach || 'Штаб сборной')}</h2></div>${tag(labelRole(coach.role))}</div><p>${safe(coach.reason)}</p>${decisionDetails(coach)}${coach.minutesNote ? `<p class="coach-quote">${safe(coach.minutesNote)}</p>` : ''}${coach.scheduleNote ? `<p>${safe(coach.scheduleNote)}</p>` : ''}<div class="coach-meta"><span>Доверие <strong>${Math.round(career.coachTrust ?? 50)}</strong></span><span>Твоя позиция <strong>${safe(userPos().name)}</strong></span></div></section>` : ''}
      ${medicalPanel()}
      ${f && !career.activeMatch && getMedicalStatus(career).phase !== 'injured' ? preparation() : ''}
      ${f && !career.tutorialCompleted && !career.activeMatch && getMedicalStatus(career).phase !== 'injured' ? `<section class="card latest-card"><div><h2>Освой управление</h2><p>Движение, передача и удар.</p></div>${button('Тренировка','practice','secondary','play')}</section>` : ''}
      ${last ? `<section class="card panel latest-match"><div class="section-title"><div><span class="kicker">ПОСЛЕДНИЙ МАТЧ</span><h2>${safe(club(last.homeId).name)} ${last.homeScore}:${last.awayScore} ${safe(club(last.awayId).name)}</h2><p>${last.minutes} мин. · Оценка ${last.minutes ? number(last.rating) : '—'}</p></div>${button('Отчёт','latest','secondary')}</div>${reportHighlight(moments.positive,'up')}${reportHighlight(moments.improve,'down')}</section>` : ''}
    </div><aside class="dashboard-aside">
      ${weekPanel(week)}
      <section class="card compact-profile"><div class="profile-top">${athlete(career.player,club(career.clubId),'head')}<div><span class="kicker">МОЙ ФУТБОЛИСТ</span><h2>${safe(career.player.name)}</h2><p>${userPos().name} · ${career.player.age} лет</p></div></div>
      <div class="metric-bars"><div><span>Форма <b>${Math.round(career.form)}</b></span><progress max="100" value="${career.form}"></progress></div><div><span>Усталость <b>${Math.round(career.fatigue)}</b></span><progress class="fatigue" max="100" value="${career.fatigue}"></progress></div></div>
      <div class="mini-stats"><span><b>${season.appearances}</b>Матчи</span><span><b>${season.goals}</b>Голы</span><span><b>${season.assists}</b>Ассисты</span></div></section>
      <section class="card panel wallet-mini"><div class="section-title"><h2>Личный счёт</h2>${tag(money(ensureEconomy(career).balance))}</div>${button('Моя жизнь','nav:life','secondary','')}</section>
      <section class="card compact-table">${headline('Таблица','Чемпионат','nav:trophy')}${standings(table,true)}</section>
    </aside></div>`, 'home', 'Карьера');
}

function lineupView(lineup, decision) {
  const rows = [
    {label:'Атака', slots:['far','striker','wing']},
    {label:'Полузащита', slots:['support','pivot','mid']},
    {label:'Оборона', slots:['leftback','cover','back','rightback']},
    {label:'Вратарь', slots:['gk']},
  ];
  return `<div class="lineup-pitch">
    ${rows.map(({label,slots}) => `<ul class="lineup-line" aria-label="${label}">${slots.map(slot => {
      const person = lineup.find(player => player.slot === slot);
      if (!person) return '';
      const user = person.id === 'career-player';
      const rival = person.id === decision.competitor?.id;
      return `<li class="${user ? 'lineup-user' : rival ? 'lineup-rival' : ''}"><span class="shirt-number">${person.number}</span><strong>${safe(person.name)}</strong>${user || rival ? `<small>${user ? 'Ты' : 'Конкурент'}</small>` : ''}</li>`;
    }).join('')}</ul>`).join('')}
  </div>`;
}

function dressingRoom() {
  const match = getNextFixture(career);
  if (!match) return dashboard();
  const decision = getDecision(career, match);
  const own = club(match.controlledId || career.clubId);
  const opposite = club(match.homeId === own.id ? match.awayId : match.homeId);
  const objective = getTacticalObjective(career, match);
  const outlook = getFixtureOutlook(career,match);
  const lineup = getDressingLineup(career,match);
  const active = career.activeMatch;
  return layout(`<button class="text-btn back-btn" data-action="nav:home">${icon('back',17)} К карьере</button>
    <div class="page-heading"><span class="kicker">${safe(fixtureTitle(match)).toUpperCase()}</span><h1>Раздевалка</h1></div>
    <section class="dressing-stage" style="--club-color:${own.color}"><div><span class="eyebrow"><i></i>${fixtureDate(match).toUpperCase()} · ${match.homeId === own.id ? 'ДОМА' : 'В ГОСТЯХ'}</span>
    ${matchup(match.homeId,match.awayId,active ? active.homeScore+' : '+active.awayScore : '—','hero-matchup')}
    <div class="hero-actions">${button(active ? 'Продолжить матч' : decision.role === 'unavailable' ? 'Смотреть матч клуба' : 'Выйти на поле','play','primary','play')}
    ${!active && !career.tutorialCompleted && decision.role !== 'unavailable' && getMedicalStatus(career).phase !== 'injured' ? button('Тренировка управления','practice','outline-light','') : ''}</div></div>
    ${athlete(career.player,own,'bust')}</section>
    ${modePicker(active)}
    <div class="dressing-grid"><section class="card panel"><div class="section-title"><h2>План на матч</h2>${tag(labelRole(decision.role))}</div>
    <div class="brief-callout"><span class="feature-icon">${icon('target')}</span><div><h3>${safe(objective?.title || (decision.suspended ? 'Дисквалификация' : 'Играй по позиции'))}</h3><p>${safe(objective?.description || decision.reason)}</p></div></div>
    <p>${safe(decision.reason)}</p>${decisionDetails(decision)}
    ${decision.minutesNote ? `<p class="coach-quote">${safe(decision.minutesNote)}</p>` : ''}
    ${decision.scheduleNote ? `<p>${safe(decision.scheduleNote)}</p>` : ''}
    <div class="dressing-opponent"><h3>Соперник</h3><div class="club-option-title">${badge(opposite.id)}<strong>${safe(opposite.name)}</strong></div><p>${safe(opposite.style)}</p><p>${safe(outlook?.meaning)}</p>${outlook?.form?.length ? `<div class="form-line" aria-label="Последние результаты соперника">${outlook.form.map(value => `<span class="form-dot form-${value}" title="${{W:'Победа',D:'Ничья',L:'Поражение'}[value]}">${{W:'В',D:'Н',L:'П'}[value]}</span>`).join('')}</div>` : ''}</div></section>
    <section class="card panel dressing-lineup" style="--club-color:${own.color}"><div class="section-title"><h2>${active ? 'Состав на поле' : 'Стартовый состав'}</h2>${tag(lineup.length+' игроков')}</div>${lineupView(lineup,decision)}
    ${decision.role !== 'starter' && !active?.onPitch ? `<div class="bench-row">${athlete(career.player,club(career.clubId),'head')}<div><span>${labelRole(decision.role)} · ${safe(userPos().name)}</span><strong>${safe(career.player.name)}</strong></div></div>` : ''}</section></div>
    ${decision.role === 'unavailable' ? medicalPanel() : ''}
    ${equipmentPanel()}`, 'dressing','Раздевалка');
}

function statStrip(stats) {
  return `<div class="stat-strip">${[['Матчи',stats.appearances],['Минуты',stats.minutes],['Голы',stats.goals],['Ассисты',stats.assists],['Средняя оценка',stats.appearances ? number(stats.rating) : '—']].map(([label,value]) => `<div><strong>${value}</strong><span>${label}</span></div>`).join('')}</div>`;
}

function playerPage() {
  const player = career.player;
  const national = getNationalStats(career);
  const medical = getMedicalStatus(career);
  const team = club(career.clubId);
  return layout(`<div class="page-heading"><span class="kicker">ПРОФИЛЬ ИГРОКА</span><h1>Мой футболист</h1></div>
    <section class="card player-card player-feature" style="--club-color:${team.color}">${athlete(player,team,'bust')}<div><span class="kicker">${userPos().name}</span><h2>${safe(player.name)}</h2><p>${safe(player.country)} · ${player.age} лет · ${player.foot === 'left' ? 'Левая' : 'Правая'} нога</p><p>${player.height ? safe(player.height)+' см · '+safe(player.weight)+' кг · № '+safe(player.number):''}${player.gameName?' · '+safe(player.gameName):''}</p>
      <p>${[player.birthDate,player.birthplace,player.secondCountry&&countries.find(c=>c.id===player.secondCountry)?.name,player.secondPosition&&rosterPosition(player.secondPosition)].filter(Boolean).map(safe).join(' · ')}</p><div class="player-club">${badge(team.id,'small')} «${safe(team.name)}»</div></div></section>
    <div class="dashboard-grid"><div><section class="card panel"><h2>Сезон ${seasonLabel()}</h2>${statStrip(getSeasonStats(career))}</section>
    <section class="card panel"><h2>Вся карьера</h2>${statStrip(getCareerStats(career))}
    <div class="list">${getClubStats(career).map((row) => `<div class="list-row">${badge(row.clubId,'small')} <strong>${club(row.clubId).name}</strong><span>${row.appearances} мат. · ${row.goals} гол. · ${row.assists} асс.</span></div>`).join('')}</div></section>
    <section class="card panel"><h2>Сборная · ${safe(player.country)}</h2><h3>Молодёжная</h3>${statStrip(national.u21)}<h3>Основная</h3>${statStrip(national.senior)}</section>
    <section class="card panel"><h2>События карьеры</h2>${career.milestones.length ? `<div class="list">${[...career.milestones].reverse().map((item) => `<div class="list-row"><span class="feature-icon">${icon('bolt',15)}</span><div><strong>${safe(item.name)}</strong><p>${safe(item.description)}</p></div><span>${item.season}</span></div>`).join('')}</div>` : empty('Здесь появятся дебют и другие события карьеры.')}</section></div>
    <aside>${medicalPanel()}${medical.history.length ? `<section class="card panel"><h2>История травм</h2><div class="list">${[...medical.history].reverse().map(injury => `<div class="list-row"><strong>${safe(injury.name)}</strong><span>${fixtureDate({date:injury.started})} – ${fixtureDate({date:injury.returnDate})}</span></div>`).join('')}</div></section>` : ''}
    <section class="card panel"><h2>Навыки</h2><div class="metric-bars">${Object.entries(SKILLS).map(([id,label]) => `<div><span>${label}<b>${number(player.skills[id])}</b></span><progress max="100" value="${player.skills[id]}"></progress></div>`).join('')}</div></section>
    <section class="card panel"><h2>Контракт</h2><p>«${club(career.contract.clubId).name}» · До конца сезона ${career.contract.endSeason}</p>${contractTerms(getContractTerms(career))}${career.loan ? '<p>Текущий сезон проводишь в аренде.</p>' : ''}</section></aside></div>`, 'player','Мой игрок');
}

function cupDates(cup) {
  if (!cup) return '';
  const mine = cup.stages.flatMap(stage => stage.fixtures).filter(fixture => [fixture.homeId,fixture.awayId].includes(career.clubId));
  const eliminated = mine.some(fixture => fixture.result?.winnerId && fixture.result.winnerId !== career.clubId);
  const knownDates = new Set(mine.map(fixture => fixture.date));
  const scheduled = cup.stages.filter(stage => stage.date >= career.currentDate && !knownDates.has(stage.date));
  if (eliminated) return `<section class="card panel bracket"><h2>${safe(cup.name)}</h2><p>Команда выбыла из кубка. Матчи чемпионата остаются в календаре.</p></section>`;
  if (!scheduled.length || cup.championId || (cup.kind === 'continental' && !mine.length && !cup.stages.some(stage => stage.byes?.includes(career.clubId)))) return '';
  return `<section class="card panel bracket"><h2>${safe(cup.name)} · даты сетки</h2><p>Будущие матчи команды зависят от жеребьёвки и результата предыдущего раунда.</p>
    <div class="list">${scheduled.map(stage => `<div class="list-row"><strong>${fixtureDate(stage)}</strong><span>${safe(stage.name)}</span></div>`).join('')}</div></section>`;
}

function tabBar(items, active, action, label) {
  return `<div class="section-tabs" role="group" aria-label="${safe(label)}">${items.map(([id,name]) =>
    `<button data-action="${action}:${id}" aria-pressed="${id === active}">${safe(name)}</button>`).join('')}</div>`;
}

function calendarPage() {
  const fixtures = getCareerCalendar(career);
  const next = getNextFixture(career);
  const outlook = getFixtureOutlook(career,next);
  const filters = [['all','Все матчи'],['upcoming','Предстоящие'],['played','Сыгранные']];
  const shown = fixtures.filter(fixture => calendarFilter === 'all' || (calendarFilter === 'played') === Boolean(fixture.result));
  const months = new Map();
  for (const fixture of shown) {
    const month = fixture.date.slice(0,7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(fixture);
  }
  return layout(`<div class="page-heading"><span class="kicker">СЕЗОН ${seasonLabel()}</span><h1>Календарь</h1></div>
    ${next ? `<section class="card calendar-next"><div><span class="kicker">БЛИЖАЙШИЙ МАТЧ · ${fixtureDate(next)}</span><h2>${safe(club(next.homeId).name)} — ${safe(club(next.awayId).name)}</h2><p>${safe(outlook?.meaning)}</p></div>${button(career.activeMatch ? 'Продолжить матч' : 'В раздевалку',career.activeMatch ? 'play' : 'nav:dressing','primary','play')}</section>` : ''}
    ${tabBar(filters,calendarFilter,'calendar-filter','Показать матчи')}
    <div class="calendar-months">${[...months].map(([month,matches]) => `<section class="card month-card"><h2>${monthFormat.format(new Date(month+'-01T00:00:00Z'))}</h2><div class="timeline">${matches.map(fixture => `<div class="${next?.id === fixture.id ? 'next-fixture' : ''}">${calendarEntry(fixture)}</div>`).join('')}</div></section>`).join('') || empty('В этом списке пока нет матчей.')}</div>
    ${cupDates(career.competitions?.domestic)}${cupDates(career.competitions?.continental)}`, 'calendar','Календарь');
}

function bracket(cup) {
  if (!cup) return '';
  return `<section class="card panel bracket"><div class="section-title"><h2>${safe(cup.name)}</h2>${cup.championId ? tag('Победитель · '+safe(club(cup.championId).name)) : ''}</div>
    <p>${safe(cup.format)}</p><div class="bracket-grid">${cup.stages.map(stage => `<article><h3>${safe(stage.name)}</h3><small>${fixtureDate(stage)}</small>
    ${stage.fixtures.length ? stage.fixtures.map(match => `<div class="bracket-fixture"><span>${safe(club(match.homeId).name)}</span><b>${match.result ? match.result.homeScore+':'+match.result.awayScore : '—'}</b><span>${safe(club(match.awayId).name)}</span>${match.result?.shootout ? `<small>Пенальти ${match.result.shootout.home}:${match.result.shootout.away}</small>` : ''}</div>`).join('') : empty('Ожидает жеребьёвки.')}
    ${stage.byes?.length ? `<p>Пропускают раунд · ${stage.byes.map(id => safe(club(id).name)).join(', ')}</p>` : ''}</article>`).join('')}</div></section>`;
}

function archivedReports(year) {
  const reports = career.reports.filter(report => report.season === year.season);
  if (!reports.length) return '';
  return `<div class="archive-matches"><h3>Мои матчи</h3>${reports.map(report => `<button class="calendar-row own-fixture" data-action="report:${report.fixtureId}"><span>${badge(report.homeId,'small')}${club(report.homeId).name}</span><strong>${report.homeScore} : ${report.awayScore}</strong><span>${badge(report.awayId,'small')}${club(report.awayId).name}<small>${safe(report.competitionName || '')}</small></span></button>`).join('')}</div>`;
}

function archivedTrophies(year) {
  const cups = [year.competitions?.domestic,year.competitions?.continental].filter(cup => cup?.championId);
  return cups.length ? `<div class="page-actions">${cups.map(cup => tag(safe(cup.name)+' · '+safe(club(cup.championId).name))).join('')}</div>` : '';
}

function championsPage() {
  const leaders = getLeaders(career);
  const leaderboard = (category) => category.length ? `<ol class="leaders">${category.slice(0,8).map((item) => `<li>${badge(item.clubId,'small')}<span>${safe(item.name)}</span><strong>${item.total}</strong></li>`).join('')}</ol>` : empty('Появятся после первого тура.');
  return layout(`<div class="page-heading"><span class="kicker">СЕЗОН ${seasonLabel()}</span><h1>${leagueName()}</h1></div>
    <div class="dashboard-grid"><div><section class="card panel"><h2>Турнирная таблица</h2><p>${safe(worldCareer.getLeagueOutlook?.(career) || '')}</p>${standings(getTable(career))}</section>
    <section class="card panel"><h2>История сезонов</h2>${career.history.length ? `<div class="list">${career.history.map((year) => `<details class="year"><summary>${year.season} · Чемпион «${club(year.winnerId).name}»</summary>${year.outlook ? `<p>${safe(year.outlook)}</p>` : ''}${standings(year.table,true)}${statStrip(year.stats)}${archivedTrophies(year)}${archivedReports(year)}</details>`).join('')}</div>` : empty('Итоговая таблица появится после завершения сезона.')}</section></div>
    <aside><section class="card panel"><h2>Бомбардиры чемпионата</h2>${leaderboard(leaders.scorers)}</section><section class="card panel"><h2>Ассистенты чемпионата</h2>${leaderboard(leaders.assists)}</section></aside></div>
    ${bracket(career.competitions?.playoff)}${bracket(career.competitions?.academy)}${bracket(career.competitions?.domestic)}${bracket(career.competitions?.continental)}
    ${!career.competitions?.continental ? `<section class="card panel bracket"><h2>Кубок континента</h2><p>Игровой турнир на вылет. Два лучших клуба каждого из шести чемпионатов квалифицируются на следующий сезон. Результаты остальных лиг моделируются.</p></section>` : ''}
    <section class="card panel bracket"><h2>Сборные</h2><p>${safe(career.competitions?.international?.format || '')}</p>
    <div class="list">${(career.competitions?.international?.windows || []).map(window => `<div class="list-row"><strong>${fixtureDate(window)} · ${window.grade === 'senior' ? 'Основная' : 'Молодёжная'}</strong><span>${safe(window.callup?.reason || window.reason || (window.evaluated ? 'Без вызова' : 'Ожидается решение'))}</span></div>`).join('')}</div></section>`, 'trophy','Чемпионат');
}

function ledgerRows(operations) {
  return `<div class="ledger">${operations.map(row => `<div class="ledger-row"><time>${fixtureDate(row)}</time><div><strong>${safe(row.description)}</strong>${row.source ? `<small>${safe(row.source)}</small>` : ''}</div><b class="${row.amount > 0 ? 'positive' : 'negative'}">${row.amount > 0 ? '+' : ''}${money(row.amount)}</b></div>`).join('')}</div>`;
}

function equipmentPanel() {
  const boots = getLifeOptions(career,club(career.clubId)).boots.filter(item => item.owned);
  return `<section class="card panel equipment"><div class="section-title"><h2>Экипировка</h2>${button('Гардероб','life-tab:shop','secondary','')}</div>
    ${boots.length ? `<div class="page-actions">${boots.map(item => item.active ? tag(item.title+' · надеты') : button(item.title,'equip:'+item.id,'secondary','')).join('')}${career.player.bootStyle ? button('Штатные бутсы','equip:default','secondary','') : ''}</div>`
      : '<p>Сейчас на тебе клубные бутсы. Купленные пары можно сменить здесь перед матчем.</p>'}</section>`;
}

function pocketPage() {
  return layout(phonePage({career,screen,lifeTab,socialTab,club,contractTerms,composerPanel,pitchIllustration,fixtureDate}),screen,
    ({social:'Лента',phone:'Телефон',life:'Моя жизнь'})[screen]);
}

function socialContext() {
  const fixture = getNextFixture(career);
  if (!fixture) return {};
  const home = club(fixture.homeId);
  const away = club(fixture.awayId);
  const ownId = fixture.controlledId || career.clubId;
  const ownClub = club(ownId);
  const opponent = home.id === ownId ? away : home;
  return {fixture,home,away,ownClub,opponent,derby:Boolean(ownClub.city && ownClub.city === opponent.city && fixture.kind !== 'national')};
}

function pitchIllustration(scene) {
  if (!scene) return '';
  const assist = scene.kind === 'assist';
  const defense = scene.kind === 'defense';
  const path = assist ? 'M48 93Q120 97 169 56L242 56' : defense ? 'M52 50Q113 71 158 54' : 'M110 97Q174 77 242 56';
  return `<figure class="social-illustration"><svg viewBox="0 0 270 125" role="img" aria-label="Игровая иллюстрация к эпизоду">
    <rect width="270" height="125" rx="8" fill="#204b37"/><path d="M13 12H247V113H13Z M95 12v101 M95 46a17 17 0 1 1 0 34 M217 31h30v63h-30z M247 48h11v28h-11" fill="none" stroke="#90b998" stroke-width="1.5"/>
    <path d="${path}" fill="none" stroke="#ccfc7d" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 5"/>
    <circle cx="${assist ? 48 : defense ? 52 : 110}" cy="${defense ? 50 : 93}" r="6" fill="#d2ff90"/><circle cx="${defense ? 158 : 169}" cy="${defense ? 54 : 56}" r="7" fill="#f3f5e8"/><circle cx="185" cy="82" r="6" fill="#d89e78"/>
    ${defense ? '' : '<circle cx="241" cy="56" r="4" fill="#fff"/>'}</svg>
    <figcaption><strong>${safe(scene.minute)}′ · ${defense ? 'Оборонительный эпизод' : assist ? 'Голевая передача' : 'Гол'}</strong>
    <span>${safe(scene.team)} — ${safe(scene.opponent)} · ${safe(scene.score)}</span></figcaption></figure>`;
}

function composerPanel() {
  const occasions = getComposer(career,socialContext());
  if (!occasions.length) return '';
  return `<section class="card panel"><h2>Новая публикация</h2><form id="social-compose" class="composer">
    <label class="form-label">Повод<select name="occasion">${occasions.map(item => `<option value="${safe(item.id)}">${safe(item.label)}</option>`).join('')}</select></label>
    <label class="form-label">Тон<select name="tone"></select></label><p data-compose-description></p>
    <button class="btn primary" type="submit">Опубликовать</button></form></section>`;
}

function updateComposer(form) {
  const occasion = getComposer(career,socialContext()).find(item => item.id === form.elements.occasion.value);
  form.elements.tone.innerHTML = (occasion?.tones || []).map(tone => `<option value="${safe(tone.id)}">${safe(tone.label)}</option>`).join('');
  form.querySelector('[data-compose-description]').textContent = occasion?.description || '';
}

function negotiateForm(offer) {
  if (offer.fixed || negotiationId !== offer.id || getNegotiation(career,offer.id)) return '';
  return `<form class="negotiation" data-negotiate="${safe(offer.id)}">
    <label class="form-label">Оклад, €/нед.<input name="wage" type="number" step="1" min="${Math.round(offer.wage*.6)}" max="${Math.round(offer.wage*1.65)}" value="${offer.wage}" required></label>
    <label class="form-label">Срок, сезоны<input name="seasons" type="number" min="1" max="${offer.type === 'loan' ? 1 : 4}" value="${offer.seasons}" required></label>
    <label class="form-label">Бонусы<select name="bonusRate"><option value="0.8">80% обычных</option><option value="1" selected>Стандартные</option><option value="1.2">120% обычных</option><option value="1.5">150% обычных</option></select></label>
    <button class="btn primary" type="submit">Предложить условия</button></form>`;
}

function offersPage() {
  const offers = getOffers(career);
  const window = getTransferWindow(career);
  const offerNames = { transfer:'Трансфер',loan:'Аренда',renewal:'Продление' };
  const enabled = canRequestLoan(career);
  const closed = ensureEconomy(career).negotiations.filter(row => row.status === 'withdrawn' && row.expires >= career.currentDate);
  const terms = getContractTerms(career);
  const prospects = getCareerProspects(career);
  const recent = career.reports.filter(report => report.clubId === career.clubId && report.kind !== 'national').slice(-5);
  const recentMinutes = recent.reduce((total,report) => total + report.minutes, 0);
  const starts = recent.filter(report => report.started).length;
  return layout(`<div class="page-heading"><span class="kicker">РЫНОК КОНТРАКТОВ</span><h1>Предложения</h1><p>${safe(window.label)}. ${safe(window.reason || '')}</p></div>
    <section class="offer-intro card panel"><div><h2>Текущий контракт</h2><p>«${safe(club(terms.clubId).name)}» · ${safe(terms.role)}</p>${contractTerms(terms)}</div>
    <div class="offer-playing-time"><span class="kicker">В ТЕКУЩЕМ КЛУБЕ</span>${recent.length ? `<strong>${recentMinutes} из ${recent.length * 90} мин.</strong><p>Последние матчи · ${starts} из ${recent.length} в старте</p>` : `<p>${roleOutlook(terms.role)}</p>`}
    ${enabled ? button('Запросить аренду','loan','secondary') : career.loanRequestedRound != null ? tag('Запрос отправлен') : ''}</div></section>
    <section class="card panel scout-panel"><div><h2>Взгляд скаутов</h2><p>${safe(prospects.summary)}</p></div><dl>
      <div><dt>Последние выступления</dt><dd>${prospects.minutes} мин.</dd></div>
      <div><dt>Средняя оценка по минутам</dt><dd>${prospects.minutes ? number(prospects.rating) : '—'}</dd></div>
    </dl></section>
    <div class="club-choices offer-choices">${offers.map((offer) => {
      const row = getNegotiation(career,offer.id);
      const effective = negotiatedOffer(career,offer);
      const difference = (effective?.wage ?? offer.wage) - terms.wage;
      const currentCompetitor = getCompetitor(career.clubId,career.player.position,career);
      const targetLevel = offer.competitor?.level;
      const comparison = offer.type === 'renewal' ? 'Текущая конкуренция сохраняется.'
        : targetLevel != null && currentCompetitor?.level != null
          ? targetLevel > currentCompetitor.level ? 'Конкуренция сильнее, чем в твоём клубе.' : targetLevel < currentCompetitor.level ? 'Конкурент уступает нынешнему по уровню.' : 'Конкуренция примерно та же.'
          : '';
      return `<article class="card club-option"><div class="club-option-title">${badge(offer.clubId,'large')}<div><span class="kicker">${offerNames[offer.type]}</span><h2>${safe(club(offer.clubId).name)}</h2></div></div>
      <p class="offer-reason">${safe(offer.reason)}</p><div class="club-details"><div><span>Игровая роль</span><strong>${safe(offer.role)}</strong><small>${roleOutlook(offer.role)}</small></div><div><span>Конкурент</span><strong>${safe(offer.competitor?.name || 'Состав уточняется')}${offer.competitor?.level ? ' · '+offer.competitor.level : ''}</strong></div></div>
      ${row ? `<p class="coach-quote">${safe(row.reason)}</p>` : ''}
      ${contractTerms(effective || {...offer,bonuses:offer.bonuses || contractBonuses(offer.wage)})}
      <p class="offer-compare">${difference ? 'К текущему окладу '+(difference>0?'+':'')+money(difference)+' в неделю. ' : 'Тот же оклад. '}${comparison}</p>
      ${negotiateForm(offer)}
      ${effective ? `<div class="page-actions">${button('Подписать контракт','accept:'+offer.id,'primary','check')}${!offer.fixed && !row && negotiationId !== offer.id ? button('Обсудить условия','negotiate:'+offer.id,'secondary','') : ''}</div>` : tag('Переговоры завершены')}</article>`;
    }).join('')}</div>${offers.length ? '' : `<section class="card panel">${empty(career.activeMatch ? 'Предложения доступны после финального свистка.' : 'Сейчас открытых предложений нет.')}</section>`}
    ${closed.length ? `<section class="card panel bracket"><h2>Закрытые переговоры</h2><div class="list">${closed.map(row => `<div class="list-row"><strong>${safe(club(row.clubId)?.name || 'Клуб')}</strong><span>${safe(row.reason)}</span></div>`).join('')}</div></section>` : ''}`, 'offers','Предложения');
}

function teamPage(){
  const t=club(career.clubId);
  const fixture=getNextFixture(career);
  const decision=fixture && getDecision(career,fixture);
  const rival=getCompetitor(t.id,career.player.position,career);
  const teamFixtures=getCareerCalendar(career).filter(f=>f.result && (f.homeId===t.id||f.awayId===t.id) && f.kind!=='youth');
  const starters=fixture && !['youth','national'].includes(fixture.kind) ? getDressingLineup(career,fixture):[];
  const labels={st:'Нападающие',rw:'Крайние полузащитники',cm:'Центр поля',cb:'Защитники',gk:'Вратари',other:'Без указанной позиции'};
  const goals=teamFixtures.flatMap(f=>f.result.goals||[]).filter(g=>g.clubId===t.id&&!g.ownGoal);
  const members=t.roster.map(p=>{
    const goalCount=goals.filter(g=>g.scorerId===p.id).length;
    const assists=goals.filter(g=>g.assistId===p.id).length;
    const first=starters.find(s=>s.id===p.id);
    return {...p,goalCount,assists,first};
  });
  return layout(`<div class="page-heading"><span class="kicker">${leagueName()} · ${seasonLabel()}</span><h1>${safe(t.name)}</h1></div>
    <section class="team-sheet" style="--club-color:${t.color}"><div>${badge(t.id)} <span class="kicker">${safe(t.formation||'')} · ${safe(t.style||'')}</span>
    <h2>${safe(career.player.name)} · №${career.player.number||17}</h2><p>${decision?safe(decision.reason):'Сезон завершён'}</p>
    ${rival?`<p>Конкурент на позиции · <b>${safe(rival.name)}</b> · ${number(rival.level)}</p>`:''}
    ${button('На базу','nav:training','primary','target')}</div>${athlete(career.player,t,'bust')}</section>
    <p class="squad-note">Голы и передачи за взрослую команду в текущем сезоне. Сила и роли рассчитаны для игры. Нажми на имя для разбора.</p>
    <div class="roster-sheets">${Object.entries(labels).map(([id,title])=>{
      const group=members.filter(p=>(p.position||'other')===id);
      if(!group.length)return '';
      return `<section class="card panel"><div class="section-title"><h2>${title}</h2><span>${group.length}</span></div>
        ${group.map(p=>`<details class="scout"><summary><i>${p.first?'●':'○'}</i><span>${safe(p.name)}${p.id===rival?.id?' •':''}</span><b>${number(p.level)}</b></summary>
        <p>${p.first?'В стартовом составе · №'+Number(p.first.number):'В составе клуба'} · ${p.generated?'Игровой воспитанник':p.birthYear?Number(p.birthYear)+' г. р.':'Возраст не указан'}</p>
        <p>Голы <b>${p.goalCount}</b> · Передачи <b>${p.assists}</b></p>
        ${teamFixtures.filter(f=>f.result.goals?.some(g=>g.scorerId===p.id||g.assistId===p.id)).slice(-4).map(f=>`<p>${fixtureDate(f)} · ${safe(club(f.homeId).short)} ${f.result.homeScore}–${f.result.awayScore} ${safe(club(f.awayId).short)}</p>`).join('')}</details>`).join('')}</section>`;
    }).join('')}</div>`,'team','Клуб');
}

function recordDrill(attempts,seconds){
  const step=PRACTICE_STAGES[soloDrill];
  if(!step)return;
  career.drillRecords??={};
  const old=career.drillRecords[step.id]||{};
  const score=Math.max(1,Math.round(100-attempts*5+5-seconds*1.1));
  career.drillRecords[step.id]={best:Math.max(score,old.best||0),last:score,count:(old.count||0)+1};
  saveCareer(career);
}
function trainingPage(){
  const records=career.drillRecords||{};
  const available=!career.activeMatch && getMedicalStatus(career).phase!=='injured';
  const marks=['M20 47 L92 47','M13 68 Q66 76 90 48','M22 64 L78 32','M12 52 L93 24','M25 67 L49 25 L87 55','M66 70 L102 30','M18 72 Q32 3 97 36','M70 39 L28 40','M75 41 L102 29','M51 59 Q73 16 103 34','M9 35 L31 50 L51 24 L76 51 L95 39','M10 44 L94 44'];
  return layout(`<div class="page-heading"><span class="kicker">${safe(club(career.clubId).name)} · ${Object.keys(records).length} / ${PRACTICE_STAGES.length}</span><h1>Тренировочная база</h1></div>
   <div class="team-sheet" style="--club-color:#176c62"><div><span class="kicker">СВОБОДНАЯ ПРАКТИКА</span>
   <h2>${available?'Работа с мячом':'Занятия недоступны'}</h2><p>${available?'Пробуй снова и улучшай рекорд. Чем меньше попыток и времени, тем выше оценка. Свободная практика не расходует силы и не меняет навыки.':career.activeMatch?'Сначала доиграй матч.':'Дождись допуска врача.'}</p>
   ${available?button('Пройти курс','practice','primary','play'):button('К карьере','nav:home')}</div>${athlete(career.player,club(career.clubId),'bust')}</div>
   ${available?`<div class="drill-grid">${PRACTICE_STAGES.map((stage,i)=>{
    const rec=records[stage.id];
    return `<button data-action="drill:${i}" class="drill-button"><svg viewBox="0 0 110 82" aria-hidden="true">
     <g fill="none" stroke="#bcead3" opacity=".58"><path d="M4 5H106V77H4ZM55 5V77M106 20H90V62H106M4 20H20V62H4"/><circle cx="55" cy="41" r="13"/></g>
     <path d="${marks[i]||marks[0]}" fill="none" stroke="#fff" stroke-dasharray="3 2" stroke-width="2.25"/><circle fill="#d9ff65" cx="${(marks[i]||marks[0]).split(' ')[0].slice(1)}" cy="${(marks[i]||marks[0]).split(' ')[1]}" r="4"/></svg>
     <div><small>${String(i+1).padStart(2,'0')} · ${rec?'Рекорд '+Number(rec.best)+'/100':'Начать'}</small><strong>${stage.label}</strong><span>${rec?'Последний результат '+Number(rec.last)+' · Зачётов '+Number(rec.count):stage.instruction}</span></div></button>`;
   }).join('')}</div>`:''}`,'training','Тренировка');
}

function matchMaps(r){
  if(!r.minutes||!Array.isArray(r.heat)||!r.heat.some(n=>n>0))return '';
  const n=v=>Math.max(0,Math.min(105,Number(v)||0));
  const map=body=>`<svg viewBox="-3 -3 111 74" class="pitch-map" role="img" aria-label="Поле, направление атаки вправо"><path d="M0 0H105V68H0ZM52.5 0V68M0 14H16V54H0M105 14H89V54H105M0 25H6V43H0M105 25H99V43H105" fill="none" stroke="#d4ebe18a" stroke-width=".45"/><circle cx="52.5" cy="34" r="9" stroke="#d4ebe18a" stroke-width=".4" fill="none"/>${body}</svg>`;
  const max=Math.max(...r.heat);
  const heat=r.heat.slice(0,96).map((count,i)=>count>0?`<circle cx="${(i%12+.5)*8.75}" cy="${(Math.floor(i/12)+.5)*8.5}" r="8" fill="url(#thermal)" opacity="${Math.sqrt(count/max)}"/>`:'').join('');
  const kicks=(r.kickLedger||[]).slice(-60).map(k=>{
    const c=k.kind==='shot'?'#ff994a':k.kind==='pass'?'#f9ffff':'#7bdefd';
    return `<path d="M${n(k.x)} ${n(k.y)}L${n(k.tx)} ${n(k.ty)}" stroke="${c}" stroke-width=".6"/><circle cx="${n(k.tx)}" cy="${n(k.ty)}" r="1.1" fill="${c}"/>`;
  }).join('');
  return `<section class="card panel"><div class="section-title"><h2>Твоя игра</h2>${tag(matchTypes[r.mode]?.[0]||'Моменты')}</div>
   <p>Только игровые фазы на поле. В обоих таймах атака направлена вправо.</p>
   <div class="map-grid"><div>${map('<defs><radialGradient id="thermal"><stop stop-color="#ff923f"/><stop offset=".39" stop-color="#f3f44c"/><stop offset="1" stop-color="#8ef135" stop-opacity="0"/></radialGradient></defs>'+heat)}<b>Активность</b> · Чем ярче, тем больше времени в зоне</div>
   <div>${map(kicks)}<b>Удары и передачи</b> · Оранжевый — удар, голубой — пас на ход или навес</div></div>
   <p>Удары в створ ${n(r.stats.onTarget)} из ${n(r.stats.shots)} · xG ${Number(r.stats.xG||0).toFixed(2)} · Пасы ${n(r.stats.passes)} из ${n(r.stats.passAttempts)}</p></section>`;
}

function reportPage() {
  const r = selectedReport || reportLatest();
  if (!r) return dashboard();
  const descriptions = r.actions?.length ? r.actions : (r.events || []).slice(-4).reverse();
  const fixture = getFixture(career, r.fixtureId);
  const goalRows = fixture?.result?.goals || r.goalsLedger || r.goalEvents || [];
  const operations = Array.isArray(r.finance) ? r.finance : (r.finance?.operations || r.operations || []);
  const {positive,improve} = getReportMoments(r);
  const displayDelta = value => (value > 0 ? '+' : '') + number(value);
  return layout(`<button class="text-btn back-btn" data-action="close-report">${icon('back',17)} К карьере</button>
    <div class="page-heading"><span class="kicker">СЕЗОН ${safe(getSeasonLabel({season:r.season,leagueId:r.leagueId || career.leagueId}))} · ${safe(r.competitionName || leagueName())}${r.stage ? ' · '+safe(r.stage) : ''}</span><h1>Отчёт о матче</h1></div>
    <div class="card report-score">${matchup(r.homeId,r.awayId,r.homeScore+' : '+r.awayScore)}<span class="tag">${fixture?.result?.shootout ? 'Пенальти '+fixture.result.shootout.home+':'+fixture.result.shootout.away : 'МАТЧ ЗАВЕРШЁН'}</span><div class="report-quick">${getNextFixture(career) ? button('Следующий матч','nav:dressing') : ''}${button('К карьере','close-report','secondary','')}</div></div>
    <section class="card panel"><div class="section-title"><h2>${safe(career.player.name)}</h2>${tag(r.minutes ? 'Оценка '+number(r.rating) : 'Не выходил на поле','rating-tag')}</div>
    ${statStrip({appearances:r.minutes > 0 ? 1 : 0, minutes:r.minutes, goals:r.goals, assists:r.assists, rating:r.rating})}</section>
    ${r.discipline?.ban || r.discipline?.served || r.stats?.yellowCards ? `<section class="card panel"><h2>Дисциплина</h2><p>${r.discipline?.ban ? safe(r.discipline.cause)+' · пропустишь следующую игру '+(r.scope==='club'?'за клуб':r.scope==='national'?'за сборную':'за академию')+'.' : r.discipline?.served ? 'Дисквалификация закончилась. Снова доступен для выбора тренера.' : 'Предупреждения за сезон в этой категории · '+Number(r.discipline?.bookings || r.stats?.yellowCards)+' из 4. Четвёртая карточка означает пропуск матча.'}</p></section>` : ''}
    ${matchMaps(r)}
    ${r.coachMessage || positive || improve ? `<section class="card panel report-review"><h2>Разбор тренера</h2><div class="report-moments">${reportHighlight(positive,'up')}${reportHighlight(improve,'down')}</div>${r.coachMessage ? `<p>${safe(r.coachMessage)}</p>` : ''}</section>` : ''}
    ${r.medical ? `<section class="card panel medical-card"><h2>${r.medical.outcome === 'missed' ? 'Пропуск матча' : r.medical.outcome === 'relapse' ? 'Рецидив травмы' : 'Травма'}</h2><p>${safe(r.medical.name)}. Ожидаемый допуск ${fixtureDate({date:r.medical.returnDate})}.</p></section>` : ''}
    <section class="card panel"><h2>Решающие действия</h2>${descriptions.length ? `<div class="list">${descriptions.slice(0,7).map((item) => `<div class="list-row"><strong>${Math.floor(item.minute)}′</strong><span>${safe(item.text || item.label)}</span>${item.delta ? `<b class="${item.delta < 0 ? 'negative' : 'positive'}">${item.delta > 0 ? '+' : ''}${number(item.delta)}</b>` : ''}</div>`).join('')}</div>` : empty('В этом матче оценённых действий не было.')}</section>
    ${goalRows.length ? `<section class="card panel"><h2>Голы и передачи</h2><div class="list">${goalRows.map(goal => `<div class="list-row goal-row"><strong>${goal.minute}′</strong>${badge(goal.clubId,'small')}<span>${safe(goal.scorerName)}${goal.assistName ? ' · пас '+safe(goal.assistName) : ''}</span></div>`).join('')}</div></section>` : ''}
    ${r.objective ? `<section class="card panel"><div class="section-title"><h2>Задание тренера</h2>${tag(r.objective.completed ? 'Выполнено' : r.minutes ? 'Не выполнено' : 'Без игрового времени')}</div><p>${safe(r.objective.description || r.objective.title)} ${r.objective.progress != null ? ` · ${r.objective.progress}/${r.objective.target}` : ''}</p>
    ${r.effects ? `<div class="effect-list"><span>Форма <b>${displayDelta(r.effects.form)}</b></span><span>Доверие <b>${displayDelta(r.effects.coachTrust)}</b></span><span>Усталость <b>${displayDelta(r.effects.fatigue)}</b></span><span>Доход <b>${money(r.effects.wage)}</b></span></div>` : ''}</section>` : ''}
    ${operations.length ? `<section class="card panel"><h2>Операции по итогам матча</h2>${ledgerRows(operations)}</section>` : ''}
    <div class="page-actions">${button('Открыть ленту','nav:social','secondary','')}</div>`, 'report','Отчёт');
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

function openQuickMatch() {
  const home = club('q2494171');
  const away = club('q795978');
  const match = createQuickMatch(home,away);
  app.innerHTML = '<div id="match-root"></div>';
  matchViewCleanup = mountMatchView(app.querySelector('#match-root'),{
    match,clubs:{own:home,opp:away},player:match.player,
    onFinish:()=>navigate('quick'),
    onRestart:()=>navigate('quick'),
    onExit:()=>navigate('landing'),
  });
}

function openPractice(lesson = null) {
  const match = createPractice({player:career.player, home:club(career.clubId)});
  if (!lesson && soloDrill != null) choosePracticeStep(match,soloDrill);
  if (lesson) {
    const index = PRACTICE_STAGES.findIndex(stage => stage.id === lesson.stage);
    if (index < 0 || !choosePracticeStep(match,index)) { navigate('life'); return; }
  }
  app.innerHTML = '<div id="match-root"></div>';
  matchViewCleanup = mountMatchView(app.querySelector('#match-root'), {
    match, clubs: {own:match.home,opp:match.away}, player:career.player,
    onPracticeStep: !lesson && soloDrill != null ? (_match,result) => {
      if (result.passed) recordDrill(result.attempts,_match.episode.elapsed);
      navigate('training',result.passed?'Упражнение пройдено. Результат сохранён.':'');
    } : lesson ? (_match,result) => {
      const completed = finishLesson(career,result);
      saveCareer(career);
      navigate('life', completed ? `Занятие пройдено. ${SKILLS[completed.skill]} +${number(completed.amount)} · усталость +${number(completed.fatigue)}.` : '');
    } : undefined,
    onFinish: () => {
      completeTutorial(career);
      navigate(practiceReturn, 'Тренировка завершена.');
    },
    onExit: () => navigate(lesson ? 'life' : practiceReturn),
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
    if (file.size > 30_000_000) throw new Error('Файл сохранения слишком большой.');
    imported = decodeCareer(await file.text());
  } catch (error) {
    navigate('landing', error.message || 'Не удалось прочитать сохранение.');
    return;
  }
  const apply = async () => {
    try {
      if (career && !await backupCurrent()) return;
      saveCareer(imported);
      career = imported;
      selectedReport = getPendingReport(imported);
      navigate('landing', 'Карьера импортирована.');
    } catch {
      navigate('landing', 'Браузер не смог записать сохранение.');
    }
  };
  if (career) confirmAction('Заменить текущую карьеру?', 'Импортированная карьера станет активной. Текущая останется в сохранениях.', 'Заменить', apply);
  else apply();
}

function syncDescriptions(form) {
  const e=form.elements;
  for (const [main,other] of [['position','secondPosition'],['countryId','secondCountry']]) {
    if (e[main].value === e[other].value) e[other].value='';
    for (const option of e[other].options) option.disabled=option.value===e[main].value;
  }
  const position = POSITIONS.find(({id}) => id === e.position.value);
  const d = collectPlayer(form);
  const close = form.querySelector('[data-face]').getAttribute('aria-pressed') === 'true';
  form.querySelector('#preview-player').innerHTML=spotlight(d,{color:'#355bb1',secondary:'#d8ff58'},close?'bust':'full');
  form.querySelector('[data-player-name]').textContent=d.gameName || d.name;
  form.querySelector('[data-player-info]').textContent=[position.short,d.height+' см',d.weight+' кг','№ '+d.number].join(' · ');
  for (const output of form.querySelectorAll('[data-val]')) output.value=e[output.dataset.val].value;
  form.querySelector('[data-description="path"]').textContent=d.path==='academy'?'Старт в кубке U21. Сильная игра даст шанс у тренера основы.':'Борьба за место во взрослой команде.';
  form.querySelector('[data-description="position"]').textContent = position.description;
  const marker = form.querySelector('[data-position-marker]');
  marker.dataset.role = position.id;
  marker.textContent = position.short;
  form.querySelector('[data-description="profile"]').textContent = PROFILES.find(({id}) => id === form.elements.profile.value).description;
}

function render() {
  matchViewCleanup?.();
  matchViewCleanup = undefined;
  if (screen === 'quick') {
    openQuickMatch();
    return;
  }
  if (screen === 'practice' || screen === 'lesson') {
    openPractice(screen === 'lesson' ? ensureEconomy(career).lesson : null);
    return;
  }
  if (screen === 'match') {
    openMatch(career.activeMatch);
    return;
  }
  const views = {team:teamPage,training:trainingPage,landing,create:creator,clubs:clubChoice,home:dashboard,player:playerPage,calendar:calendarPage,trophy:championsPage,offers:offersPage,report:reportPage,dressing:dressingRoom,data:dataPage,life:pocketPage,social:pocketPage,phone:pocketPage};
  app.innerHTML = views[screen]();
  const form = app.querySelector('#creator');
  if (form) {
    syncDescriptions(form);
    form.addEventListener('click',event=>{
      const control=event.target.closest('[data-edit],[data-face]');
      if (!control) return;
      if (control.hasAttribute('data-face')) {
        control.setAttribute('aria-pressed',String(control.getAttribute('aria-pressed')!=='true'));
        syncDescriptions(form);
      } else editPanel(form,control.dataset.edit);
    });
    form.addEventListener('invalid',event=>{
      const panel=event.target.closest('[data-part]');
      if(panel?.hidden) editPanel(form,panel.dataset.part);
    },true);
  }
  if (screen === 'clubs') renderClubList();
  const compose = app.querySelector('#social-compose');
  if (compose) updateComposer(compose);
  matchAudio.notifyCareerAudio?.(career?.social?.notifications!==false && career ? getSocialUnread(career) : 0, career?.milestones?.filter(m => /^(title|trophy)-/.test(m.type)).length || 0, career?.seed);
}

function navigate(page, nextNotice = '') {
  screen = page;
  if (page === 'social' && career) {
    markSocialRead(career,socialTab);
    saveCareer(career);
  }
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
  if (event.target.name === 'duration') duration = Number(event.target.value);
  if (event.target.name === 'occasion' && event.target.form?.id === 'social-compose') updateComposer(event.target.form);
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
  if (event.target.closest('#creator')) syncDescriptions(event.target.form);
  if (event.target.matches('[data-club-search]')) {
    clubQuery = event.target.value;
    renderClubList();
  }
});

app.addEventListener('submit', (event) => {
  const submitted = event.target;
  if (submitted.id === 'social-compose') {
    event.preventDefault();
    const chosen = new FormData(submitted);
    const result = publishPost(career,chosen.get('occasion'),chosen.get('tone'),socialContext());
    finishSocialAction(result,'feed');
    return;
  }
  if (submitted.dataset.negotiate) {
    event.preventDefault();
    const offer = getOffers(career).find(item => item.id === submitted.dataset.negotiate);
    const result = offer && openNegotiation(career,offer,Object.fromEntries(new FormData(submitted)),club(offer.clubId));
    if (result) {
      saveCareer(career);
      navigate('offers',result.reason);
    }
    return;
  }
  if (submitted.id !== 'creator') return;
  event.preventDefault();
  draft = collectPlayer(submitted);
  if (draft.name && !draft.firstName) draft.firstName='Алекс';
  navigate('clubs');
});

function finishSocialAction(result, tab = socialTab) {
  if (result?.ok) saveCareer(career);
  socialTab = tab;
  navigate('social',result?.message || '');
}

app.addEventListener('click', async (event) => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const [action, ...args] = control.dataset.action.split(':');
  const id = args.join(':');
  if (career && ['social','phone','life'].includes(screen) && phoneAction({career,action:control.dataset.action,navigate,render,saveCareer,confirmAction,lifeTab,socialTab})) return;
  switch (action) {
    case 'saves':
      openSlots(career);
      break;
    case 'nav':
      if (screen === 'report' && id !== 'landing') acknowledgeReport(career);
      navigate(id);
      break;
    case 'new':
      if (career) {
        confirmAction('Начать новую карьеру?', 'При подписании нового контракта сохраним копию текущей карьеры на этом устройстве.', 'К созданию игрока', () => navigate('create'));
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
    case 'drill':
    case 'practice':
      soloDrill = action === 'drill' ? Number(id) : null;
      practiceReturn = ['training','dressing'].includes(screen) ? screen : 'home';
      navigate('practice');
      break;
    case 'close-report':
      acknowledgeReport(career);
      navigate('home');
      break;
    case 'choose':
      if (career && !await backupCurrent()) return;
      matchMode = 'highlights';
      duration = 3;
      career = createCareer({...draft,leagueId:chosenLeague()?.id,clubId:id});
      lifeTab = 'account';
      calendarFilter = 'all';
      navigate('home');
      break;
    case 'quick':
      navigate('quick');
      break;
    case 'mode':
      if (!career.activeMatch && Object.hasOwn(matchTypes,id)) {
        matchMode = id;
        const el = app.querySelector('.mode-picker');
        if (el) el.outerHTML = modePicker();
      }
      break;
    case 'play':
      if (!career.activeMatch) {
        const match = startMatch(career);
        if (!match) break;
        match.mode = matchMode;
        match.duration = duration;
        match.autopilot = ['auto','quick'].includes(matchMode);
        saveCareer(career);
      }
      navigate('match');
      break;
    case 'train':
      if (train(career,id)) navigate('home', 'Подготовка сохранена: '+TRAININGS.find((item) => item.id === id).name.toLowerCase()+'.');
      break;
    case 'recovery':
      if (chooseRecovery(career,id)) navigate(screen,'План восстановления сохранён.');
      break;
    case 'calendar-filter':
      calendarFilter = id;
      render();
      break;
    case 'life-tab':
      lifeTab = id;
      if (screen === 'life') render();
      else navigate('life');
      break;
    case 'latest':
    case 'report':
      selectedReport = id ? career.reports.find(({fixtureId}) => fixtureId === id) : reportLatest();
      navigate('report');
      break;
    case 'buy': {
      const [type,item] = args;
      const team = club(career.clubId);
      const quote = getPurchaseQuote(career,type,item,team);
      if (!quote.ok) { navigate('life',quote.reason); break; }
      confirmAction('Подтвердить покупку', `${safe(quote.option.title)} · ${money(quote.price)}${quote.weekly ? ' · '+money(quote.weekly)+' в неделю' : ''}. Остаток ${money(quote.balanceAfter)}.`, 'Подтвердить', () => {
        if (purchaseLife(career,type,item,team)) {
          saveCareer(career);
          navigate('life',quote.option.title+' · покупка сохранена.');
        }
      });
      break;
    }
    case 'equip':
      if (equipBoots(career,id === 'default' ? null : id)) {
        saveCareer(career);
        navigate(screen,'Экипировка сохранена.');
      }
      break;
    case 'lesson':
      if (ensureEconomy(career).lesson && !career.activeMatch && getMedicalStatus(career).phase !== 'injured') navigate('lesson');
      break;
    case 'goal':
      if (setSavingsGoal(career,id)) {
        saveCareer(career);
        navigate('life','Цель сохранена.');
      }
      break;
    case 'social-tab':
      socialTab = id;
      navigate('social');
      break;
    case 'social-notify':
      toggleSocialNotifications(career);
      saveCareer(career);
      navigate('social');
      break;
    case 'react':
      reactToPost(career,id);
      saveCareer(career);
      render();
      break;
    case 'comment':
      finishSocialAction(commentOnPost(career,args.slice(0,-1).join(':'),args.at(-1)), 'feed');
      break;
    case 'reply': {
      const result = replyToMessage(career,args.slice(0,-1).join(':'),args.at(-1));
      if (result?.ok && result.action === 'request-loan' && requestLoan(career)) {
        navigate('offers',result.message);
      } else if (result?.ok && result.action === 'view-offers') {
        saveCareer(career);
        navigate('offers',result.message);
      } else if (result?.ok && result.action === 'coach-plan') {
        saveCareer(career);
        navigate('home',result.message);
      } else finishSocialAction(result,result?.action === 'compose-interview' ? 'feed' : 'inbox');
      break;
    }
    case 'sponsor':
      finishSocialAction(decideSponsor(career,args.slice(0,-1).join(':'),args.at(-1) === 'yes'), 'sponsors');
      break;
    case 'sponsor-post':
      finishSocialAction(publishSponsorPost(career,id),'feed');
      break;
    case 'negotiate':
      negotiationId = id;
      render();
      app.querySelector('[data-negotiate]')?.scrollIntoView({block:'nearest'});
      break;
    case 'loan':
      if (requestLoan(career)) navigate('offers', 'Запрос на аренду отправлен.');
      break;
    case 'accept': {
      const offer = negotiatedOffer(career,getOffers(career).find((item) => item.id === id));
      if (offer) confirmAction('Принять предложение?', `Клуб «${safe(club(offer.clubId).name)}» · ${safe(offer.role)} · ${money(offer.wage)} в неделю · до конца сезона ${offer.endSeason}. ${Object.values(offer.bonuses || {}).length ? 'Бонусы указаны в условиях.' : ''}`, 'Подписать контракт', () => {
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
