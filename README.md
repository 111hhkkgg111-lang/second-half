# Второй тайм

Версия браузерной футбольной карьеры 3.0.0-alpha.2.

## GitHub Pages

Рабочая сборка разворачивается GitHub Actions из каталога `dist`. При первом запуске владелец репозитория должен один раз открыть Settings → Pages и установить Build and deployment → GitHub Actions: `GITHUB_TOKEN` в workflow не может создать Pages site. После этого workflow запускается после каждого push в `main`.

## Локальная проверка

```sh
node tests/match-rules.mjs
node tests/alpha-gameplay.mjs
node tests/match-links.mjs
node tests/football-ai.mjs
node tests/match-collision.mjs
node tests/match-balance.mjs
node tests/career-paths.mjs
node build-static.mjs
node tests/static-build.mjs
```

Балансный сценарий выполняет 10 полных матчей на каждый уровень по умолчанию. Для расширенного прогона используйте `MATCH_SAMPLES=100 node tests/match-balance.mjs`.
