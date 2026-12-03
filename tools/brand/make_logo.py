# Hakoniwa family lettering — the same hand as the title of TakaBounce Campus 3D: every letter is drawn here as strokes (no font is used, so there
# is no font licence to think about, and the SVG looks the same everywhere). The family name is cream, the product's own word yellow, the outline
# dark teal, and a small coral box (hako) comes to rest over the last word along a dotted arc.
# Run from the repository root:  python3 tools/brand/make_logo.py   → docs/logo/hakoniwa-<product>.svg, -ink.svg, -white.svg
import math, os
CAP = 100
L = {  # name: (width, [path data]) in a box whose baseline is y=100 and cap top y=0 (x-height top y=42)
 'H': (62, ['M0,0 V100', 'M62,0 V100', 'M0,50 H62']),
 'a': (54, ['M52,69 a26,27 0 1 0 -52,0 a26,27 0 1 0 52,0', 'M52,42 V100']),
 'k': (50, ['M0,0 V100', 'M46,42 L2,74', 'M19,61 L50,100']),
 'o': (54, ['M54,69 a27,27 0 1 0 -54,0 a27,27 0 1 0 54,0']),
 'n': (50, ['M0,42 V100', 'M0,66 a24,24 0 0 1 48,0 V100']),
 'i': (10, ['M5,44 V100', 'M5,13 V14']),
 'w': (78, ['M0,42 L18,100 L39,52 L60,100 L78,42']),
 'C': (60, ['M56,22 A34,50 0 1 0 56,78']),
 't': (40, ['M16,10 V78 a22,22 0 0 0 22,22', 'M0,42 H36']),
 'y': (52, ['M0,42 L27,98', 'M52,42 L22,132']),
 'P': (56, ['M0,0 V100', 'M0,0 H28 a27,27 0 0 1 0,54 H0']),
 'e': (60, ['M3,68 H58 A29,29 0 1 0 51.2,86.6']),
 'p': (54, ['M0,42 V132', 'M0,69 a27,27 0 1 0 54,0 a27,27 0 1 0 -54,0']),
 'l': (10, ['M5,0 V100']),
 'T': (64, ['M0,0 H64', 'M32,0 V100']),
 'r': (36, ['M0,42 V100', 'M0,68 C2,52 18,42 36,48']),
 'f': (40, ['M40,8 a22,22 0 0 0 -22,22 V100', 'M0,42 H36']),
 'c': (48, ['M46,50 A27,27 0 1 0 46,88']),
 'A': (70, ['M0,100 L35,0 L70,100', 'M16,62 H54']),
 'I': (10, ['M5,0 V100']),
 'M': (84, ['M0,100 V0 L42,60 L84,0 V100']),
 'E': (54, ['M54,0 H0 V100 H54', 'M0,50 H44']),
 'm': (82, ['M0,42 V100', 'M0,64 a20,22 0 0 1 40,0 V100', 'M40,64 a20,22 0 0 1 40,0 V100']),
 'g': (54, ['M52,69 a26,27 0 1 0 -52,0 a26,27 0 1 0 52,0', 'M52,42 V108 a25,24 0 0 1 -46,12']),
 'b': (54, ['M0,0 V100', 'M0,69 a27,27 0 1 0 54,0 a27,27 0 1 0 -54,0']),
 '2': (56, ['M4,24 C10,-6 56,-4 52,28 C50,48 22,66 2,100 H56']),
 ' ': (34, []),
}
def word(text, gap, seed):
    x = 0; out = []
    for i, ch in enumerate(text):
        w, paths = L[ch]; r = math.sin((i + 1) * 12.9898 + seed) * 43758.5453; r -= math.floor(r)   # the same small bounce every time it is made
        dy = -round(r * 8) if i % 2 else round(r * 2) - 1; rot = round((r - 0.5) * 7)
        out.append((ch, x, dy, rot, w, paths)); x += w + gap
    return out, x - gap
