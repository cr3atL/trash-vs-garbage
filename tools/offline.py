"""Build a file:// playable directory and zip without installing a bundler.

python tools/offline.py OUTSIDE_REPOSITORY
"""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]


def data(kind, raw):
    return 'data:' + kind + ';base64,' + b64encode(raw).decode('ascii')


def package(base):
    out = base / 'TrashWar'
    if out.resolve().is_relative_to(ROOT):
        raise ValueError('Choose an output directory outside this checkout.')
    if out.exists() and not (out / 'TrashWar.version').is_file():
        raise ValueError('Choose an empty output directory.')
    modules = {}
    sounds = {p.stem: data('audio/mpeg', p.read_bytes()) for p in (ROOT / 'snd').glob('*.mp3')}
    # Local-file ES modules and fetch are restricted in modern browsers.
    # Keep module identities and cycles using one import map of data URLs.
    for path in sorted((ROOT / 'src').rglob('*.js')):
        if path.name in {'reading.js','review.js'}:
            continue
        def rewrite(m):
            dependency = (path.parent / m[2]).resolve()
            if not dependency.is_file():
                raise FileNotFoundError(dependency)
            return m[1] + 'game/' + dependency.relative_to(ROOT).as_posix()
        source = re.sub(r"""((?:\bfrom\s*|\bimport\s*\(\s*)['"])(\.\.?/[^'"]+\.js)""", rewrite, path.read_text('utf-8'))
        if path.name == 'audio.js':
            needle = 'fetch(' + chr(96) + 'snd/$' + '{name}.mp3' + chr(96) + ')'
            if needle not in source:
                raise ValueError('Audio pack loader changed.')
            source = 'const sounds=' + json.dumps(sounds) + ';\n' + source.replace(needle, 'fetch(sounds[name])')
        modules['game/' + path.relative_to(ROOT).as_posix()] = data('text/javascript', source.encode('utf-8'))
    kit = json.loads((ROOT / 'media/field/kit.json').read_text('utf-8'))
    inline = json.dumps(kit).replace('<', r'\u003c')
    entry = '<script type="application/json" id="field-kit">' + inline + '</script>'
    entry += '<script type="importmap">' + json.dumps({'imports': modules}) + '</script>'
    entry += '<script type="module">import "game/src/app.js";</script>'
    html, hits = re.subn(r'<script type="module" src="src/app\.js[^"]*"></script>', lambda _: entry, (ROOT/'index.html').read_text('utf-8'))
    assert hits == 1
    files = {'index.html': html.encode('utf-8'), 'TrashWar.version': b'1\n'}
    paths = ['style.css','stage.css','reports.css','reports.html','src/reading.js','snd/angry.mp3']
    for folder in ('assets','images'):
        paths.extend(p.relative_to(ROOT).as_posix() for p in (ROOT / folder).rglob('*')
                     if p.suffix.lower() in ['.svg','.jpg','.png','.webp','.gif','.woff2','.txt'])
    paths.extend([
        'src/war/arena/hud/skin.css', 'demo/vendor/planck/planck.min.js', 'demo/vendor/planck/LICENSE.txt',
        'media/field/kit.json','media/field/art.json','media/field/sound.json',
        'media/units/sources.json','media/units/manifest.json',
        'media/field/art/service.png','media/field/art/kickoff.png','src/war/arena/hud/intro.css',
        *(f'media/units/assembled/{key}.png' for key in kit['roster']),
    ])
    # The playable game's MP3 pack is already embedded in audio.js above.
    for group in ('roster','parts','backdrops'):
        for row in kit[group].values():
            file = row['base' if group == 'roster' else 'file']
            source = (ROOT / 'media/field' / file).resolve()
            paths.append(source.relative_to(ROOT).as_posix())
    for rel in sorted(set(paths)):
        files[rel] = (ROOT / rel).read_bytes()
    out.mkdir(parents=True, exist_ok=True)
    target = base / 'TrashWar.zip'
    with ZipFile(target,'w',ZIP_DEFLATED) as archive:
        for rel, content in files.items():
            dest = out / rel
            if not dest.resolve().is_relative_to(out.resolve()):
                raise ValueError('Unexpected output path')
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(content)
            archive.writestr('TrashWar/' + rel,content)
    print(len(modules), 'modules,', len(files), 'files,',target.stat().st_size,'bytes')
    print(out / 'index.html')
    print(target)


if __name__ == '__main__':
    package(Path(sys.argv[1]).resolve())
