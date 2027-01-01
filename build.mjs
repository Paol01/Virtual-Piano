// Mette tutto (codice, modello, suoni) in un solo file HTML che funziona con un doppio clic.
import { build } from 'esbuild'; import { readFileSync as read, writeFileSync, readdirSync, mkdirSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
import { toMidi } from './src/lessons.js';
const root = new URL('.', import.meta.url).pathname, mp = root + 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal';
const js = (await build({ entryPoints: [root + 'src/app.js'], bundle: true, minify: true, format: 'iife', target: 'chrome110', write: false })).outputFiles[0].text;
const samples = Object.fromEntries(readdirSync(root + 'samples').map(f => [toMidi(f.replace('.mp3', '').replace('s', '#')), read(root + 'samples/' + f, 'base64')]));
const tag = (id, type, body) => `<script id="${id}" type="${type}">${body}</script>\n`;
const data = tag('samples', 'application/json', JSON.stringify(samples)) + tag('loader', 'application/json', JSON.stringify(read(mp + '.js', 'utf8')).replace(/</g, '\\u003c'))
  + tag('wasm', 'text/plain', gzipSync(read(mp + '.wasm'), { level: 9 }).toString('base64')) + tag('model', 'text/plain', read(root + 'assets/hand_landmarker.task', 'base64'));
const html = read(root + 'src/index.html', 'utf8').replace('/*CSS*/', () => read(root + 'src/style.css', 'utf8').replace(/url\((\w+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${read(root + 'fonts/' + f, 'base64')})`)).replace('<!--DATA-->', () => data).replace('/*JS*/', () => js.replace(/<\/script/g, '<\\/script'));
mkdirSync(root + 'dist', { recursive: true }); writeFileSync(root + 'dist/Piano da scrivania.html', html); writeFileSync(root + 'index.html', html); // index.html è la pagina pubblicata su GitHub Pages
 console.log((html.length / 1e6).toFixed(1) + ' MB');
