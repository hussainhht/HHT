"""Pack every small graphic into one 4096x2048 atlas so labels, stickers and covers share a material."""
import json
from PIL import Image, ImageFilter
B = '3d-source/real-room/out/'
S = dict(keys=1420, musashi=600, reading=560, allah=500, bagfront=520, bagside=260, card=700, watchbox=300, remote=380, reboot=620, up=360, devo=560, hx=260, husain=360, panel=560, laptoplabels=640, jar=700, boxblue=300, boxred=300, boxblack=280, luffy=320, kakashi=320, yuji=320, turbah=256)
T = dict(medallion=420, straptext=700, canvas=300, bk_white_ar=320, bk_gilt=110)
items = []
for d, src in (('g/', S), ('t/', T)):
    for n, w in src.items():
        im = Image.open(f'{B}{d}{n}.png').convert('RGBA'); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        # spread colour under transparent texels so mipmaps do not fringe
        c = im
        for r in (2, 6, 18): b = im.filter(ImageFilter.GaussianBlur(r)); c = Image.alpha_composite(b, c)
        rgb = Image.composite(im, c, im.getchannel('A')).convert('RGB'); im = Image.merge('RGBA', (*rgb.split(), im.getchannel('A'))); items.append((n, im))
W, H, P = 4096, 2048, 8; A = Image.new('RGBA', (W, H), (60, 60, 64, 0)); R = {}; x = y = h = 0
for n, im in sorted(items, key=lambda t: -t[1].height):
    if x + im.width + 2 * P > W: x, y, h = 0, y + h + 2 * P, 0
    assert y + im.height + 2 * P <= H, n
    # duplicate the border outwards to stop neighbours bleeding in
    A.paste(im.resize((im.width + 2 * P, im.height + 2 * P)), (x, y)); A.paste(im, (x + P, y + P)); R[n] = [(x + P) / W, 1 - (y + P + im.height) / H, (x + P + im.width) / W, 1 - (y + P) / H, im.width / im.height]; x += im.width + 2 * P; h = max(h, im.height)
A.save(B + 't/atlas.png'); json.dump(R, open(B + 'atlas.json', 'w')); print('atlas rows end at', y + h)
