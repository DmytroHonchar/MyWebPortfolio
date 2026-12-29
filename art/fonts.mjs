// Fetches the lettering for the shop signs from Google Fonts, cut down to the
// characters the signs use, into public/fonts/signs.   node art/fonts.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const latin = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '£·èéàÈ–’';
const fonts = {
  'Yuji Syuku': latin + '森珈琲',
  'Klee One': latin,
  'Holtwood One SC': latin,
  Rye: latin,
  'Caveat Brush': latin,
  'Potta One': latin + '夜ラーメン味噌醤油餃子焼酎',
  Limelight: latin,
  Playball: latin,
  Federo: latin,
  'Pirata One': latin,
  'IM Fell English': latin,
  Shrikhand: latin,
  Kalam: latin,
  Monoton: latin,
  'Tilt Neon': latin,
  'League Gothic': latin,
};
const folder = new URL('../public/fonts/signs/', import.meta.url);
await mkdir(folder, { recursive: true });
const agent = { 'user-agent': 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' };
const get = async (url) => {
  const response = await fetch(url, { headers: agent });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response;
};
let licence = '';
const notes = await Promise.all(
  Object.entries(fonts).map(async ([name, text]) => {
    const slug = name.toLowerCase().replaceAll(' ', '');
    const css = await (await get(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(name)}&text=${encodeURIComponent(text)}`)).text();
    const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)];
    if (urls.length !== 1) throw new Error(`${name}: expected one file, got ${urls.length}`);
    const file = Buffer.from(await (await get(urls[0][1])).arrayBuffer());
    if (file.toString('latin1', 0, 4) !== 'wOF2') throw new Error(`${name}: not a woff2 file`);
    await writeFile(new URL(`${slug}.woff2`, folder), file);
    const ofl = await (await get(`https://raw.githubusercontent.com/google/fonts/main/ofl/${slug}/OFL.txt`)).text();
    licence ||= ofl.slice(ofl.indexOf('This Font Software is licensed'));
    console.log(name, file.length);
    return `${name}\n  ${ofl.split('\n')[0].trim()}`;
  }),
);
await writeFile(new URL('OFL.txt', folder), `Sign lettering from Google Fonts, reduced to the characters used.\n\n${notes.join('\n')}\n\n${licence}`);
