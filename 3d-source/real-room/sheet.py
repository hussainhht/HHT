import sys, glob
from PIL import Image
out, cols, *fs = sys.argv[1:]; fs = [f for p in fs for f in sorted(glob.glob(p))]; ims = [Image.open(f).convert('RGB') for f in fs]; c = int(cols); w, h = ims[0].size; S = Image.new('RGB', (w * c, h * ((len(ims) + c - 1) // c)))
for i, m in enumerate(ims): S.paste(m.resize((w, h)), ((i % c) * w, (i // c) * h))
S.save(out); print([f.replace('\\', '/').split('/')[-1] for f in fs])
