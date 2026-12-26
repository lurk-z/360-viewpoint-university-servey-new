import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const base = 'https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/';
const revision = '?v=20260805-redacted';
const output = new URL('../public/mainimages/optimized/', import.meta.url);
const maxBytes = 20 * 1024 * 1024;
await mkdir(output, { recursive: true });

for (const name of ['temp1', 'temp1-2', 'temp1-3', 'temp1-3-1']) {
  const source = `${base}${name}.jpg${revision}`;
  const response = await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxBytes) {
    throw new Error(`Cannot download ${name}: ${response.status}`);
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new Error(`Download too large: ${name}`);
    chunks.push(chunk);
  }
  const original = Buffer.concat(chunks);
  const image = sharp(original);
  const { width, height, format } = await image.metadata();
  if (format !== 'jpeg' || width !== height * 2 || width < 3072) {
    throw new Error(`Unexpected panorama format: ${name}`);
  }
  const webp = await image.resize(3072, 1536).webp({ quality: 78, effort: 5 }).toBuffer();
  if (webp.length > bytes * 0.7) throw new Error(`Variant does not save 30%: ${name}`);
  const hash = createHash('sha256').update(webp).digest('hex').slice(0, 16);
  const filename = `${name}.${hash}.webp`;
  await writeFile(new URL(filename, output), webp, { flag: 'wx' }).catch((error) => {
    if (error.code !== 'EEXIST') throw error;
  });
  console.log(JSON.stringify({ source, variant: `/mainimages/optimized/${filename}`, originalBytes: bytes, variantBytes: webp.length }));
}
