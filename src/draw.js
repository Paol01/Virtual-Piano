import { NAMES, WHITE_W, KEY_L } from './core.js';
const r = n => +n.toFixed(2);

export function sheets(layout, names) {
  const whites = layout.octaves * 7 + 1, pages = Math.ceil(whites / 11), per = Math.ceil(whites / pages), out = [];
  const X0 = 19, Y0 = 26, corner = (x, y, t, dx, dy) => `<path d="M${x - 5} ${y}h10M${x} ${y - 5}v10" stroke="#000" stroke-width=".5"/><text x="${x + dx}" y="${y + dy}" font-size="8" font-weight="700" text-anchor="middle">${t}</text>`;
  for (let p = 0; p < pages; p++) {
    const from = p * per, to = Math.min(whites, from + per), a = from * WHITE_W, w = (to - from) * WHITE_W;
    const keys = [...layout.keys].sort((m, n) => m.black - n.black).map(k => {
      const x0 = Math.max(k.x0, a), x1 = Math.min(k.x1, a + w); if (x1 <= x0) return '';
      const name = names && !k.black ? `<text x="${r((k.x0 + k.x1) / 2)}" y="144" font-size="5" fill="#666" text-anchor="middle">${NAMES[k.midi % 12]}${k.midi === 60 ? ' •' : ''}</text>` : '';
      return `<rect x="${r(x0)}" y="0" width="${r(x1 - x0)}" height="${k.y1}" fill="${k.black ? '#9a9a9a' : '#fff'}" stroke="#000" stroke-width=".35"/>${name}`;
    }).join('');
    const cut = x => `<path d="M${x} ${Y0 - 12}V${Y0 + KEY_L + 12}" stroke="#000" stroke-width=".3" stroke-dasharray="2 2"/>`;
    out.push(`<svg viewBox="0 0 297 209" font-family="Arial,sans-serif"><text x="${X0}" y="10" font-size="4">Foglio ${p + 1} di ${pages}${p ? ': unisci il bordo sinistro al foglio precedente' : ''}. Questo lato va lontano da te.</text>
      <g transform="translate(${X0 - a} ${Y0})">${keys}</g>${p ? cut(X0) : ''}${p < pages - 1 ? cut(r(X0 + w)) : ''}
      ${p === 0 ? corner(X0, Y0, 'A', -8, 3) + corner(X0, Y0 + KEY_L, 'D', -8, 3) : ''}${p === pages - 1 ? corner(r(X0 + w), Y0, 'B', 8, 3) + corner(r(X0 + w), Y0 + KEY_L, 'C', 8, 3) : ''}
      <path d="M${X0 + 20} 193h100m0-2v4m-100-4v4" stroke="#000" stroke-width=".4" fill="none"/><text x="${X0 + 124}" y="194.5" font-size="4">Questa riga deve misurare 10 cm. Il pallino segna il Do centrale.</text></svg>`);
  }
  return out.join('');
}

