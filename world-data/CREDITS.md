# Источники футбольных данных

База игры использует опубликованные составы и участников шести высших дивизионов и английского Чемпионшипа сезона 2026/27. Это срез сезона с датами исходных ревизий Википедии с 21 сентября по 25 ноября 2026 года. Некоторые наблюдаемые в сезоне игроки могли покинуть клуб после публикации. Игра продолжает карьеру в собственной симуляции с исходными клубами и составами. Клубные эмблемы, фотографии, официальные комплекты формы и реальные результаты в игру не перенесены.

## Составы

- **OpenFootballBase**, выпуск [data‑1.38.1 от 3 декабря 2026 года](https://github.com/florentfougeres/OpenFootballBase-Data/releases/tag/data-1.38.1), автор Florent Fougères и участники проекта. Использованы таблицы `club`, `club_season`, `squad`, `squad_source`. [Словарь данных](https://github.com/florentfougeres/OpenFootballBase-Data/blob/main/docs/en/data-model.md).
- Авторы исходных страниц **Википедии** перечислены в истории каждой страницы. Для каждого клуба в `squads-2026-27.js` есть массив `SOURCES` с точным заголовком, языком, датой и ссылкой на использованную ревизию. Состав и ссылки распространяются по [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) — CC0.
- Для «Ле-Мана» использован состав из [ревизии 241659940 от 25 ноября 2026 года](https://fr.wikipedia.org/w/index.php?oldid=241659940).

Вырезаны персональные данные, которые не используются в игре. Для переключившихся между двумя доступными клубами игроков оставлена подтверждённая команда назначения. Исключены подтверждённые уходы, в том числе [Жозюэ Казимир](https://www.aja.fr/josue-casimir-prete-au-dynamo-moscou/), [Даян Металье](https://www.toulousefc.com/play/blog/2026/08/le-toulouse-football-club-annonce-le-transfert-de-dayann-methalie-a-sunderland), [Терем Моффи](https://www.hsv.de/news/hsv-verpflichtet-terem-moffi), [Ян Гбоо](https://www.toulousefc.com/play/blog/2026/09/yann-gboho-quitte-le-toulouse-football-club-pour-coventry), [Михаэль Грегорич](https://www.fcaugsburg.de/en/article/michael-gregoritsch-joins-fc-augsburg-on-a-permanent-deal-23185) и [Мохамед-Али Шо](https://www.ogcnice.com/index.php/en/article/130730/mohamed-ali-cho-joins-hull-city.html).

Модель меняет отображаемые названия клубов на русскоязычные, присваивает игровые идентификаторы и распределяет футболистов из групп «защитник», «полузащитник», «нападающий» по ролям симуляции. Распределение внутри групп, рейтинги, схемы, тактика и цвета комплектов сделаны для игры. При неизвестной исходной позиции запись остаётся в составе без назначения на игровую роль.

`CLUB_ROWS` содержит идентификатор, лигу, русское имя, сокращение, город, игровую силу, цвета, схему, стиль, дату последней использованной ревизии и имя в базе. `PLAYER_ROWS` содержит идентификатор, имя футболиста, исходную группу, игровую позицию, номер, игровой рейтинг и индекс ревизии в `SOURCES` этого клуба.

## Список участников

Список участников шести чемпионатов сверили со снимком [OpenFootball](https://github.com/openfootball/football.json/tree/master/2026-27), публичное достояние [CC0](https://github.com/openfootball/football.json/blob/master/LICENSE.md). Участников России сверили с навигацией на [официальном сайте РПЛ](https://www.premierliga.ru/clubs/fakel/). Закрытые базы данных, медиа и тексты этих сайтов в игру не включены.

Для Чемпионшипа сверили 24 клуба с [зафиксированным файлом календаря OpenFootball](https://github.com/openfootball/football.json/blob/e6744429ee395bc86f247348c6184bb08d4eb361/2026-27/en.2.json). В исходном файле 46 туров и 552 пары команд. В игре календарь строится заново на 46 туров, а матчи и переходы симулируются. Уэльские клубы «Кардифф Сити», «Суонси Сити» и «Рексем» показаны в этом дивизионе футбольной системы Англии. Из 680 строк OpenFootballBase исключили три записи об ушедших по метке `left_mid`. Опубликованные 677 имён соответствуют ревизиям с 1 по 12 ноября 2026 года. Игровые роли, рейтинги, схемы и комплекты формы смоделированы. Точные ссылки на ревизии и привязка каждого игрока хранятся в [championship-2026-27.js](./championship-2026-27.js).

## Охват игрового среза

| Футбольная система | Дивизион | Клубы | Футболисты |
| --- | --- | ---: | ---: |
| Англия | Премьер-лига | 20 | 576 |
| Англия | Чемпионшип | 24 | 677 |
| Испания | Ла Лига | 20 | 524 |
| Италия | Серия А | 20 | 600 |
| Германия | Бундеслига | 18 | 533 |
| Франция | Лига 1 | 18 | 532 |
| Россия | Премьер-лига | 16 | 459 |
| Всего | 7 | 136 | 3901 |

## Ревизии составов по клубам

### Англия · Премьер-лига

- Арсенал · [2026–27 Arsenal F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384938952) · [Arsenal Football Club 2026-2027 (it, 2026-11-09)](https://it.wikipedia.org/w/index.php?oldid=153278518) · [Saison 2026-2027 de l'Arsenal FC (fr, 2026-11-11)](https://fr.wikipedia.org/w/index.php?oldid=241243495)
- Астон Вилла · [2026–27 Aston Villa F.C. season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385010307) · [Aston Villa Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305642)
- Борнмут · [2026–27 AFC Bournemouth season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384941915) · [Athletic Football Club Bournemouth 2026-2027 (it, 2026-11-12)](https://it.wikipedia.org/w/index.php?oldid=153331781)
- Брайтон · [2026–27 Brighton & Hove Albion F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384844246) · [Brighton & Hove Albion Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305294)
- Брентфорд · [2026–27 Brentford F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384865207) · [Brentford Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305279)
- Ипсвич Таун · [2026–27 Ipswich Town F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384942137) · [Ipswich Town Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305502)
- Ковентри Сити · [2026–27 Coventry City F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384900207) · [Coventry City Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153245578)
- Кристал Пэлас · [2026–27 Crystal Palace F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384941345) · [Crystal Palace Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305467)
- Ливерпуль · [2026–27 Liverpool F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384930978) · [Liverpool Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305445) · [Saison 2026-2027 du Liverpool FC (fr, 2026-10-15)](https://fr.wikipedia.org/w/index.php?oldid=240394453)
- Лидс Юнайтед · [2026–27 Leeds United F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384944083) · [Leeds United Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153252951)
- Манчестер Сити · [2026–27 Manchester City F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384941719) · [Manchester City Football Club 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258885) · [Saison 2026-2027 du Manchester City FC (fr, 2026-11-03)](https://fr.wikipedia.org/w/index.php?oldid=240996084)
- Манчестер Юнайтед · [2026–27 Manchester United F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384872329) · [Manchester United Football Club 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153267583) · [Saison 2026-2027 de Manchester United (fr, 2026-11-08)](https://fr.wikipedia.org/w/index.php?oldid=241155049)
- Ноттингем Форест · [2026–27 Nottingham Forest F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384938144) · [Nottingham Forest Football Club 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258887)
- Ньюкасл Юнайтед · [2026–27 Newcastle United F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384944351) · [Newcastle United Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153253176)
- Сандерленд · [2026–27 Sunderland A.F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384943502) · [Sunderland Association Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305591)
- Тоттенхэм · [2026–27 Tottenham Hotspur F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384943930) · [Tottenham Hotspur Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153252999) · [Saison 2026-2027 du Tottenham Hotspur FC (fr, 2026-11-07)](https://fr.wikipedia.org/w/index.php?oldid=241104603)
- Фулхэм · [2026–27 Fulham F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384944334) · [Fulham Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153253211) · [Saison 2026-2027 du Fulham FC (fr, 2026-10-15)](https://fr.wikipedia.org/w/index.php?oldid=240398630)
- Халл Сити · [2026–27 Hull City A.F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384940307) · [Hull City Association Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153253086)
- Челси · [2026–27 Chelsea F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384943017) · [Chelsea Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305571) · [Saison 2026-2027 du Chelsea FC (fr, 2026-10-12)](https://fr.wikipedia.org/w/index.php?oldid=240309551)
- Эвертон · [2026–27 Everton F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384899735) · [Everton Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153245544)

### Англия · Чемпионшип

- Бирмингем Сити · [Birmingham City Football Club 2026-2027 (it, 2026-11-01)](https://it.wikipedia.org/w/index.php?oldid=153157141)
- Блэкберн Роверс · [2026–27 Blackburn Rovers F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385318464)
- Болтон Уондерерс · [2026–27 Bolton Wanderers F.C. season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385063913)
- Бристоль Сити · [2026–27 Bristol City F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385356578)
- Бёрнли · [Burnley F.C. (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384528057)
- Кардифф Сити · [2026–27 Cardiff City F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385166719)
- Чарльтон Атлетик · [2026–27 Charlton Athletic F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385323114)
- Дерби Каунти · [2026–27 Derby County F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385333748)
- Линкольн Сити · [2026–27 Lincoln City F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385166871)
- Мидлсбро · [2026–27 Middlesbrough F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385264992)
- Миллуолл · [2026–27 Millwall F.C. season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384411083)
- Норвич Сити · [2026–27 Norwich City F.C. season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385010414)
- Портсмут · [2026–27 Portsmouth F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385326172)
- Престон Норт Энд · [2026–27 Preston North End F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385166962)
- Куинз Парк Рейнджерс · [2026–27 Queens Park Rangers F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384770047)
- Шеффилд Юнайтед · [2026–27 Sheffield United F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385166991)
- Саутгемптон · [2026–27 Southampton F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384892223)
- Сток Сити · [2026–27 Stoke City F.C. season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385066053)
- Суонси Сити · [2026–27 Swansea City A.F.C. season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384767440)
- Уотфорд · [2026–27 Watford F.C. season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385010473)
- Вест Бромвич Альбион · [2026–27 West Bromwich Albion F.C. season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384412543)
- Вест Хэм Юнайтед · [2026–27 West Ham United F.C. season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384413030)
- Вулверхэмптон Уондерерс · [2026–27 Wolverhampton Wanderers F.C. season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384673594)
- Рексем · [2026–27 Wrexham A.F.C. season (en, 2026-11-12)](https://en.wikipedia.org/w/index.php?oldid=1385167055)

### Испания · Ла Лига

- Алавес · [2026–27 Deportivo Alavés season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384542416)
- Атлетик Бильбао · [Anexo:Temporada 2026-27 del Athletic Club (es, 2026-11-10)](https://es.wikipedia.org/w/index.php?oldid=176244176) · [2026–27 Athletic Bilbao season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384490698) · [Athletic Club 2026-2027 (it, 2026-10-30)](https://it.wikipedia.org/w/index.php?oldid=153131634)
- Атлетико Мадрид · [2026–27 Atlético Madrid season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384566416) · [Club Atlético de Madrid 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306682)
- Барселона · [Anexo:Temporada 2026-27 del Fútbol Club Barcelona (es, 2026-11-09)](https://es.wikipedia.org/w/index.php?oldid=176224987) · [2026–27 FC Barcelona season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384731905) · [Futbol Club Barcelona 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306702) · [Saison 2026-2027 du FC Barcelone (fr, 2026-11-09)](https://fr.wikipedia.org/w/index.php?oldid=241166641)
- Бетис · [Anexo:Temporada 2026-27 del Real Betis Balompié (es, 2026-11-11)](https://es.wikipedia.org/w/index.php?oldid=176257765) · [2026–27 Real Betis season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384539812) · [Real Betis Balompié 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306502)
- Валенсия · [2026–27 Valencia CF season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384542281) · [Valencia Club de Fútbol 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306818)
- Вильярреал · [2026–27 Villarreal CF season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384538862) · [Villarreal Club de Fútbol 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306625)
- Депортиво · [2026–27 Deportivo de A Coruña season (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384339158) · [Real Club Deportivo de A Coruña 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306955)
- Леванте · [Levante Unión Deportiva (es, 2026-11-10)](https://es.wikipedia.org/w/index.php?oldid=176236998)
- Малага · [2026–27 Málaga CF season (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384338452) · [Málaga Club de Fútbol 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153307109)
- Осасуна · [2026–27 CA Osasuna season (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384339593)
- Райо Вальекано · [2026–27 Rayo Vallecano season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384542917)
- Расинг Сантандер · [2026–27 Racing de Santander season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384401128)
- Реал Мадрид · [Anexo:Temporada 2026-27 del Real Madrid Club de Fútbol (es, 2026-11-08)](https://es.wikipedia.org/w/index.php?oldid=176211602) · [2026–27 Real Madrid CF season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384709897) · [Real Madrid Club de Fútbol 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306873) · [Saison 2026-2027 du Real Madrid (fr, 2026-10-27)](https://fr.wikipedia.org/w/index.php?oldid=240761831)
- Реал Сосьедад · [2026–27 Real Sociedad season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384925521) · [Real Sociedad de Fútbol 2026-2027 (it, 2026-11-12)](https://it.wikipedia.org/w/index.php?oldid=153331785)
- Севилья · [2026–27 Sevilla FC season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384566435) · [Sevilla Fútbol Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153246874)
- Сельта · [2026–27 RC Celta de Vigo season (en, 2026-11-05)](https://en.wikipedia.org/w/index.php?oldid=1383976557) · [Real Club Celta de Vigo 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306574)
- Хетафе · [2026–27 Getafe CF season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384538927) · [Getafe Club de Fútbol 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153306636)
- Эльче · [2026–27 Elche CF season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384498995)
- Эспаньол · [2026–27 RCD Espanyol season (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384339210)

### Италия · Серия А

- Аталанта · [Atalanta Bergamasca Calcio 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305753) · [2026–27 Atalanta BC season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384696419)
- Болонья · [Bologna Football Club 1909 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258996) · [2026–27 Bologna FC 1909 season (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384334910)
- Венеция · [Venezia Football Club 2026-2027 (it, 2026-11-11)](https://it.wikipedia.org/w/index.php?oldid=153311431) · [2026–27 Venezia FC season (en, 2026-11-02)](https://en.wikipedia.org/w/index.php?oldid=1383419112)
- Дженоа · [Genoa Cricket and Football Club 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305733) · [2026–27 Genoa CFC season (en, 2026-10-10)](https://en.wikipedia.org/w/index.php?oldid=1379595042)
- Интер · [Football Club Internazionale Milano 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305161) · [2026–27 Inter Milan season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384549575)
- Кальяри · [Cagliari Calcio 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153259717)
- Комо · [Como 1907 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305831) · [2026–27 Como 1907 season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384945220)
- Лацио · [Società Sportiva Lazio 2026-2027 (it, 2026-11-09)](https://it.wikipedia.org/w/index.php?oldid=153291674) · [2026–27 SS Lazio season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384539876)
- Лечче · [Unione Sportiva Lecce 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258971)
- Милан · [Associazione Calcio Milan 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305710) · [2026–27 AC Milan season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1384961604)
- Монца · [Associazione Calcio Monza 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305793) · [2026–27 AC Monza season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384702226)
- Наполи · [Società Sportiva Calcio Napoli 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153295603) · [2026–27 SSC Napoli season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384696473)
- Парма · [Parma Calcio 1913 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153259007)
- Рома · [Associazione Sportiva Roma 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153269781) · [2026–27 AS Roma season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384944870)
- Сассуоло · [Unione Sportiva Sassuolo Calcio 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153302248)
- Торино · [Torino Football Club 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258959)
- Удинезе · [Udinese Calcio 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153250043)
- Фиорентина · [ACF Fiorentina 2026-2027 (it, 2026-11-09)](https://it.wikipedia.org/w/index.php?oldid=153287599) · [2026–27 ACF Fiorentina season (en, 2026-11-05)](https://en.wikipedia.org/w/index.php?oldid=1383820932)
- Фрозиноне · [Frosinone Calcio 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258935)
- Ювентус · [Juventus Football Club 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153272098) · [2026–27 Juventus FC season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384590647)

### Германия · Бундеслига

- Айнтрахт Франкфурт · [2026–27 Eintracht Frankfurt season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385010346) · [Eintracht Frankfurt 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153252573)
- Аугсбург · [2026–27 FC Augsburg season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384858343)
- Бавария · [2026–27 FC Bayern Munich season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385010353) · [Fußball-Club Bayern München 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153252515) · [Saison 2026-2027 du Bayern Munich (fr, 2026-11-01)](https://fr.wikipedia.org/w/index.php?oldid=240911553)
- Байер Леверкузен · [2026–27 Bayer 04 Leverkusen season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384605055) · [Bayer 04 Leverkusen Fußball 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305082)
- Боруссия Дортмунд · [2026–27 Borussia Dortmund season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1384952724) · [Ballspielverein Borussia 09 Dortmund 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153252464) · [Saison 2026-2027 du Borussia Dortmund (fr, 2026-11-09)](https://fr.wikipedia.org/w/index.php?oldid=241189226)
- Боруссия Мёнхенгладбах · [2026–27 Borussia Mönchengladbach season (en, 2026-11-06)](https://en.wikipedia.org/w/index.php?oldid=1384156934)
- Вердер Бремен · [2026–27 SV Werder Bremen season (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384371190)
- Гамбург · [Hamburger Sport-Verein 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153245397)
- Кёльн · [2026–27 1. FC Köln season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384605039)
- Майнц 05 · [2026–27 1. FSV Mainz 05 season (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384302284)
- Падерборн 07 · [SC Paderborn 07 (en, 2026-11-02)](https://en.wikipedia.org/w/index.php?oldid=1383335349)
- РБ Лейпциг · [2026–27 RB Leipzig season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384578134) · [RasenBallsport Leipzig 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153252634)
- Унион Берлин · [2026–27 1. FC Union Berlin season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384537631)
- Фрайбург · [2026–27 SC Freiburg season (en, 2026-10-31)](https://en.wikipedia.org/w/index.php?oldid=1383030061) · [Sport-Club Freiburg 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305122)
- Хоффенхайм · [2026–27 TSG 1899 Hoffenheim season (en, 2026-11-05)](https://en.wikipedia.org/w/index.php?oldid=1383962877) · [Turn- und Sportgemeinschaft 1899 Hoffenheim 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305247)
- Шальке 04 · [2026–27 FC Schalke 04 season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384692032) · [Fußball-Club Gelsenkirchen-Schalke 04 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305208)
- Штутгарт · [2026–27 VfB Stuttgart season (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384556464) · [Verein für Bewegungsspiele Stuttgart 1893 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258871)
- Эльферсберг · [2026–27 SV Elversberg season (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384833987)

### Франция · Лига 1

- Анже · [Angers Sporting Club de l'Ouest (fr, 2026-10-17)](https://fr.wikipedia.org/w/index.php?oldid=240458345)
- Брест · [Saison 2026-2027 du Stade brestois 29 (fr, 2026-11-11)](https://fr.wikipedia.org/w/index.php?oldid=241239450)
- Гавр · [Saison 2026-2027 du Havre Athletic Club (fr, 2026-09-21)](https://fr.wikipedia.org/w/index.php?oldid=239703694) · [2026–27 Le Havre AC season (en, 2026-11-01)](https://en.wikipedia.org/w/index.php?oldid=1383143355)
- Ланс · [Saison 2026-2027 du Racing Club de Lens (fr, 2026-11-10)](https://fr.wikipedia.org/w/index.php?oldid=241210913) · [RC Lens (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384891076) · [Racing Club de Lens 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305023)
- Ле-Ман · [Saison 2026-2027 du Mans Football Club (fr, 2026-11-25)](https://fr.wikipedia.org/w/index.php?oldid=241659940)
- Лилль · [Saison 2026-2027 du LOSC Lille (fr, 2026-11-08)](https://fr.wikipedia.org/w/index.php?oldid=241154640) · [2026–27 Lille OSC season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384600079) · [LOSC Lille 2026-2027 (it, 2026-11-09)](https://it.wikipedia.org/w/index.php?oldid=153289530)
- Лион · [Saison 2026-2027 de l'Olympique lyonnais (fr, 2026-11-10)](https://fr.wikipedia.org/w/index.php?oldid=241204000) · [2026–27 Olympique Lyonnais season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385010434) · [Olympique Lyonnais 2026-2027 (it, 2026-11-12)](https://it.wikipedia.org/w/index.php?oldid=153331778)
- Лорьян · [Football Club de Lorient (fr, 2026-11-06)](https://fr.wikipedia.org/w/index.php?oldid=241081634)
- Марсель · [Saison 2026-2027 de l'Olympique de Marseille (fr, 2026-11-09)](https://fr.wikipedia.org/w/index.php?oldid=241191697) · [2026–27 Olympique de Marseille season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1385010428) · [Olympique de Marseille 2026-2027 (it, 2026-11-10)](https://it.wikipedia.org/w/index.php?oldid=153305005)
- Монако · [Saison 2026-2027 de l'AS Monaco FC (fr, 2026-11-05)](https://fr.wikipedia.org/w/index.php?oldid=241060548) · [2026–27 AS Monaco FC season (en, 2026-11-11)](https://en.wikipedia.org/w/index.php?oldid=1384959317) · [Association Sportive de Monaco Football Club 2026-2027 (it, 2026-11-09)](https://it.wikipedia.org/w/index.php?oldid=153290684)
- Ницца · [Olympique Gymnaste Club de Nice Côte d'Azur 2026-2027 (it, 2026-11-09)](https://it.wikipedia.org/w/index.php?oldid=153290592)
- Осер · [Association de la jeunesse auxerroise (fr, 2026-10-15)](https://fr.wikipedia.org/w/index.php?oldid=240402660)
- Пари Сен-Жермен · [Saison 2026-2027 du Paris Saint-Germain (fr, 2026-11-08)](https://fr.wikipedia.org/w/index.php?oldid=241149162) · [2026–27 Paris Saint-Germain FC season (en, 2026-11-09)](https://en.wikipedia.org/w/index.php?oldid=1384610981) · [Paris Saint-Germain Football Club 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258848)
- Париж · [Utilisateur:Espérance0/Saison 2026-2027 du Paris Football Club (fr, 2026-11-10)](https://fr.wikipedia.org/w/index.php?oldid=241215818) · [Paris Football Club 2026-2027 (it, 2026-11-08)](https://it.wikipedia.org/w/index.php?oldid=153258841)
- Ренн · [Saison 2026-2027 du Stade rennais FC (fr, 2026-11-11)](https://fr.wikipedia.org/w/index.php?oldid=241249054) · [2026–27 Stade Rennais FC season (en, 2026-10-30)](https://en.wikipedia.org/w/index.php?oldid=1382877337) · [Stade Rennais Football Club 2026-2027 (it, 2026-11-09)](https://it.wikipedia.org/w/index.php?oldid=153289564)
- Страсбур · [Saison 2026-2027 du Racing Club de Strasbourg Alsace (fr, 2026-11-08)](https://fr.wikipedia.org/w/index.php?oldid=241154612) · [RC Strasbourg Alsace (en, 2026-11-10)](https://en.wikipedia.org/w/index.php?oldid=1384833542) · [Racing Club de Strasbourg Alsace 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153245190)
- Труа · [ES Troyes AC (en, 2026-09-28)](https://en.wikipedia.org/w/index.php?oldid=1377254275)
- Тулуза · [Saison 2026-2027 du Toulouse Football Club (fr, 2026-11-06)](https://fr.wikipedia.org/w/index.php?oldid=241093499) · [Toulouse Football Club 2026-2027 (it, 2026-11-07)](https://it.wikipedia.org/w/index.php?oldid=153245182)

### Россия · Премьер-лига

- Акрон · [FC Akron Tolyatti (en, 2026-09-22)](https://en.wikipedia.org/w/index.php?oldid=1376163950)
- Ахмат · [FC Akhmat Grozny (en, 2026-11-19)](https://en.wikipedia.org/w/index.php?oldid=1386544581)
- Балтика · [FC Baltika Kaliningrad (en, 2026-11-08)](https://en.wikipedia.org/w/index.php?oldid=1384551068)
- Динамо Махачкала · [FC Dynamo Makhachkala (en, 2026-11-20)](https://en.wikipedia.org/w/index.php?oldid=1386774152)
- Динамо Москва · [FC Dynamo Moscow (en, 2026-10-30)](https://en.wikipedia.org/w/index.php?oldid=1382860806)
- Зенит · [FC Zenit Saint Petersburg (en, 2026-11-03)](https://en.wikipedia.org/w/index.php?oldid=1383637325)
- Краснодар · [FC Krasnodar (en, 2026-10-10)](https://en.wikipedia.org/w/index.php?oldid=1379584561)
- Крылья Советов · [PFC Krylia Sovetov Samara (en, 2026-11-18)](https://en.wikipedia.org/w/index.php?oldid=1386405520)
- Локомотив · [FC Lokomotiv Moscow (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384234062)
- Оренбург · [FC Orenburg (en, 2026-11-18)](https://en.wikipedia.org/w/index.php?oldid=1386408327)
- Родина · [FC Rodina Moscow (en, 2026-11-20)](https://en.wikipedia.org/w/index.php?oldid=1386801762)
- Ростов · [FC Rostov (en, 2026-10-28)](https://en.wikipedia.org/w/index.php?oldid=1382476901)
- Рубин · [FC Rubin Kazan (en, 2026-10-24)](https://en.wikipedia.org/w/index.php?oldid=1381774952)
- Спартак · [FC Spartak Moscow (en, 2026-11-05)](https://en.wikipedia.org/w/index.php?oldid=1383887514)
- Факел · [FC Fakel Voronezh (en, 2026-11-05)](https://en.wikipedia.org/w/index.php?oldid=1383914863)
- ЦСКА · [PFC CSKA Moscow (en, 2026-11-07)](https://en.wikipedia.org/w/index.php?oldid=1384231729)

## Дополнение 3.0 • Вторые дивизионы

Для [дополнительных составов](tiers-2026-27.js) использованы OpenFootballBase-Data 1.38.1 и авторы Википедии, лицензия [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Файл TIER_SOURCES содержит 81 запись ревизий со ссылками на исходную статью, её язык, тему и дату правки от 1 сентября по 12 ноября 2026 года. Даты проверены через Wikimedia API. Для авторства доступна история статьи по каждой ссылке. Годы рождения из таблицы birth этого выпуска используются только для тех футболистов, для которых есть соответствие Wikidata. В отсутствие года рождения моделируется остаток спортивной карьеры без указания вымышленного возраста в профиле. Данные не содержат фактических составов молодёжных команд.

| Страна | Дивизион | Клубы | Записи состава |
|---|---|---:|---:|
| Испания | Сегунда | 22 | 593 |
| Италия | Серия B | 20 | 611 |
| Германия | Вторая Бундеслига | 18 | 522 |
| Франция | Лига 2 | 18 | 479 |
| Всего вместе с предыдущим выпуском | 11 дивизионов | 214 | 6 106 |

В [импортёре](../scripts/import-tiers.py) сохранены преобразования исходной базы. Идентификаторы без надёжной привязки Wikidata остаются локальными. Из 2 233 строк этих четырёх лиг после фильтра ухода исключили 28 регистраций с совпадающими идентификаторами между клубами. В случае пересечения со старой базой сохранена запись старой базы. При конфликте внутри новых дивизионов исключены обе новые строки. Составы могут быть неполными. Однофамильцы с разными идентификаторами остаются в составах. Будущие переходы, сила, смена тактики, игровые академии и регламент соревнований являются симуляцией. Персонажи с меткой «Юниор» сгенерированы в игре.
