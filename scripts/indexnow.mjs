// Avisa a IndexNow (Bing, Yandex, Seznam…) de las páginas nuevas o cambiadas en este despliegue.
// Compara src/estado-paginas.json del commit anterior con el que deja el build.
// Uso: node scripts/indexnow.mjs <sha-anterior>   (sin sha o con ceros: compara con HEAD)
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const HOST = 'contratalux.com';
const STATE = 'src/estado-paginas.json';
const before = (process.argv[2] || '').trim();

const leerEn = (ref) => {
  try { return JSON.parse(execFileSync('git', ['show', `${ref}:${STATE}`], { encoding: 'utf8' })); }
  catch { return null; }
};

const antes = (/^[0-9a-f]{7,40}$/.test(before) && !/^0+$/.test(before) && leerEn(before)) || leerEn('HEAD') || {};
const ahora = JSON.parse(readFileSync(STATE, 'utf8'));

const urls = Object.keys(ahora)
  .filter((u) => !antes[u] || antes[u].hash !== ahora[u].hash)
  .map((u) => `https://${HOST}${u}`);

if (!urls.length) { console.log('IndexNow: no hay páginas nuevas ni cambiadas.'); process.exit(0); }

const clave = readdirSync('public').find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!clave) { console.log('IndexNow: no encuentro el archivo de clave en public/.'); process.exit(0); }
const key = clave.replace('.txt', '');

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${clave}`, urlList: urls.slice(0, 10000) }),
});
console.log(`IndexNow: ${res.status} para ${urls.length} URL`);
urls.forEach((u) => console.log('  ' + u));
if (res.status >= 400) console.log(await res.text());
