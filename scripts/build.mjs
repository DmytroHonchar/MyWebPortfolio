import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants, gunzipSync, gzipSync } from 'node:zlib';

const root = 'public/cache/http';
mkdirSync(root, { recursive: true });
const digest = data => createHash('sha256').update(data).digest('hex').slice(0, 20);
const versions = {};
const manifest = {};

for (const folder of ['models', 'images/street', 'fonts/signs']) {
  for (const file of readdirSync('public/' + folder)) {
    if (!/\.(bin\.gz|webp|woff2)$/.test(file)) continue;
    const path = '/' + folder + '/' + file;
    versions[path] = digest(readFileSync('public' + path));
  }
}

await build({
  entryPoints: ['src/hero.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: 'public/cache/hero.js',
  define: { __ASSETS__: JSON.stringify(versions) },
});

for (const path of [
  '/models/people.bin.gz', '/models/houses.bin.gz',
  '/cache/hero.js', '/index.html', '/style.css', '/src/script.js',
  '/vendor/aos-2.3.4/aos.css', '/vendor/aos-2.3.4/aos.js', '/font-family/Poppins-Medium.ttf',
]) {
  const source = (path.startsWith('/src/') ? '.' : 'public') + path;
  const { size, mtimeMs } = statSync(source);
  const file = readFileSync(source);
  const id = digest(file);
  const model = path.endsWith('.bin.gz');
  const br = root + '/' + id + '.br';
  const gz = root + '/' + id + '.gz';
  if (!existsSync(br)) {
    const data = model ? gunzipSync(file) : file;
    writeFileSync(br, brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: model ? 11 : 9 } }));
  }
  if (!model && !existsSync(gz)) writeFileSync(gz, gzipSync(file, { level: 9 }));
  manifest[path] = { id, size, mtimeMs };
}
writeFileSync(root + '/manifest.json', JSON.stringify({ versions, files: manifest }));
