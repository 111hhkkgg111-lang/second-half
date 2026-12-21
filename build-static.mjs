import { cp, mkdir, readdir, rm } from 'node:fs/promises';

const root = new URL('./', import.meta.url);
const dist = new URL('dist/', root);
const modules = [
  'index.html', 'styles.css', 'match.css', 'app.js', 'career.js',
  'match.js', 'pitch-view.js', 'match-art.js', 'match-audio.js', 'world.js',
  'footballer-ai.js',
  'competitions.js', 'economy.js', 'social.js',
  'athlete-editor.js', 'camera.js', 'venue.js', 'pyramid.js', 'phone.js', 'phone-art.js', 'phone.css', 'slots.js', 'slots.css',
];
const assetFiles = [
  'mark.svg', 'career-hero.webp', 'kickoff-night.webp', 'player-portrait.webp',
  'player-portrait-2.webp', 'player-portrait-3.webp',
];

await rm(dist, { recursive: true, force: true });
await mkdir(new URL('assets/', dist), { recursive: true });
for (const path of modules) {
  await cp(new URL(path, root), new URL(path, dist));
}
for (const name of assetFiles) {
  await cp(new URL('assets/' + name, root), new URL('assets/' + name, dist));
}

const dataDir = new URL('world-data/', root);
const dataFiles = await readdir(dataDir).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
if (dataFiles.length) {
  const outputData = new URL('world-data/', dist);
  await mkdir(outputData);
  for (const name of dataFiles.filter((file) => /\.(?:js|json|txt|md|html)$/.test(file))) {
    await cp(new URL(name, dataDir), new URL(name, outputData));
  }
}
