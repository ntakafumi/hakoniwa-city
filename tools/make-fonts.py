#!/usr/bin/env python3
"""Builds src/fonts.js: the five sign faces, cut down to the characters the town writes (every non-ASCII character in src/trades.js and
presets/*.json signs, plus digits), as WOFF in base64.  python3 tools/make-fonts.py <dir with the five .ttf files>
The faces (SIL Open Font License 1.1, from github.com/google/fonts): Yuji Syuku, Dela Gothic One, M PLUS Rounded 1c ExtraBold, Kaisei Decol Bold, Potta One."""
import sys, os, io, base64, json, glob
from fontTools import subset
from fontTools.ttLib import TTFont
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); src = sys.argv[1]
text = open(os.path.join(root, 'src', 'trades.js'), encoding='utf8').read() + open(os.path.join(root, 'src', 'buildings.js'), encoding='utf8').read() + open(os.path.join(root, 'src', 'textures.js'), encoding='utf8').read() + open(os.path.join(root, 'src', 'scatter.js'), encoding='utf8').read()
for p in glob.glob(os.path.join(root, 'presets', '*.json')): text += json.dumps(json.load(open(p, encoding='utf8')).get('signs', {}), ensure_ascii=False)
chars = sorted({c for c in text if ord(c) > 0x2E7F and not 0xFF00 <= ord(c) <= 0xFFEF} | set('0123456789〒・ー'))
faces = [('HK Brush', 'YujiSyuku-Regular.ttf'), ('HK Heavy', 'DelaGothicOne-Regular.ttf'), ('HK Round', 'MPLUSRounded1c-ExtraBold.ttf'), ('HK Retro', 'KaiseiDecol-Bold.ttf'), ('HK Pop', 'PottaOne-Regular.ttf')]
out = ['// Made by tools/make-fonts.py. The lettering of the town\'s signs: five faces cut down to the characters the town writes (' + str(len(chars)) + ' of them).',
       '// Yuji Syuku, Dela Gothic One, M PLUS Rounded 1c, Kaisei Decol, Potta One: SIL Open Font License 1.1 (see THIRD_PARTY_FONTS.md).', 'const DATA = {']
for name, file in faces:
    f = TTFont(os.path.join(src, file)); opt = subset.Options(); opt.layout_features = []; opt.name_IDs = [1, 2]; opt.notdef_outline = True; opt.hinting = False; opt.desubroutinize = True
    s = subset.Subsetter(opt); s.populate(text=''.join(chars)); s.subset(f); missing = [c for c in chars if ord(c) not in f.getBestCmap()]
    f.flavor = 'woff'; b = io.BytesIO(); f.save(b); print(name, len(b.getvalue()), 'bytes', 'missing:', ''.join(missing))
    out.append(f"  '{name}': '{base64.b64encode(b.getvalue()).decode()}',")
out += ['};', '''// Resolves when the faces can be drawn with (at once where there is no page: tests, the headless export).
export const fontsReady = (typeof FontFace === 'undefined' || typeof document === 'undefined') ? Promise.resolve(false)
  : Promise.all(Object.entries(DATA).map(([name, b64]) => new FontFace(name, `url(data:font/woff;base64,${b64})`).load().then(face => document.fonts.add(face)))).then(() => true, () => false);''', '']
open(os.path.join(root, 'src', 'fonts.js'), 'w', encoding='utf8').write('\n'.join(out))
