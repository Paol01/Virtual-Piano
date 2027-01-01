// Geometria della tastiera, posa della telecamera e rilevamento del tocco.
// Coordinate del foglio in mm, viste da chi suona: x = dal grave all'acuto,
// y = dal bordo lontano (0) al bordo vicino (150), altezza h sopra il foglio.

export const WHITE_W = 23.5, KEY_L = 150, BLACK_W = 13.7, BLACK_L = 95;
const WHITE_PC = [0, 2, 4, 5, 7, 9, 11];
// Centro di ogni tasto nero in larghezze di tasto bianco dal Do dell'ottava
const BLACK_CENTER = { 1: 0.93, 3: 2.07, 6: 3.91, 8: 5.0, 10: 6.09 };
export const NAMES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

/** Da un Do (startMidi) a un altro Do, `octaves` ottave sopra, compreso. */
export function makeLayout(startMidi, octaves) {
  const keys = [];
  for (let i = 0; i <= octaves * 7; i++) {
    const midi = startMidi + 12 * Math.floor(i / 7) + WHITE_PC[i % 7];
    keys.push({ midi, black: false, x0: i * WHITE_W, x1: (i + 1) * WHITE_W, y0: 0, y1: KEY_L });
  }
  for (let o = 0; o < octaves; o++) for (const pc of [1, 3, 6, 8, 10]) {
    const c = (o * 7 + BLACK_CENTER[pc]) * WHITE_W;
    keys.push({ midi: startMidi + o * 12 + pc, black: true, x0: c - BLACK_W / 2, x1: c + BLACK_W / 2, y0: 0, y1: BLACK_L });
  }
  return { keys, width: (octaves * 7 + 1) * WHITE_W, height: KEY_L, startMidi, octaves };
}

export function keyAt(layout, x, y) {
  // Un dito può sporgere un po' dai bordi e valere lo stesso
  if (x < -4 || x > layout.width + 4 || y < -8 || y > layout.height + 15) return null;
  const cx = Math.min(Math.max(x, 0.01), layout.width - 0.01), cy = Math.min(Math.max(y, 0), layout.height);
  const hit = black => layout.keys.find(k => k.black === black && cx >= k.x0 && cx < k.x1 && cy <= k.y1);
  return hit(true) || hit(false) || null;
}

