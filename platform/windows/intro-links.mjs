// Compile only the links in the approved article. The deployed WebView cannot
// supply its own destination list, executable, command line or URI scheme.
import {mkdirSync,writeFileSync} from 'node:fs';
import {article} from '../../src/war/arena/intro-article.js';

const pages = new Set();
for (const [,address] of article.matchAll(/href="([^"]+)"[^>]*target="_blank"/g)) {
  const url = new URL(address);
  if (url.username || url.password || url.search || url.hash ||
      !(url.href === 'https://cubk.cn/articles/stop-rewriting-minecraft-stuff-with-llm' ||
        url.href === 'https://github.com/unknowbug/CoreSwap' ||
        url.href === 'https://en.wikipedia.org/wiki/Jason_Voorhees' ||
        url.origin === 'https://zh.wikipedia.org' && /^\/wiki\/(?:%[0-9A-F]{2})+$/.test(url.pathname)))
    throw Error('Unexpected intro link: ' + address);
  pages.add(url.href);
}
if (!pages.size) throw Error('No intro links');
mkdirSync(new URL('./obj/',import.meta.url),{recursive:true});
writeFileSync(new URL('./obj/IntroLinks.cs',import.meta.url), [
  'internal static class IntroLinks {',
  '    internal static readonly string[] Pages = {',
  ...[...pages].map(page=>'        '+JSON.stringify(page)+','),
  '    };',
  '}'
].join('\n'));
