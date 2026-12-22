"""contact.py out.png cols width image... : labelled contact sheet"""
import sys, os
from PIL import Image, ImageDraw
out, c, w, *F = sys.argv[1:]; c, w = int(c), int(w); I = [Image.open(f).convert('RGB') for f in F]; T = [i.resize((w, round(i.height * w / i.width))) for i in I]; h = max(t.height for t in T); r = -(-len(T) // c); S = Image.new('RGB', (c * w, r * h)); d = ImageDraw.Draw(S)
for k, t in enumerate(T): p = (k % c * w, k // c * h); S.paste(t, p); d.text((p[0] + 6, p[1] + 4), os.path.basename(F[k])[:-4], fill=(255, 255, 0))
S.save(out)
