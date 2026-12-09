"""
app/pipeline/fonts.py —— 字体子集化微服务：自动扫描全站三层架构出现的所有汉字与标点，
按需裁剪自托管 Noto Serif SC / Noto Sans SC 可变字体（保留竖排排版特性）。

用法：
    python app/pipeline/fonts.py ../_fonts-src
"""
import glob, os, re, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '..', '_fonts-src')

SCAN_PATTERNS = [
    '*.html',
    'series/*.html',
    'assets/*.js',
    'data/**/*.mjs',
    'data/**/*.md',
    'presentation/effects/*.js',
]

text = set()
for pat in SCAN_PATTERNS:
    for f in glob.glob(os.path.join(ROOT, pat), recursive=True):
        if os.path.basename(f) == 'proof.html':
            continue
        s = open(f, encoding='utf-8').read()
        s = re.sub(r'<script type="application/ld\+json">.*?</script>', '', s, flags=re.S)
        s = re.sub(r'<script type="application/json" id="decor-motifs">.*?</script>', '', s, flags=re.S)
        text |= set(s)

text |= set(map(chr, range(0x20, 0x7f)))
text |= set('，。、；：？！…—–·「」『』（）《》〈〉“”‘’　→←↑↓×／％')
text = ''.join(sorted(c for c in text if ord(c) >= 0x20))

FONTS = [
    ('NotoSerifSC-VF.ttf', 'serif.woff2', (200, 400)),
    ('NotoSansSC-VF.ttf', 'sans.woff2', (300, 400)),
]
os.makedirs(os.path.join(ROOT, 'fonts'), exist_ok=True)
CHARS = os.path.join(ROOT, 'fonts', 'chars.txt')

have = open(CHARS, encoding='utf-8').read() if os.path.exists(CHARS) else ''
if set(text) <= set(have) and all(os.path.exists(os.path.join(ROOT, 'fonts', o)) for _, o, _ in FONTS):
    print(f'fonts        已包含全部 {len(set(text))} 字，不用重做')
    sys.exit(0)

open(CHARS, 'w', encoding='utf-8').write(text)
for src, out, (lo, hi) in FONTS:
    font = TTFont(os.path.join(SRC, src), lazy=False)
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['kern', 'liga', 'vert', 'vrt2', 'vkna', 'vpal', 'palt', 'locl']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    opts.hinting = False
    sub = subset.Subsetter(opts)
    sub.populate(text=text)
    sub.subset(font)
    font = instancer.instantiateVariableFont(font, {'wght': (lo, hi)})
    path = os.path.join(ROOT, 'fonts', out)
    font.flavor = 'woff2'
    font.recalcTimestamp = False
    font['head'].modified = font['head'].created
    font.save(path)
    print(f'{out:12s} {len(text)} 字  {os.path.getsize(path) / 1024:.0f} KB')
