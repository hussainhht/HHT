"""Cut the static instance of Archivo used for the wall lettering (OFL-1.1, same file the site ships).
   python font.py   needs: pip install fonttools brotli   ->  out/archivo-sign.ttf"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).parent
(HERE / 'out').mkdir(exist_ok=True)
SRC = HERE.parents[1] / 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'
font = TTFont(SRC)
font = instancer.instantiateVariableFont(font, {'wght': 800, 'wdth': 118})
font.flavor = None
font.save(HERE / 'out/archivo-sign.ttf')
print('cap height', font['OS/2'].sCapHeight, 'upm', font['head'].unitsPerEm)
