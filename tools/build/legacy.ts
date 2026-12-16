import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { posix } from 'node:path';

// Keep the release list explicit. Review pages and their assets aren't build inputs.
export const media = new Set([
  'assets/favicon.svg', 'assets/font/fusion.woff2', 'assets/font/LICENSES.txt',
  ...[
    'abacus', 'bike', 'cables', 'cat', 'claw', 'ducks', 'electronics', 'face', 'fire',
    'floppy', 'llama', 'monkey', 'mouse', 'overload', 'pc', 'phone', 'printer', 'queue',
    'snail', 'test', 'truck',
  ].map(name => `assets/photos/${name}.jpg`),
  ...[
    'advent_titan', 'cpp_titan', 'customs_truck', 'eunuch', 'fake3x', 'jingwei',
    'json_bug', 'lojban', 'nomod_orphan', 'opus_gunner', 'rust_crab', 'vulkan_tank',
  ].map(name => `assets/sprites/${name}.svg`),
  'images/AD854B239581B01A86C052AF62B1B8DB.webp', 'images/QQ20261127-213637.gif',
  'images/benchmark.svg', 'images/image.webp',
  ...[1, 2, 3, 4, 6, 7, 8, 9].map(n => `images/image-${n}.webp`),
  ...[
    'aiyo', 'angry', 'bahaha', 'diulei', 'en', 'godzilla', 'hungry', 'nailong',
    'scream1', 'scream2', 'thunder', 'wow', 'yohoho',
  ].map(name => `snd/${name}.mp3`),
]);

type FieldMedia = {
  roster: Record<string,{base:string}>;
  parts: Record<string,{file:string}>;
  backdrops: Record<string,{file:string}>;
};
const field = JSON.parse(readFileSync('media/field/kit.json','utf8')) as FieldMedia;
for (const name of [
  'demo/vendor/planck/planck.min.js', 'demo/vendor/planck/LICENSE.txt',
  'media/field/kit.json', 'media/field/art.json', 'media/field/sound.json',
  'media/units/sources.json','media/units/manifest.json',
  ...Object.keys(field.roster).map(id => 'media/units/assembled/'+id+'.png'),
  'media/field/art/service.png','media/field/art/kickoff.png',
]) media.add(name);
for (const rel of [
  ...Object.values(field.roster).map(row => row.base),
  // The playable game uses the 13 MP3s above. Prototype clips stay local.
  ...[field.parts,field.backdrops].flatMap(group => Object.values(group).map(row => row.file)),
]) {
  const path = posix.normalize(posix.join('media/field',rel));
  if (!/^(media\/(units\/(base|parts)|field\/art)|assets\/photos)\/[\w.-]+\.(png|jpg)$/.test(path))
    throw Error('Unexpected battle asset '+path);
  media.add(path);
}

// Existing browser tests import these by URL and patch the running game's instances.
// Emit entries in the same module graph. Copying raw JS here would create a second game.
export const legacyModules = [
  'src/audio.js', 'src/state.js', 'src/data/accidents.js', 'src/war/catalog.js',
  'src/war/engine.js', 'src/war/field.js', 'src/war/referee.js', 'src/war/research.js',
];

export const legacyWeb: Plugin = {
  name: 'legacy-web',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler(html, { path }) {
      if (path === '/reports.html') {
        // The original classic script remains usable in the file:// export.
        return html.replace('<script src="src/reading.js">', '<script type="module" src="src/reading.js">');
      }
    },
  },
  buildStart() {
    for (const fileName of legacyModules) {
      this.emitFile({ type: 'chunk', id: './' + fileName, fileName, preserveSignature: 'strict' });
    }
  },
  generateBundle(_, bundle) {
    // Vite only discovers static references, not URLs assembled inside the game.
    for (const fileName of media) {
      if (!bundle[fileName]) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(fileName) });
      }
    }
  },
};
