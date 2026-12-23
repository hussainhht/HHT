// PNG lights to AVIF, four at a time.  node 3d-source/about/encode.mjs   (after pack.py)
import { readFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
sharp.concurrency(2);
const jobs = JSON.parse(await readFile('3d-source/about/out/png/jobs.json', 'utf8'));
let total = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job; (job = jobs.shift()); ) {
    const [from, to, quality] = job;
    await sharp(from).avif({ quality, effort: 5, chromaSubsampling: '4:4:4' }).toFile(to);
    const { size } = await stat(to);
    total += size;
    console.log(to, `${Math.round(size / 1024)} KB`);
  }
}));
console.log('total', `${Math.round(total / 1024)} KB`);