def draw(letters, sx, sy, scale, stroke, fill, outline, shade, extra_out=14, hi='#ffffff'):
    g = []
    for layer in ('shadow', 'outline', 'fill', 'shine'):
        for ch, x, dy, rot, w, paths in letters:
            if not paths: continue
            t = f'translate({sx + x * scale:.1f},{sy + dy * scale:.1f}) scale({scale}) rotate({rot},{w / 2},60)'; d = ' '.join(paths)
            if layer == 'shadow': g.append(f'<path d="{d}" transform="translate(5,8) {t}" stroke="{shade}" stroke-opacity=".28" stroke-width="{stroke + extra_out}"/>')
            if layer == 'outline': g.append(f'<path d="{d}" transform="{t}" stroke="{outline}" stroke-width="{stroke + extra_out}"/>')
            if layer == 'fill': g.append(f'<path d="{d}" transform="{t}" stroke="{fill}" stroke-width="{stroke}"/>')
            if layer == 'shine': g.append(f'<path d="{d}" transform="translate(-2.2,-2.6) {t}" stroke="{hi}" stroke-opacity=".38" stroke-width="{stroke * 0.18:.1f}"/>')
    return '\n'.join(g)
def logo(product, mono=None, family='Hakoniwa', mid=None):
    # mid: a small coral word between the two (the 2 of Image2Playable)
    fam, wf = word(family, 25, 1.0); prod, wp = word(product, 25, 2.0 + len(product))
    midl, wm = word(mid, 25, 5.0) if mid else ([], 0)
    gapw = 40 + ((wm + 30) if mid else 0); pad = 46; top = 62; width = wf + gapw + wp + pad * 2; height = top + 132 + pad
    ink = mono or '#1f4d52'
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {height:.0f}" width="{width:.0f}" height="{height:.0f}" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="{family}{mid or " "}{product}">', f'<title>{family}{mid or " "}{product}</title>']
    if mono:
        for letters, sx in ((fam, pad), (midl, pad + wf + 34), (prod, pad + wf + gapw)):
            for ch, x, dy, rot, w, paths in letters:
                if paths: parts.append(f'<path d="{" ".join(paths)}" transform="translate({sx + x:.1f},{top + dy:.1f}) rotate({rot},{w / 2},60)" stroke="{ink}" stroke-width="24"/>')
    else:
        parts.append(draw(fam, pad, top, 1.0, 22, '#fffaf0', ink, '#12383c'))
        parts.append(draw(prod, pad + wf + gapw, top, 1.0, 22, '#ffd76a', ink, '#12383c', hi='#fff6cf'))
        if mid: parts.append(draw(midl, pad + wf + 34, top, 1.0, 22, '#ff9d73', ink, '#12383c', hi='#ffe0cf'))
        # the box (hako): a small coral box coming to rest over the product's word, and the arc it has come along
        bx = pad + wf + gapw + wp * (0.5 if mid else 0.42); arc = [(bx + i * 26, top - 30 - (14 - (i - 2) ** 2 * 3.2)) for i in range(5)]
        for i, (x, y) in enumerate(arc[:-1]): parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{3.2 + i * 0.9:.1f}" fill="{ink}" fill-opacity="{0.25 + i * 0.15:.2f}"/>')
        x, y = arc[-1]; parts.append(f'<g transform="translate({x + 4:.1f},{y + 4:.1f}) rotate(12)"><rect x="-15" y="-15" width="30" height="30" rx="7" fill="{ink}"/><rect x="-10.5" y="-10.5" width="21" height="21" rx="4.5" fill="#ff7f66"/><rect x="-7.5" y="-7.5" width="7" height="5" rx="2.2" fill="#fff" fill-opacity=".7"/></g>')
    parts.append('</svg>'); return '\n'.join(parts)
out = os.path.join('docs', 'logo'); os.makedirs(out, exist_ok=True)
for product in ('City', 'People', 'Traffic', 'AIME'):
    for suffix, mono in (('', None), ('-ink', '#1f4d52'), ('-white', '#ffffff')):
        open(os.path.join(out, f'hakoniwa-{product.lower()}{suffix}.svg'), 'w').write(logo(product, mono))
# the same hand for Image2Playable (its own repository):  python3 tools/brand/make_logo.py --image2playable <folder>
import sys
if '--image2playable' in sys.argv:
    out = sys.argv[sys.argv.index('--image2playable') + 1]; os.makedirs(out, exist_ok=True)
    for suffix, mono in (('', None), ('-ink', '#1f4d52'), ('-white', '#ffffff')):
        open(os.path.join(out, f'image2playable{suffix}.svg'), 'w').write(logo('Playable', mono, family='Image', mid='2'))
print('ok')
