"""Makes the small font files in app/fonts from the full ones in Google's font library.

Usage: python3 fonts/build.py FOLDER_WITH_FULL_FONTS     (needs: pip install fonttools brotli)
Get the full files from https://github.com/google/fonts, folders ofl/anekdevanagari, ofl/newsreader,
ofl/rozhaone and ofl/tirodevanagarihindi. All four use the SIL Open Font Licence and reserve no font names.
"""
import pathlib
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

LATIN = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2BC, 0x2C6, 0x2DA, 0x2DC, *range(0x2010, 0x2028), 0x202F, 0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x20AC, 0x20B9, 0x2122, 0x2190, 0x2192, 0x2212, 0x25CC]
DEVANAGARI = [*range(0x900, 0x980), 0x200B, 0x200C, 0x200D, 0x1CD0, 0x1CD2, 0x1CDA, *range(0xA8E0, 0xA900)]
FILES = {
    'poster': ('anek', {'wdth': 75, 'wght': 800}, LATIN + DEVANAGARI),
    'wide': ('anek', {'wdth': 125, 'wght': 650}, LATIN + DEVANAGARI),
    'text': ('anek', {'wdth': 100, 'wght': 450}, LATIN + DEVANAGARI),
    'strong': ('anek', {'wdth': 100, 'wght': 700}, LATIN + DEVANAGARI),
    'serif': ('news', {'opsz': 72, 'wght': 360}, LATIN),
    'serif-hindi': ('tiro', None, DEVANAGARI + [0x20B9, 0x25CC]),
    'festive': ('rozha', None, LATIN + DEVANAGARI),
}
source = pathlib.Path(sys.argv[1])
target = pathlib.Path(__file__).resolve().parent.parent / 'app' / 'fonts'
for name, (file, place, letters) in FILES.items():
    font = TTFont(source / f'{file}.ttf')
    if place:
        font = instancer.instantiateVariableFont(font, place)
    options = subset.Options()
    options.layout_features = ['*']
    options.hinting = False
    options.flavor = 'woff2'
    cut = subset.Subsetter(options)
    cut.populate(unicodes=letters)
    cut.subset(font)
    font.flavor = 'woff2'
    out = target / f'{name}.woff2'
    font.save(out)
    print(f'{out.name}: {out.stat().st_size // 1024} KB')