// ---------- algebra ----------
export const mulV = (m, v) => [0, 1, 2].map(r => m[r][0] * v[0] + m[r][1] * v[1] + m[r][2] * v[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => Math.sqrt(dot(a, a));
const scale = (a, s) => a.map(x => x * s);
function inv3(m) {
  const [a, b, c] = m, x = cross(b, c), y = cross(c, a), z = cross(a, b), d = dot(a, x);
  if (Math.abs(d) < 1e-12) return null;
  return [0, 1, 2].map(r => [x[r] / d, y[r] / d, z[r] / d]);
}
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/**
 * Posa della telecamera dai 4 angoli della tastiera nell'immagine, nell'ordine
 * lontano-grave, lontano-acuto, vicino-acuto, vicino-grave (pixel).
 */
export function calibrate(corners, layout, vw, vh) {
  const S = 100; // mm -> unità vicine a 1, per stabilità numerica
  const w = layout.width / S, h = layout.height / S;
  const P = [[0, 0], [w, 0], [w, h], [0, h]];
  const A = [], b = [];
  corners.forEach(([px, py], i) => {
    const u = (px - vw / 2) / vw, v = (py - vh / 2) / vw, [x, y] = P[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  });
  const s = solve(A, b);
  if (!s) return null;
  const H = [[s[0], s[1], s[2]], [s[3], s[4], s[5]], [s[6], s[7], 1]];
  const col = i => [H[0][i], H[1][i], H[2][i]];
  const h1 = col(0), h2 = col(1), h3 = col(2);
  // Focale ricavata dalla prospettiva (pixel quadrati, centro ottico al centro)
  const a1 = h1[0] * h2[0] + h1[1] * h2[1], b1 = h1[2] * h2[2];
  const a2 = h1[0] ** 2 + h1[1] ** 2 - h2[0] ** 2 - h2[1] ** 2, b2 = h1[2] ** 2 - h2[2] ** 2;
  const wInv = -(a1 * b1 + a2 * b2) / (a1 * a1 + a2 * a2);
  let f = wInv > 0 ? 1 / Math.sqrt(wInv) : 0, focalGuessed = false;
  if (!(f > 0.5 && f < 2.5)) { f = 0.85; focalGuessed = true; }
  const k = c => [c[0] / f, c[1] / f, c[2]];
  let r1 = k(h1), r2 = k(h2), t = k(h3);
  let l = 2 / (norm(r1) + norm(r2));
  if (t[2] < 0) l = -l;
  r1 = scale(r1, l); r2 = scale(r2, l); t = scale(t, l);
  let up = scale(cross(r1, r2), -1);
  up = scale(up, 1 / norm(up));
  const center = [0, 1, 2].map(i => r1[i] * w / 2 + r2[i] * h / 2 + t[i]);
  const sinEl = -dot(center, up) / norm(center); // > 0: la telecamera sta sopra il foglio
  const plane = hmm => { const q = hmm / S; return [0, 1, 2].map(i => [r1[i], r2[i], t[i] + up[i] * q]); };
  const project = (x, y, hmm = 0) => {
    const p = mulV(plane(hmm), [x / S, y / S, 1]);
    return [p[0] / p[2] * f * vw + vw / 2, p[1] / p[2] * f * vw + vh / 2];
  };
  const unproject = (px, py, hmm = 0) => {
    const inv = inv3(plane(hmm));
    if (!inv) return [NaN, NaN];
    const p = mulV(inv, [(px - vw / 2) / vw / f, (py - vh / 2) / vw / f, 1]);
    return [p[0] / p[2] * S, p[1] / p[2] * S];
  };
  /** Direzione "in giù" nell'immagine e pixel per mm verticale, in un punto del foglio. */
  const vertical = (x, y) => {
    const a = project(x, y, 20), c = project(x, y, 0), dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy);
    return { dx: dx / L, dy: dy / L, pxPerMm: L / 20 };
  };
  return { project, unproject, vertical, focalGuessed, focal: f,
    elevation: Math.asin(Math.max(-1, Math.min(1, sinEl))) * 180 / Math.PI, mirrored: sinEl < 0 };
}

// ---------- tocco ----------
export const TIPS = [4, 8, 12, 16, 20];
const NOISY = 5; // mm
const TIP_H = 7; // il punto "polpastrello" del modello sta circa 7 mm sopra il foglio

/**
 * Un dito "suona" quando scende in fretta e poi si ferma; smette quando risale.
 * Con il microfono attivo il colpo sul tavolo conferma (e anticipa) il tocco.
 */
export class TouchDetector {
  constructor() { this.hands = []; this.sensitivity = 1; this.micMode = false; this.lastTap = null; }

  setGeometry(cal, layout) { this.cal = cal; this.layout = layout; }
  reset() { const ev = this.hands.flatMap(h => this.#drop(h)); this.hands = []; return ev; }

  tap(time, level) { this.lastTap = { time, level, used: null }; }

  #drop(h) {
    return h.fingers.map((f, i) => [f, i]).filter(([f]) => f.down).map(([f, i]) => { f.down = false; return { type: 'off', midi: f.midi, finger: i }; });
  }

  /** hands: array di 21 punti [x,y] in pixel. time in ms. Ritorna eventi on/off. */
  update(hands, time) {
    const ev = [];
    if (!this.cal) return ev;
    // Riaggancia ogni mano alla più vicina del fotogramma prima
    const free = new Set(this.hands), seen = new Set(), pairs = [];
    hands.forEach((lm, i) => this.hands.forEach(h => pairs.push([Math.hypot(h.cx - lm[9][0], h.cy - lm[9][1]), i, h])));
    pairs.sort((a, b) => a[0] - b[0]);
    const match = new Map();
    for (const [d, i, h] of pairs) {
      const size = Math.hypot(h.cx - h.wx, h.cy - h.wy) + 30;
      if (d < size * 1.5 && !match.has(i) && free.has(h)) { match.set(i, h); free.delete(h); }
    }
    hands.forEach((lm, i) => {
      let h = match.get(i);
      if (!h) { h = { born: time, fingers: TIPS.map(() => ({ down: false })) }; this.hands.push(h); }
      h.cx = lm[9][0]; h.cy = lm[9][1]; h.wx = lm[0][0]; h.wy = lm[0][1]; h.seen = time; seen.add(h);
      this.#hand(h, lm, time, ev);
    });
    this.hands = this.hands.filter(h => {
      if (seen.has(h) || time - h.seen < 200) return true;
      ev.push(...this.#drop(h)); return false;
    });
    return ev;
  }

  #hand(h, lm, time, ev) {
    const minDrop = 8 / this.sensitivity, minSpeed = 70 / this.sensitivity;
    h.fingers.forEach((f, i) => {
      const [px, py] = lm[TIPS[i]];
      const [x, y] = this.cal.unproject(px, py, TIP_H);
      const ref = this.cal.vertical(Math.min(Math.max(x || 0, 0), this.layout.width), this.layout.height / 2);
      // Spostamento tra due fotogrammi lungo la verticale, in mm
      const dt = f.t ? (time - f.t) / 1000 : 0;
      if (!dt || dt > 0.25) {
        Object.assign(f, { q: 0, v: 0, peak: 0, vmax: 0, noise: 0, last: 0, wait: 0, lifted: 0, t: time, px, py, x, y });
        return;
      }
      const d = ((px - f.px) * ref.dx + (py - f.py) * ref.dy) / ref.pxPerMm;
      f.q += d; f.dt = dt; f.v = d / dt; // q cresce scendendo
      // Tremolio: quanto cambia il movimento da un fotogramma all'altro. Dito coperto = punti che ballano.
      f.noise += (Math.min(Math.abs(d - f.last), 25) - f.noise) * 0.12; f.last = d;
      f.t = time; f.px = px; f.py = py; f.x = x; f.y = y;
      if (f.down) {
        if (f.q > f.contact) { if (time - f.since < 120) f.strike += f.q - f.contact; f.contact = f.q; }
        f.lifted = f.q < f.contact - Math.max(5, f.noise) ? f.lifted + 1 : 0;
        if (f.lifted > 1) {
          f.down = false; f.peak = f.q; f.vmax = 0;
          ev.push({ type: 'off', midi: f.midi, finger: i });
        }
        return;
      }
      // Il punto più alto "scivola" verso la posizione attuale: le derive lente non contano
      f.peak = Math.min(f.q, f.peak + 25 * dt);
      f.drop = f.q - f.peak;
      if (f.v > 0) f.vmax = Math.max(f.vmax, f.v);
      if (f.drop < 2) f.vmax = Math.max(0, f.v);
    });

    // Appena la mano compare il modello si assesta: quei movimenti non sono tocchi
    if (time - h.born < 350) { for (const f of h.fingers) { f.peak = f.q; f.vmax = 0; f.drop = 0; } return; }

    // Con poche immagini al secondo ogni salto è più grande: non è tremolio
    const noisy = f => f.noise > NOISY * Math.max(1, (f.dt || 0) * 30);
    const tapped = this.lastTap && time - this.lastTap.time < 280 && !(time - (this.lastTap.used ?? time) > 80);
    const lead = Math.max(...h.fingers.map(f => f.down ? (time - f.since < 200 ? f.strike : 0) : (noisy(f) ? 0 : f.drop || 0)));
    h.fingers.forEach((f, i) => {
      if (f.down || !f.drop) return;
      const need = noisy(f) ? Math.max(minDrop, 1.6 * f.noise) : minDrop;
      const strong = f.drop > need && f.vmax > minSpeed;
      const weak = f.drop > need * 0.85 && f.vmax > minSpeed * 0.85;
      const stopped = f.v < f.vmax * 0.45;
      const go = this.micMode ? tapped && weak && (stopped || f.dt < 0.04) : strong && stopped;
      // Le dita vicine si muovono un po' insieme a quella che suona: vince chi scende di più
      if (f.wait ? f.drop < need || f.drop < lead * 0.6 : !go || f.drop < lead * 0.6) { f.wait = 0; return; }
      // Su un dito che trema si aspetta un fotogramma in più prima di credergli
      if (noisy(f) && !f.wait) { f.wait = 1; return; }
      f.wait = 0;
      const key = keyAt(this.layout, f.x, f.y);
      const speed = f.vmax;
      if (key) {
        if (tapped) this.lastTap.used ??= time;
        Object.assign(f, { down: true, lifted: 0, since: time, contact: f.q, strike: f.drop, midi: key.midi });
        ev.push({ type: 'on', midi: key.midi, velocity: Math.min(1, Math.max(0.3, speed / 450)), finger: i, x: f.x, y: f.y });
      }
      f.peak = f.q; f.vmax = 0; f.drop = 0;
    });
  }
}
