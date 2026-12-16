import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { legacyModules, media } from '../../tools/build/legacy.ts';

const root = new URL('../../', import.meta.url);
const dist = new URL('dist/', root);
const files = new Set(readdirSync(dist, { recursive: true })
  .map(name => name.replaceAll('\\', '/'))
  .filter(name => statSync(new URL(name, dist)).isFile()));

test('only the two pages, bundled JS/CSS and approved game media ship', () => {
  const expected = new Set(['index.html', 'reports.html', ...media, ...legacyModules]);
  for (const name of files) {
    if (expected.delete(name)) continue;
    assert.match(name, /^assets\/[^/]+\.(?:js|css)$/);
  }
  assert.deepEqual([...expected], []);
  for (const name of media) {
    assert.ok(readFileSync(new URL(name, root)).equals(readFileSync(new URL(name, dist))), name);
  }
});

test('legacy test imports retain their original exports', async () => {
  for (const name of legacyModules) {
    const source = await import(new URL(name, root));
    const built = await import(new URL(name, dist));
    assert.deepEqual(Object.keys(built), Object.keys(source), name);
  }
});

test('HTML and CSS references resolve within the same deployment at any depth', () => {
  const pages = ['index.html', 'reports.html'];
  const links = /<(\w+)\b[^>]*?\b(?:src|href)="([^"]+)"/g;
  const cssUrls = /url\(["']?([^"')]+)["']?\)/g;
  for (const deployment of ['/', '/trash-vs-garbage/', '/游戏/本地 版本/']) {
    const base = new URL(deployment, 'https://example.invalid');
    function resolve(ref, from) {
      const target = new URL(ref, from);
      assert.ok(target.href.startsWith(base.href), `${ref} escapes ${base.href}`);
      const name = decodeURIComponent(target.pathname.slice(base.pathname.length));
      assert.ok(files.has(name), `${name} missing from dist`);
      return new URL(name, dist);
    }
    for (const page of pages) {
      const url = new URL(page, base);
      const html = readFileSync(resolve(page, base), 'utf8');
      assert.match(html, /<script type="module"[^>]* src=/);
      assert.match(html, /<link rel="stylesheet"/);
      for (const [, tag, ref] of html.matchAll(links)) {
        if (tag === 'a' && (ref.startsWith('#') || ref.startsWith('https://'))) continue;
        const file = resolve(ref, url);
        if (ref.endsWith('.css')) {
          const content = readFileSync(file, 'utf8');
          for (const [, asset] of content.matchAll(cssUrls)) resolve(asset, new URL(ref, url));
        }
      }
    }
  }
});
