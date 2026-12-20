# Второй тайм

Версия браузерной футбольной карьеры 3.0.0-alpha.1.

## GitHub Pages

Рабочая сборка разворачивается GitHub Actions из каталога `dist`. Зайдите в Settings → Pages и установите Build and deployment → GitHub Actions. Workflow запускается после каждого push в `main`.

## Локальная проверка

```sh
node tests/match-rules.mjs
node tests/alpha-gameplay.mjs
node tests/match-links.mjs
node tests/career-paths.mjs
node build-static.mjs
```
