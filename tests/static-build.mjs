import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist');
const exists = async file => stat(path.join(root, file)).then(() => true, () => false);
assert.equal(await exists('index.html'), true, 'static build should include its entry page');
const files = await readdir(root, { withFileTypes: true });
const scripts = files.filter(entry => entry.isFile() && entry.name.endsWith('.js')).map(entry => entry.name);
assert.ok(scripts.includes('footballer-ai.js'), 'new match AI module must be copied into Pages build');
for (const name of scripts) {
  const source = await readFile(path.join(root, name), 'utf8');
  const imports = [...source.matchAll(/from\s+["']\.\/([^"']+)["']/g)].map(([, specifier]) => specifier);
  for (const specifier of imports) {
    assert.equal(await exists(specifier), true, `${name} imports ${specifier}, which is missing from dist`);
  }
}
const html = await readFile(path.join(root, 'index.html'), 'utf8');
for (const [, asset] of html.matchAll(/(?:src|href)=["']\.\/([^"']+)["']/g)) {
  assert.equal(await exists(asset), true, `entry page references missing ${asset}`);
}
console.log(`Static package verified: ${scripts.length} JavaScript modules and all relative entry assets are present.`);
