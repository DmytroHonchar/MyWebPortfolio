import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants, gunzipSync, gzipSync } from 'node:zlib';

const root = 'public/cache/http';
mkdirSync(root, { recursive: true });
const digest = data => createHash('sha256').update(data).digest('hex').slice(0, 20);
const versions = {};
const manifest = {};

for (const folder of ['images/street', 'fonts/signs']) {
  for (const file of readdirSync('public/' + folder)) {
    if (!/\.(bin\.gz|webp|woff2)$/.test(file)) continue;
    const path = '/' + folder + '/' + file;
    versions[path] = digest(readFileSync('public' + path));
  }
}

// Lossless model packing
function model(name) {
  const source = gunzipSync(readFileSync('public/models/' + name + '.bin.gz'));
  const start = 4 + source.readUInt32LE();
  return { source, start, info: JSON.parse(source.toString('utf8', 4, start)) };
}

mkdirSync('public/cache/models', { recursive: true });
function pack(name, bytes) {
  const path = '/cache/models/' + name + '.bin.gz';
  const file = gzipSync(bytes, { level: 9 });
  const id = digest(file);
  if (!existsSync('public' + path) || digest(readFileSync('public' + path)) !== id) {
    writeFileSync('public' + path, file);
  }
  versions[path] = 'v2-' + id;
}

const { source, start, info } = model('people');
const order = ['barista', 'regular', 'stroller', 'child'];
const names = [...new Set([...order, ...Object.keys(info.people)])];
const people = {};
const packed = Buffer.alloc(source.length - start);
let cursor = 0;
for (const name of names) {
  const p = info.people[name];
  const begin = start + p.position;
  const end = start + p.index + p.indices * 2;
  const entry = people[name] = { ...p };
  source.copy(packed, cursor, begin, end);
  for (const field of ['position', 'normal', 'tone', 'surface', 'joints', 'weights', 'index']) {
    entry[field] = cursor + p[field] - p.position;
  }
  for (const [field, length] of [['position', p.vertices * 3], ['index', p.indices]]) {
    for (let i = 0; i < length; i++) {
      const delta = source.readInt16LE(start + p[field] + i * 2);
      const code = (delta << 1) ^ (delta >> 15);
      packed[entry[field] + i] = code;
      packed[entry[field] + length + i] = code >>> 8;
    }
  }
  cursor += end - begin;
}
const cast = { ...info, people, bytes: cursor };
pack('people', packed.subarray(0, cursor));

const houses = model('houses');
for (const entry of houses.info) {
  for (const [field, width] of [['nor', 3], ['look', 4]]) {
    const at = houses.start + entry[field];
    for (let i = entry.points * width - 1; i > 0; i--) houses.source[at + i] -= houses.source[at + i - 1];
  }
}
pack('houses', houses.source);

await build({
  entryPoints: ['src/hero.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: 'public/cache/hero.js',
  define: { __ASSETS__: JSON.stringify(versions), __CAST__: JSON.stringify(cast) },
});

for (const path of [
  '/cache/models/people.bin.gz', '/cache/models/houses.bin.gz',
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