/** state.next: midi -> { finger, hand }; state.letters: midi -> lettera del computer */
export function screenKeys(layout, state, H = 78) {
  const bh = H * 0.56, low = H - bh, out = [];
  for (const k of [...layout.keys].sort((a, b) => a.black - b.black)) {
    const n = state.next.get(k.midi), on = state.on.has(k.midi), h = k.black ? bh : H, cx = r((k.x0 + k.x1) / 2), w = k.x1 - k.x0, letter = state.letters?.get(k.midi);
    out.push(`<rect class="k ${k.black ? 'b' : 'w'}${n ? ' next' + n.hand : ''}${on ? ' on' : ''}" data-midi="${k.midi}" x="${r(k.x0 + 0.3)}" y="-4" width="${r(w - 0.6)}" height="${r(h + 4)}" rx="${k.black ? 1.4 : 2}"/>`);
    const tight = n && letter && !k.black && low < 30, ly = k.black ? bh - 5 : H - 11; // poco spazio: lettera e dito affiancati
    if (letter) out.push(`<text class="letter${k.black ? ' inv' : ''}" x="${r(cx - (tight ? 5 : 0))}" y="${r(ly)}">${letter.replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`)}</text>`);
    if (!k.black) out.push(`<text class="name" x="${cx}" y="${r(H - 3.6)}">${NAMES[k.midi % 12]}</text>`);
    if (n) { const y = k.black ? bh - 19 : tight ? H - 14 : bh + Math.min(6, low * 0.2), dx = r(cx + (tight ? 5 : 0)); out.push(`<circle class="dot" cx="${dx}" cy="${r(y)}" r="5"/><text class="finger" x="${dx}" y="${r(y + 2.6)}">${n.finger}</text>`); }
  }
  return `<svg viewBox="0 0 ${layout.width} ${r(H)}">${out.join('')}</svg>`;
}

// ---------- pentagramma ----------
const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const X = 92, BEAT = 72, HALF = 5;
/** Passo sempre uguale, anche a cavallo delle battute: così la barra scorre senza salti. */
export const beatX = b => X + b * BEAT;
export const NOTE_X = 12; // centro della nota rispetto al suo battito
export function score(piece, marks) {
  const bars = piece.beats / 4, W = beatX(piece.beats) + 10, top = { R: 42, L: 128 }, s = [];
  for (const h of ['R', 'L']) for (let i = 0; i < 5; i++) s.push(`<path d="M12 ${top[h] + i * 10}H${W}" stroke="#9b8a95"/>`);
  s.push(`<path d="M12 ${top.R}V${top.L + 40}" stroke="#26101f" stroke-width="2"/>`);
  s.push(`<g font-family="'Segoe UI Symbol','Noto Music','Noto Sans Symbols2',serif"><text x="18" y="${top.R + 36}" font-size="44">𝄞</text><text x="18" y="${top.L + 31}" font-size="36">𝄢</text></g>`);
  for (const h of ['R', 'L']) s.push(`<g font-size="23" font-weight="700" font-family="Georgia,serif"><text x="60" y="${top[h] + 18}">4</text><text x="60" y="${top[h] + 38}">4</text></g>`);
  for (let b = 1; b <= bars; b++) { const x = beatX(b * 4) - (b === bars ? 0 : 9); s.push(`<path d="M${x} ${top.R}V${top.L + 40}" stroke="#26101f" stroke-width="${b === bars ? 3 : 1}"/>`); }
  piece.notes.forEach((n, i) => {
    const pos = STEP[n.name[0]] + 7 * +n.name.at(-1), x = beatX(n.beat) + NOTE_X, t = top[n.hand];
    const y = n.hand === 'R' ? t + 40 - (pos - 30) * HALF : t + 40 - (pos - 18) * HALF; // riga bassa: Mi4 / Sol2
    const c = { ok: '#1b8a63', bad: '#d1304b' }[marks[i]] || '#26101f';
    for (let ly = t + 50; ly <= y; ly += 10) s.push(`<path d="M${x - 11} ${ly}h22" stroke="#26101f"/>`);
    for (let ly = t - 10; ly >= y; ly -= 10) s.push(`<path d="M${x - 11} ${ly}h22" stroke="#26101f"/>`);
    if (marks[i] === 'next') s.push(`<circle cx="${x}" cy="${y}" r="13" fill="${n.hand === 'R' ? '#ffb81c' : '#62c6ea'}"/>`);
    s.push(`<ellipse cx="${x}" cy="${y}" rx="6" ry="4.4" transform="rotate(-18 ${x} ${y})" fill="${n.dur >= 2 ? 'none' : c}" stroke="${c}" stroke-width="1.8"/>`);
    const upStem = y > t + 20;
    if (n.dur < 4) { const sx = upStem ? x + 5.6 : x - 5.6, ey = upStem ? y - 32 : y + 32; s.push(`<path d="M${sx} ${y}V${ey}${n.dur < 1 ? (upStem ? 'q2 8 8 12' : 'q2 -8 8 -12') : ''}" stroke="${c}" stroke-width="1.6" fill="none"/>`); }
    if (n.dur === 1.5 || n.dur === 3) s.push(`<circle cx="${x + 11}" cy="${y - 2}" r="2" fill="${c}"/>`);
    if (n.name[1] === '#') s.push(`<text x="${x - 18}" y="${y + 6}" font-size="17" fill="${c}">♯</text>`);
    const chord = piece.notes.filter(m => m.beat === n.beat && m.hand === n.hand), k = chord.indexOf(n);
    s.push(`<text x="${x}" y="${n.hand === 'R' ? 12 + (chord.length - 1 - k) * 11 - (chord.length > 1 ? 2 : 0) : 190}" font-size="13" font-weight="700" text-anchor="middle" fill="${n.hand === 'R' ? '#8a5a00' : '#0b6a8c'}">${n.finger}</text>`);
  });
  return `<svg viewBox="0 0 ${W} 200" width="${W}" height="200" role="img" aria-label="Spartito della lezione"><rect id="cursor" x="-50" y="30" width="3" height="150" fill="#d1304b"/>${s.join('')}</svg>`;
}
