import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { makeLayout, calibrate, TouchDetector, TIPS } from './core.js';
import { LESSONS, compile, WaitRun, TimedRun } from './lessons.js';
import { Piano, listenTaps } from './audio.js';
import { ComputerKeyboard, KEY_MIDI, MIDI_KEY, drawKeyboard } from './keyboard.js';
import { sheets, screenKeys, score, beatX, NOTE_X } from './draw.js';

const $ = id => document.getElementById(id), data = id => $(id).textContent;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('pds.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('pds.' + k, JSON.stringify(v)); } catch { } } };
const video = $('video'), canvas = $('view'), g = canvas.getContext('2d');
const piano = new Piano(JSON.parse(data('samples'))), det = new TouchDetector();
const S = { layout: null, cal: null, corners: null, tab: 'print', mode: 'free', on: new Map(), next: new Map(), hands: [], drag: -1, run: null, piece: null, marks: [], events: [], stopMic: null, source: 'pc', lesson: 0, letters: null, pressed: new Map() };
window.__piano = { S, det, piano, loadModel, analyse: (...a) => analyse(...a), get view() { return view; }, straighten: (...a) => straighten(...a), recalibrate: () => recalibrate(), draw: () => draw(), cal: () => S.cal };

function say(text, bad) { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; }
const errors = { NotAllowedError: 'Permesso negato: clicca sull’icona accanto all’indirizzo e consenti l’accesso.', NotFoundError: 'Non trovo nessun dispositivo collegato.', NotReadableError: 'Il dispositivo è occupato da un altro programma: chiudilo e riprova.' };
const explain = e => errors[e.name] || e.message;

// ---------- telefono ----------
const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
document.body.classList.toggle('phone', phone);
function fit() { document.body.classList.toggle('compact', phone && innerWidth > innerHeight); if (S.layout) { paintKeys(); draw(); } }
let wake; const keepAwake = async () => { if (phone && !document.hidden) wake = await navigator.wakeLock?.request('screen').catch(() => null); };
document.addEventListener('visibilitychange', () => { if (stream && !document.hidden) { keepAwake(); video.play().catch(() => { }); } });

// ---------- tastiera e fogli ----------
function setOctaves(n) {
  release();
  S.layout = makeLayout(n === 4 ? 36 : 48, n);
  $('octaves').value = n; store.set('octaves', n);
  $('rigText').innerHTML = n === 4 ? 'Fotocamera a circa <b>50 cm</b> di altezza e <b>33 cm</b> oltre il bordo lontano della tastiera.' : 'Fotocamera a circa <b>40 cm</b> di altezza e <b>25 cm</b> oltre il bordo lontano della tastiera.';
  recalibrate(); relabel();
}
function paintKeys() {
  const box = $('keys'), w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
  box.innerHTML = screenKeys(S.layout, S, h * S.layout.width / w); paintPc();
}
addEventListener('resize', fit);

// ---------- suono e note ----------
function noteOn(midi, velocity, src) {
  const n = S.on.get(midi) || new Set(); n.add(src); S.on.set(midi, n);
  piano.on(midi, velocity); judge(midi); paintKeys();
}
function noteOff(midi, src) { const n = S.on.get(midi); if (!n) return; n.delete(src); if (!n.size) { S.on.delete(midi); piano.off(midi); } paintKeys(); }
function release() { det.reset(); S.pressed.clear(); for (const m of [...S.on.keys()]) piano.off(m); S.on.clear(); }

// ---------- tastiera del computer ----------
const kb = new ComputerKeyboard(store.get('layout')); kb.iso = !!store.get('iso');
function setIso(v) { kb.iso = v; store.set('iso', v); relabel(); paintPc(); }
$('format').onclick = e => { setIso(!kb.iso); e.currentTarget.blur(); };
function paintPc() { if (S.source === 'pc' && S.tab === 'play') $('pcview').innerHTML = drawKeyboard(kb, S, m => S.layout.keys.some(k => k.midi === m)); }
function relabel() {
  S.letters = S.source === 'pc' ? new Map(S.layout.keys.filter(k => MIDI_KEY.has(k.midi)).map(k => [k.midi, kb.label(MIDI_KEY.get(k.midi))])) : null;
  const how = { rilevata: 'Tastiera rilevata', salvata: 'Tastiera', ipotesi: 'Tastiera (da confermare: premi qualche tasto)' }[kb.source];
  $('pcinfo').textContent = `${how}: ${kb.name}, ${kb.iso ? 'Invio alto su due file' : 'Invio su una fila'}. Mano sinistra da ${kb.label('KeyQ')} a ${kb.label('KeyT')}, mano destra da ${kb.label('KeyY')} in poi.` + (S.most > 2 ? ` Tasti sentiti insieme finora: ${S.most}.` : '');
  paintKeys();
}
kb.detect().then(relabel); navigator.keyboard?.addEventListener?.('layoutchange', () => kb.detect().then(relabel));
addEventListener('keydown', async e => {
  if (S.source !== 'pc' || S.tab !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  const midi = KEY_MIDI.get(e.code);
  if (e.code === 'IntlBackslash' && !kb.iso) setIso(true);
  if (midi === undefined || !S.layout.keys.some(k => k.midi === midi)) return;
  e.preventDefault(); if (e.repeat || S.pressed.has(e.code)) return;
  if (kb.learn(e)) { store.set('layout', [...kb.labels]); relabel(); }
  S.pressed.set(e.code, midi); if (S.pressed.size > (S.most || 2)) { S.most = S.pressed.size; relabel(); }
  if (piano.ctx?.state !== 'running') await piano.wake();
  if (S.pressed.has(e.code)) noteOn(midi, 0.7, e.code);
});
addEventListener('keyup', e => { const m = S.pressed.get(e.code); if (m === undefined) return; S.pressed.delete(e.code); noteOff(m, e.code); });
addEventListener('blur', () => { for (const [c, m] of [...S.pressed]) { S.pressed.delete(c); noteOff(m, c); } });
// Dopo un clic col mouse il pulsante non tiene il fuoco, così la barra spaziatrice resta il pedale
addEventListener('click', e => { if (e.detail > 0) e.target.closest?.('button, input[type=checkbox]')?.blur(); });

// ---------- telecamera ----------
// Tutto il resto lavora sull'immagine già raddrizzata: qui si gira di 0, 90, 180 o 270 gradi e si specchia.
const view = { rot: store.get('rot', 180), flip: store.get('flip2', false), manual: false, votes: [] };
const upright = (sw, sh) => view.rot % 180 ? [sh, sw] : [sw, sh];
function paint(q, image, sw, sh) {
  const [w, h] = upright(sw, sh);
  q.save(); q.translate(w / 2, h / 2); if (view.flip) q.scale(-1, 1); q.rotate(view.rot * Math.PI / 180); q.drawImage(image, -sw / 2, -sh / 2, sw, sh); q.restore();
}
function resize() { const [w, h] = upright(video.videoWidth || 1280, video.videoHeight || 720); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; recalibrate(); } }
function turn90(k) {
  view.rot = (((view.rot + 90 * k) % 360) + 360) % 360; store.set('rot', view.rot); view.votes = []; lastHands = [];
  S.corners = null; store.set('corners2.' + S.layout.octaves, null); resize(); recalibrate(); draw();
}
/** La mano di chi suona deve puntare verso l'alto: se punta altrove, l'immagine va girata. */
const whole = new OffscreenCanvas(2, 2);
function straighten(reader, image, sw, sh, time) {
  const [w, h] = upright(sw, sh); if (whole.width !== w || whole.height !== h) { whole.width = w; whole.height = h; }
  paint(whole.getContext('2d'), image, sw, sh); stamp = Math.max(stamp + 1, Math.round(time));
  const l = reader.detectForVideo(whole, stamp).landmarks[0], out = $('aim');
  if (!l) { view.votes = []; out.textContent = 'Metti una mano sulla tastiera, come per suonare: raddrizzo l’immagine da solo.'; S.hands = []; return; }
  S.hands = [l.map(p => [p.x * w, p.y * h])];
  const dx = (l[9].x - l[0].x) * w, dy = (l[9].y - l[0].y) * h; // verso delle dita; su = 0, orario positivo
  const turns = ((Math.round(-Math.atan2(dx, -dy) / (Math.PI / 2)) % 4) + 4) % 4;
  view.votes.push(turns); if (view.votes.length > 5) view.votes.shift();
  if (!turns) out.textContent = 'Vedo la tua mano e l’immagine è dritta. Passa ad «Allinea».';
  else if (view.manual) out.textContent = 'La mano non punta verso l’alto: se l’immagine è storta premi «Gira».';
  else if (view.votes.length === 5 && view.votes.every(v => v === turns)) { turn90(view.flip ? -turns : turns); out.textContent = 'Immagine raddrizzata.'; }
}
let landmarker, stream;
async function loadModel() {
  return landmarker ??= (async () => {
    say('Carico il riconoscimento delle mani…');
    const bytes = id => Uint8Array.from(atob(data(id)), c => c.charCodeAt(0));
    const url = (b, type) => URL.createObjectURL(new Blob([b], { type }));
    const wasm = await new Response(new Blob([bytes('wasm')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const files = { wasmLoaderPath: url(new TextEncoder().encode(JSON.parse(data('loader'))), 'text/javascript'), wasmBinaryPath: url(wasm, 'application/wasm') };
    const model = bytes('model');
    const make = delegate => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.4, minTrackingConfidence: 0.4 });
    // Due lettori, uno per metà tastiera: nell'inquadratura intera le mani sono troppo piccole per essere trovate
    const pair = async d => [await make(d), await make(d)];
    if (location.hash === '#cpu') return pair('CPU');
    return pair('GPU').catch(() => pair('CPU'));
  })().catch(e => { landmarker = null; throw e; });
}
async function startCamera() {
  try {
    await piano.wake();
    if (!navigator.mediaDevices) throw new Error('Apri questa pagina con Chrome o Edge.');
    stream?.getTracks().forEach(t => t.stop());
    say('Accendo la telecamera…');
    const id = store.get('camera');
    const ask = deviceId => navigator.mediaDevices.getUserMedia({ video: { deviceId, facingMode: deviceId ? undefined : phone ? store.get('facing', 'user') : undefined, width: { ideal: phone ? 960 : 1280 }, height: { ideal: phone ? 540 : 720 }, frameRate: { ideal: phone ? 30 : 60 } } });
    if (phone) { keepAwake(); await document.documentElement.requestFullscreen?.().catch(() => { }); await screen.orientation?.lock?.('landscape').catch(() => { }); }
    stream = await (id ? ask({ exact: id }).catch(e => { if (e.name === 'NotAllowedError') throw e; return ask(); }) : ask());
    video.srcObject = stream; await video.play();
    $('empty').hidden = true; $('camOn').hidden = false;
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'), cur = stream.getVideoTracks()[0].getSettings().deviceId;
    $('camSel').replaceChildren(...cams.map((c, i) => new Option(c.label || 'Telecamera ' + (i + 1), c.deviceId, false, c.deviceId === cur)));
    stream.getVideoTracks()[0].onended = () => { say('La telecamera si è scollegata. Riaccendila.', true); $('empty').hidden = false; release(); };
    resize(); recalibrate();
    const lm = await loadModel(); say('Telecamera accesa');
    if (S.tab === 'print' || S.tab === 'camera') show('camera');
    loop(lm);
  } catch (e) { console.error(e); say(explain(e), true); }
}
/** Due riquadri sovrapposti che coprono la tastiera e lo spazio per mani e polsi. */
function crops(w, h) {
  let x0 = 0, x1 = w, y0 = 0, y1 = h;
  if (S.cal && !S.cal.mirrored) {
    const pts = []; for (const x of [-40, S.layout.width + 40]) for (const y of [-30, 330]) for (const z of [0, 90]) pts.push(S.cal.project(x, y, z));
    const c = (v, m) => Math.round(Math.min(Math.max(v, 0), m)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    x0 = c(Math.min(...xs), w); x1 = c(Math.max(...xs), w); y0 = c(Math.min(...ys), h); y1 = c(Math.max(...ys), h);
    if (x1 - x0 < 100 || y1 - y0 < 100) { x0 = 0; x1 = w; y0 = 0; y1 = h; }
  }
  const cw = Math.round((x1 - x0) * 0.68);
  return [[x0, y0, cw, y1 - y0], [x1 - cw, y0, cw, y1 - y0]];
}
let turn = 0;
const pads = [0, 1].map(() => new OffscreenCanvas(2, 2)); let lastHands = [];
function findHands(readers, image, sw, sh, stamp) {
  const [w, h] = upright(sw, sh), found = [];
  const boxes = crops(w, h), mid = (boxes[0][0] + boxes[1][0] + boxes[1][2]) / 2;
  // Un lettore che non segue nessuna mano cerca solo ogni tanto: dimezza il lavoro
  turn++; const busy = [0, 1].map(i => lastHands.some(p => p.i === i || Math.abs(p.lm[9][0] - mid) < w * 0.1));
  boxes.forEach(([x, y, cw, ch], i) => {
    if (!busy[i] && (lastHands.length ? turn % 6 : turn % 2) !== i * (lastHands.length ? 3 : 1)) return;
    const c = pads[i]; if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const q = c.getContext('2d'); q.setTransform(1, 0, 0, 1, -x, -y); paint(q, image, sw, sh);
    for (const l of readers[i].detectForVideo(c, stamp).landmarks) found.push({ i, lm: l.map(p => [p.x * cw + x, p.y * ch + y]) });
  });
  // La stessa mano può comparire in entrambi i riquadri: vale quello in cui è più al centro, perché
  // una mano tagliata dal bordo dà punti sbagliati. Vicino alla metà si tiene quello di prima.
  const gap = (a, b) => Math.hypot(a[9][0] - b[9][0], a[9][1] - b[9][1]), size = a => Math.hypot(a[9][0] - a[0][0], a[9][1] - a[0][1]);
  const was = f => lastHands.find(p => gap(p.lm, f.lm) < size(f.lm) * 0.5)?.i ?? f.i, out = [];
  const sticky = f => { const d = f.lm[9][0] - mid; return (Math.abs(d) < w * 0.04 ? was(f) : d < 0 ? 0 : 1) === f.i ? 0 : 1; };
  for (const f of found.map(f => ({ ...f, k: sticky(f) })).sort((a, b) => a.k - b.k)) if (!out.some(o => gap(o.lm, f.lm) < size(f.lm) * 0.5)) out.push(f);
  lastHands = out.slice(0, 2); return lastHands.map(f => f.lm);
}
let stamp = 0;
function analyse(readers, image, w, h, time) {
  stamp = Math.max(stamp + 1, Math.round(time));
  S.hands = findHands(readers, image, w, h, stamp);
  if (S.tab === 'play') for (const e of det.update(S.hands, time)) {
    S.events.push({ ...e, time }); if (S.events.length > 500) S.events.shift();
    if (e.type === 'on') noteOn(e.midi, e.velocity, 'cam' + e.finger); else noteOff(e.midi, 'cam' + e.finger);
  }
}
let token = 0, clock = null; const perf = { n: 0, t: 0, infer: 0 };
function loop(lm) {
  const mine = ++token; clock = null;
  const frame = (now, meta) => {
    if (mine !== token) return;
    video.requestVideoFrameCallback(frame);
    resize();
    // I tempi del video sono più regolari di quelli di arrivo dei fotogrammi
    const media = meta.mediaTime * 1000, t0 = performance.now();
    if (clock === null || Math.abs(media + clock - now) > 200) clock = now - media; else clock += (now - media - clock) * 0.05;
    // L'analisi serve solo per suonare: nei passi 2 e 3 l'immagine resta leggera
    if (S.tab === 'play') analyse(lm, video, video.videoWidth, video.videoHeight, media + clock); else if (S.tab !== 'camera') S.hands = []; else if (perf.n % 6 === 0) straighten(lm[0], video, video.videoWidth, video.videoHeight, media + clock);
    perf.infer += performance.now() - t0; perf.n++;
    if (now - perf.t > 1000) {
      const sec = (now - perf.t) / 1000, fps = perf.n / sec, ms = perf.infer / perf.n, sent = (meta.presentedFrames - (perf.shown ?? meta.presentedFrames)) / sec;
      perf.shown = meta.presentedFrames;
      if (sec < 5 && sent) {
        let text = `${phone ? 'Fotocamera' : 'Dal telefono'}: ${Math.round(sent)} immagini al secondo (${video.videoWidth}×${video.videoHeight}).`;
        if (S.tab === 'play') text += ` Analizzate: ${Math.round(fps)}, ${Math.round(ms)} ms l’una.`;
        if (sent < 24) text += phone ? ' Poche: accendi più luce.' : ' Ne arrivano poche: il collegamento col telefono è lento o c’è poca luce.';
        else if (S.tab === 'play' && fps < sent * 0.8) text += phone ? ' Il telefono fatica: chiudi le altre app.' : ' Il PC non sta dietro: chiudi altri programmi.';
        $('perf').textContent = $('perf2').textContent = text;
      }
      Object.assign(perf, { n: 0, t: now, infer: 0 });
    }
    draw();
  };
  video.requestVideoFrameCallback(frame);
}

// ---------- allineamento ----------
function defaults() { return [[.1, .3], [.9, .3], [.78, .72], [.22, .72]].map(p => [...p]); }
function recalibrate() {
  if (!S.layout) return;
  S.corners ??= store.get('corners2.' + S.layout.octaves) || defaults();
  const w = canvas.width, h = canvas.height;
  S.cal = calibrate(S.corners.map(([x, y]) => [x * w, y * h]), S.layout, w, h);
  const el = $('calInfo'); let msg = 'Inclinazione buona.', bad = true;
  if (!S.cal) msg = 'I punti sono allineati tra loro: spostali sugli angoli.';
  else if (S.cal.mirrored) msg = 'I punti sono invertiti. Se le lettere sono al posto giusto, premi «Specchia» al passo 2.';
  else if (S.cal.elevation > 72) msg = `Telecamera troppo a picco (${Math.round(S.cal.elevation)}°): da lì non vede le dita scendere. Allontanala o abbassala.`;
  else if (S.cal.elevation < 35) msg = `Telecamera troppo bassa (${Math.round(S.cal.elevation)}°): le dita si coprono tra loro. Alzala.`;
  else { bad = false; msg = `Inclinazione buona: ${Math.round(S.cal.elevation)}°.`; }
  el.textContent = msg; el.className = 'info' + (bad ? ' bad' : '');
  det.setGeometry(S.cal && !S.cal.mirrored ? S.cal : null, S.layout);
}
const at = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * canvas.width / b.width, (e.clientY - b.top) * canvas.height / b.height]; };
canvas.onpointerdown = e => {
  if (S.tab !== 'align') return; const p = at(e);
  const d = S.corners.map(([x, y]) => Math.hypot(x * canvas.width - p[0], y * canvas.height - p[1])), i = d.indexOf(Math.min(...d));
  if (d[i] < canvas.width * (phone ? 0.12 : 0.07)) { S.drag = i; canvas.setPointerCapture(e.pointerId); }
};
canvas.onpointermove = e => { if (S.drag < 0) return; const p = at(e); S.corners[S.drag] = [p[0] / canvas.width, p[1] / canvas.height]; recalibrate(); draw(); };
canvas.onpointerup = canvas.onpointercancel = () => { if (S.drag < 0) return; S.drag = -1; store.set('corners2.' + S.layout.octaves, S.corners); draw(); };

function draw() {
  const w = canvas.width, h = canvas.height, u = w / 1280;
  const image = () => { if (video.videoWidth) paint(g, video, video.videoWidth, video.videoHeight); };
  g.fillStyle = '#1d0a19'; g.fillRect(0, 0, w, h); image();
  if (!video.videoWidth) return;
  if (S.cal && S.tab !== 'camera') {
    const poly = k => { g.beginPath(); [[k.x0, k.y0], [k.x1, k.y0], [k.x1, k.y1], [k.x0, k.y1]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...S.cal.project(...p))); g.closePath(); };
    g.lineWidth = 1.5 * u;
    for (const k of S.layout.keys) {
      const on = S.on.has(k.midi), next = S.next.has(k.midi); if (S.tab !== 'align' && !on && !next) continue;
      poly(k); if (on || next) { g.fillStyle = on ? '#ffffffaa' : S.next.get(k.midi).hand === 'R' ? '#ffb81ccc' : '#62c6eacc'; g.fill(); } g.strokeStyle = k.black ? '#ffcf4d' : '#5ef0d8'; g.stroke();
    }
  }
  if (S.tab !== 'align') for (const hand of S.hands) TIPS.forEach(i => { const [x, y] = hand[i]; g.beginPath(); g.arc(x, y, 6 * u, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#151b1d'; g.stroke(); });
  if (S.tab === 'align') {
    S.corners.forEach(([x, y], i) => { const [a, b] = [x * w, y * h]; g.beginPath(); g.arc(a, b, 16 * u, 0, 7); g.lineWidth = 7 * u; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 4 * u; g.strokeStyle = '#a51c35'; g.stroke(); g.beginPath(); g.arc(a, b, 3 * u, 0, 7); g.fillStyle = '#a51c35'; g.fill(); g.font = `700 ${26 * u}px system-ui`; g.lineWidth = 6 * u; g.strokeStyle = '#fff'; g.strokeText('ABCD'[i], a + 20 * u, b - 14 * u); g.fillText('ABCD'[i], a + 20 * u, b - 14 * u); });
    if (S.drag >= 0) { // lente d'ingrandimento
      const [a, b] = [S.corners[S.drag][0] * w, S.corners[S.drag][1] * h], R = 100 * u, cx = a < w / 2 ? w - R - 12 : R + 12, cy = R + 12;
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.translate(cx, cy); g.scale(4, 4); g.translate(-a, -b); image(); g.restore();
      g.lineWidth = 2 * u; g.strokeStyle = '#fff'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.strokeStyle = '#a51c35'; g.moveTo(cx - 14, cy); g.lineTo(cx + 14, cy); g.moveTo(cx, cy - 14); g.lineTo(cx, cy + 14); g.stroke();
    }
  }
}

// ---------- lezioni ----------
const label = (id, t) => { $(id).textContent = $(id + '2').textContent = t; };
const lesson = () => LESSONS[S.lesson];
function fillLessons() {
  const done = store.get('done', {});
  $('lessons').innerHTML = LESSONS.map((l, n) => `<li><button data-id="${l.id}"${S.mode !== 'free' && n === S.lesson ? ' aria-current="true"' : ''}><span>${n + 1}</span>${l.title}${done[l.id] ? `<b aria-label="fatta, ${done[l.id]} per cento">${done[l.id]}%</b>` : ''}</button></li>`).join('');
  $('freeBtn').toggleAttribute('aria-current', S.mode === 'free');
}
function loadLesson() {
  stop(); const l = lesson(); store.set('lesson', l.id);
  $('bpm').value = l.bpm; $('bpmOut').textContent = l.bpm + ' bpm';
  $('hands').value = 'both'; $('hands').disabled = !(l.left && l.right);
}
function setPiece() {
  const l = lesson(), h = $('hands').value, p = compile(l);
  S.piece = h === 'both' ? p : { ...compile({ right: h === 'R' ? l.right : '', left: h === 'L' ? l.left : '' }), beats: p.beats };
  S.marks = []; S.next = new Map(); rewind(); paintScore(); paintKeys();
}
function paintScore() { $('score').innerHTML = S.mode === 'free' ? '' : score(S.piece, S.marks); place(head); }
// La barra rossa. Quando lo spartito scorre resta ferma nel punto di lettura e si muove solo la musica.
let head = null, glide = 0;
function place(x) {
  head = x; const box = $('score'), bar = $('cursor'); if (!bar || x === null) return;
  const k = (box.firstElementChild.clientHeight || 200) / 200, eye = box.clientWidth * 0.35, want = x * k - eye;
  box.scrollLeft = want;
  // il browser arrotonda lo scorrimento al pixel: la barra segue il valore vero, altrimenti trema
  bar.setAttribute('x', (want > 0 && want < box.scrollWidth - box.clientWidth ? (box.scrollLeft + eye) / k : x) - 1.5);
}
function rewind() { cancelAnimationFrame(glide); glide = 0; head = null; $('score').scrollLeft = 0; }
/** Scivola fino al battito; se arriva un'altra nota a metà strada prosegue verso quella nuova. */
function follow(b) {
  const to = beatX(b) + NOTE_X; cancelAnimationFrame(glide);
  if (head === null || matchMedia('(prefers-reduced-motion: reduce)').matches) return place(to);
  let last = performance.now();
  const move = now => { const d = to - head, dt = Math.max(0, now - last); last = now; if (Math.abs(d) < 0.3) return place(to); place(head + d * (1 - Math.exp(-dt / 80))); glide = requestAnimationFrame(move); };
  glide = requestAnimationFrame(move);
}
function cue(step) { S.next = new Map((step?.notes || []).map(n => [n.midi, { finger: n.finger, hand: n.hand }])); }
function stop() {
  if (S.run?.timer) cancelAnimationFrame(S.run.timer);
  if (S.run?.kind === 'listen') for (const m of [...S.on.keys()]) noteOff(m, 'demo');
  S.run = null; S.next = new Map(); label('go', 'Inizia'); label('listen', 'Ascolta');
  if (S.layout) paintKeys();
}
function showStep() {
  const r = S.run.r; cue(r.step);
  S.marks = S.piece.notes.map(n => r.done || n.beat < r.step.beat ? 'ok' : n.beat === r.step.beat ? 'next' : null);
  paintScore(); if (r.step) follow(r.step.beat); paintKeys();
}
function finish(pct, text) {
  const done = store.get('done', {}), l = lesson();
  if (pct >= 80 && $('hands').value === 'both') { done[l.id] = Math.max(pct, done[l.id] || 0); store.set('done', done); fillLessons(); }
  stop(); $('result').textContent = text; $('next').hidden = pct < 80 || S.lesson === LESSONS.length - 1;
}
async function go() {
  await piano.wake(); if (S.run) { stop(); setPiece(); return; }
  setPiece(); $('result').textContent = ''; $('next').hidden = true; label('go', 'Ferma');
  if (S.mode === 'wait') { S.run = { kind: 'wait', r: new WaitRun(S.piece) }; showStep(); } else runClock('tempo');
}
async function listen() { await piano.wake(); const was = S.run?.kind === 'listen'; stop(); setPiece(); if (!was) { label('listen', 'Ferma'); runClock('listen'); } }
function runClock(kind) {
  const ms = 60000 / $('bpm').value, lead = kind === 'tempo' ? 4 : 0, start = performance.now() + 150 + lead * ms;
  const run = S.run = { kind, start, ms, r: new TimedRun(S.piece, +$('bpm').value, S.source === 'pc' ? 15 : +$('lat').value) };
  let beat = -lead - 1, i = 0; const offs = [];
  const tick = (now = performance.now()) => {
    if (S.run !== run) return;
    const t = performance.now() - start, b = t / ms;
    if (kind === 'tempo' && Math.floor(b) > beat && b < S.piece.beats) { beat = Math.floor(b); piano.click(((beat % 4) + 4) % 4 === 0); if (beat < 0) $('result').textContent = 'Preparati: ' + (beat + 5); else if (beat === 0) $('result').textContent = ''; }
    const step = S.piece.steps[i];
    if (step && b >= step.beat - (kind === 'tempo' ? 1 : 0) && (kind === 'listen' || i === 0 || b >= S.piece.steps[i - 1].beat + 0.15)) {
      cue(step); i++; paintKeys();
      if (kind === 'listen') for (const n of step.notes) { noteOn(n.midi, 0.6, 'demo'); offs.push([n.beat + n.dur * 0.92, n.midi]); }
    }
    if (kind === 'listen') for (const o of offs) if (o[1] && b >= o[0]) { noteOff(o[1], 'demo'); o[1] = 0; }
    place(beatX(Math.min(S.piece.beats, Math.max(0, (now - start) / ms))) + NOTE_X);
    if (b > S.piece.beats + 0.6) {
      if (kind === 'listen') return stop();
      const q = run.r.result; S.marks = run.r.state.map(x => x ? 'ok' : 'bad'); paintScore();
      return finish(q.score, `${q.hit} note giuste su ${q.total}, ${q.extra} di troppo. ` + (!q.hit ? 'Prova più lento.' : Math.abs(q.off) < 40 ? 'Sei a tempo.' : `In media sei in ${q.off > 0 ? 'ritardo' : 'anticipo'} di ${Math.abs(q.off)} ms.`));
    }
    run.timer = requestAnimationFrame(tick);
  };
  tick();
}
function judge(midi) {
  const run = S.run; if (!run || run.kind === 'listen') return;
  if (run.kind === 'wait') {
    const a = run.r.press(midi); if (a === 'wrong') { $('result').textContent = 'Nota diversa: cerca il tasto colorato.'; return; }
    $('result').textContent = '';
    if (a === 'next') { showStep(); if (run.r.done) finish(run.r.score, `Arrivato in fondo con ${run.r.errors} ${run.r.errors === 1 ? 'nota sbagliata' : 'note sbagliate'}.` + (run.r.score >= 80 ? ' Ora prova «A tempo».' : ' Rifallo una volta, più piano.')); }
  } else if (run.r.press(midi, performance.now() - run.start)) { S.marks = run.r.state.map(x => x ? 'ok' : null); paintScore(); }
}

// ---------- interfaccia ----------
const MODE = { free: 'Suona quello che vuoi: niente voti, niente metronomo.', wait: 'Il tasto da suonare si colora: giallo per la destra, azzurro per la sinistra. Il numero è il dito. Si va avanti solo quando lo suoni.', tempo: 'Quattro colpi di metronomo, poi suoni a ritmo. Alla fine vedi quante note erano giuste.' };
function setMode(m) {
  stop(); S.mode = m; store.set('mode', m); const l = lesson(), free = m === 'free';
  document.querySelectorAll('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  document.body.classList.toggle('free', free); $('modeText').textContent = MODE[m]; $('lessonBox').hidden = $('controls').hidden = free; $('next').hidden = true;
  $('title').textContent = free ? 'Suona libero' : l.title; $('goal').textContent = free ? 'Prova i suoni e trova le note da solo.' : l.goal;
  $('tips').innerHTML = (free ? [] : l.tips).map(t => `<li>${t}</li>`).join('');
  fillLessons(); setPiece(); $('result').textContent = '';
}
function pick(i) { S.lesson = i; loadLesson(); setMode(S.mode === 'free' ? 'wait' : S.mode); document.body.classList.remove('menu'); }
function setSource(src) {
  S.source = src; store.set('source', src); document.body.classList.toggle('pcsrc', src === 'pc');
  document.querySelectorAll('#source button').forEach(b => b.setAttribute('aria-pressed', b.dataset.source === src));
  show(src === 'pc' || store.get('corners2.' + S.layout.octaves) ? 'play' : 'print'); relabel();
}
function preview() { $('preview').hidden = S.tab !== 'print'; if (S.tab === 'print') $('preview').innerHTML = sheets(S.layout, $('names').checked); }
$('names').onchange = preview;
function show(tab) {
  S.tab = tab; release(); if (tab !== 'play') stop();
  document.querySelectorAll('#tabs button').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === tab));
  document.querySelectorAll('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== tab);
  document.body.classList.toggle('playing', tab === 'play'); preview(); document.body.classList.remove('menu'); paintKeys(); draw();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.tab));
document.querySelectorAll('#source button').forEach(b => b.onclick = () => setSource(b.dataset.source));
$('lessons').onclick = e => { const id = e.target.closest('button')?.dataset.id; if (id) pick(LESSONS.findIndex(l => l.id === id)); };
$('next').onclick = () => pick(S.lesson + 1);
$('freeBtn').onclick = () => { setMode('free'); document.body.classList.remove('menu'); };
document.querySelectorAll('#mode button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('octaves').onchange = e => { S.corners = null; setOctaves(+e.target.value); setPiece(); preview(); };
$('print').onclick = () => { $('sheets').innerHTML = sheets(S.layout, $('names').checked); window.print(); };
$('startCam').onclick = $('startCam2').onclick = startCamera;
$('camSel').onchange = e => { store.set('camera', e.target.value); startCamera(); };
$('turnBtn').onclick = () => { view.manual = true; turn90(1); };
$('flipBtn').onclick = () => { view.flip = !view.flip; store.set('flip2', view.flip); turn90(0); };
$('resetCal').onclick = () => { S.corners = defaults(); store.set('corners2.' + S.layout.octaves, null); recalibrate(); draw(); };
$('goPlay').onclick = () => show('play');
$('hands').onchange = () => { stop(); setPiece(); };
const closeMenu = () => document.body.classList.remove('menu');
$('go').onclick = $('go2').onclick = () => { closeMenu(); if (S.mode === 'free') setMode('wait'); go(); }; $('listen').onclick = $('listen2').onclick = () => { closeMenu(); if (S.mode === 'free') setMode('wait'); listen(); };
$('menu').onclick = () => document.body.classList.toggle('menu'); $('view').addEventListener('click', closeMenu);
$('swapCam').onclick = () => { store.set('facing', store.get('facing', 'user') === 'user' ? 'environment' : 'user'); store.set('camera', null); startCamera(); };
$('bpm').oninput = e => { $('bpmOut').textContent = e.target.value + ' bpm'; if (S.run) stop(); };
const bind = (id, out, fmt, fn) => { const el = $(id); el.value = store.get(id, el.value); const up = () => { $(out).textContent = fmt(+el.value); store.set(id, +el.value); fn(+el.value); }; el.oninput = up; up(); };
bind('sens', 'sensOut', v => Math.round(v * 100) + '%', v => det.sensitivity = v); bind('lat', 'latOut', v => v + ' ms', () => { });
async function setMic() {
  S.stopMic?.(); S.stopMic = null; det.micMode = false; const on = $('mic').checked; $('micSel').hidden = !on; if (!on) return;
  try {
    await piano.wake(); S.stopMic = await listenTaps(piano.ctx, $('micSel').value, level => { det.tap(performance.now(), level); S.taps = (S.taps || 0) + 1; }); det.micMode = true;
    const cur = $('micSel').value, mics = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
    $('micSel').replaceChildren(...mics.map(m => new Option(m.label || 'Microfono', m.deviceId, false, m.deviceId === cur)));
  } catch (e) { $('mic').checked = false; $('micSel').hidden = true; say('Microfono: ' + explain(e), true); }
}
$('mic').onchange = $('micSel').onchange = setMic;
$('sustain').onchange = e => piano.setSustain(e.target.checked);
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); piano.setSustain(true); } });
addEventListener('keyup', e => { if (e.code === 'Space') piano.setSustain($('sustain').checked); });
let mouse = null; const keyUp = () => { if (mouse !== null) { noteOff(mouse, 'mouse'); mouse = null; } };
$('keys').onpointerdown = $('pcview').onpointerdown = async e => { const m = e.target.closest?.('[data-midi]')?.dataset.midi; if (!m) return; keyUp(); mouse = +m; await piano.wake(); if (mouse === +m) noteOn(+m, 0.7, 'mouse'); };
addEventListener('pointerup', keyUp); addEventListener('pointercancel', keyUp);

setOctaves(store.get('octaves', 3)); S.lesson = Math.max(0, LESSONS.findIndex(l => l.id === store.get('lesson')));
loadLesson(); setMode(store.get('mode', 'wait')); setSource(phone ? 'cam' : store.get('source', 'pc'));
fit();
