// Tastiera del computer: le posizioni (code) sono fisse, le lettere dipendono dalla disposizione.
import { NAMES } from './core.js';

// Mani affiancate, come quando si scrive: sinistra su Q W E R T (Do3-Sol3), destra da Y (Do4) in poi.
// I tasti neri stanno nella fila dei numeri. Quelli tra le due mani (La3-Si3) sono sotto il pollice destro, F G H.
const LEFT = { KeyQ: 48, Digit2: 49, KeyW: 50, Digit3: 51, KeyE: 52, KeyR: 53, Digit5: 54, KeyT: 55, Digit6: 56 };
const RIGHT = { KeyF: 57, KeyG: 58, KeyH: 59, KeyY: 60, Digit7: 61, KeyU: 62, Digit8: 63, KeyI: 64, KeyO: 65, Digit0: 66, KeyP: 67, Minus: 68, BracketLeft: 69, Equal: 70, BracketRight: 71, Backslash: 72 };
export const KEY_MIDI = new Map(Object.entries({ ...LEFT, ...RIGHT }));
export const MIDI_KEY = new Map([...KEY_MIDI].map(([c, m]) => [m, c]));

const IT = { Backquote: '\\', Minus: "'", Equal: 'ì', BracketLeft: 'è', BracketRight: '+', Semicolon: 'ò', Quote: 'à', Backslash: 'ù', IntlBackslash: '<', Comma: ',', Period: '.', Slash: '-' };
const US = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backslash: '\\', IntlBackslash: '<', Comma: ',', Period: '.', Slash: '/' };
const base = code => /^Key/.test(code) ? code[3] : /^Digit/.test(code) ? code[5] : '';

export class ComputerKeyboard {
  constructor(saved) {
    this.labels = new Map(saved || []); this.source = saved ? 'salvata' : 'ipotesi';
    this.defaults = /^it/i.test(navigator.language) ? IT : US;
  }
  /** Chrome ed Edge sanno quale disposizione è attiva in Windows. Altrove si impara dai tasti premuti. */
  async detect() {
    const map = await navigator.keyboard?.getLayoutMap?.().catch(() => null);
    if (map?.size) { this.labels = new Map(map); this.source = 'rilevata'; }
  }
  learn(e) {
    if (this.source === 'rilevata' || e.key.length !== 1 || e.shiftKey || e.altKey || this.labels.get(e.code) === e.key) return false;
    this.labels.set(e.code, e.key); return true;
  }
  label(code) { return (this.labels.get(code) || this.defaults[code] || base(code)).toUpperCase(); }
  get name() {
    const k = c => this.label(c);
    if (k('Semicolon') === 'Ò') return 'italiana';
    if (k('KeyQ') === 'A') return 'francese';
    if (k('Semicolon') === 'Ñ') return 'spagnola';
    if (k('KeyY') === 'Z') return 'tedesca';
    if (k('Semicolon') === ';') return 'inglese o americana';
    return 'non riconosciuta';
  }
  /** Formato fisico: con Invio alto e tasto < accanto a Maiusc (ISO), oppure americano (ANSI, ù sopra Invio).
   *  Il browser non lo dice: si parte da quello di Paolo (ANSI); il tasto < o il pulsante lo cambiano. */
  iso = false;
}

const esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export function drawKeyboard(kb, state, inRange) {
  const U = 40, iso = kb.iso, out = [];
  const key = (code, x, y, w = 1, text) => {
    const midi = KEY_MIDI.get(code), use = midi !== undefined && inRange(midi), black = use && NAMES[midi % 12].length > 1 && /♯/.test(NAMES[midi % 12]);
    const next = use && MIDI_KEY.get(midi) === code ? state.next.get(midi) : undefined, on = state.pressed.has(code);
    const cls = 'c' + (use ? (black ? ' b' : ' w') + (code in LEFT ? ' hL' : ' hR') : '') + (next ? ' next' + next.hand : '') + (on ? ' on' : ''), X = x * U + 1.5, Y = y * U + 1.5, W = w * U - 3;
    out.push(`<g class="${cls}"${use ? ` data-midi="${midi}"` : ''}><rect x="${X}" y="${Y}" width="${W}" height="${U - 3}" rx="5"/>`
      + `<text class="l" x="${X + (use ? 7 : W / 2)}" y="${Y + (use ? 16 : 23)}"${use ? '' : ' text-anchor="middle"'}>${esc(text ?? kb.label(code))}</text>`
      + (use && !black && !next ? `<rect class="hand" x="${X + 6}" y="${Y + U - 7}" width="${W - 12}" height="2.5" rx="1"/>` : '')
      + (use ? `<text class="n" x="${X + W - 5}" y="${Y + 28}" text-anchor="end">${next ? next.finger : NAMES[midi % 12]}</text>` : '') + '</g>');
  };
  const row = (codes, x, y) => codes.forEach((c, i) => key(c, x + i, y));
  row(['Backquote', ...'1234567890'.split('').map(d => 'Digit' + d), 'Minus', 'Equal'], 0, 0); key('', 13, 0, 2, '⌫');
  key('', 0, 1, 1.5, 'Tab'); row([...'QWERTYUIOP'].map(c => 'Key' + c).concat('BracketLeft', 'BracketRight'), 1.5, 1); if (iso) key('', 13.5, 1, 1.5, 'Invio'); else key('Backslash', 13.5, 1, 1.5);
  key('', 0, 2, 1.75, 'Bloc'); row([...'ASDFGHJKL'].map(c => 'Key' + c).concat('Semicolon', 'Quote'), 1.75, 2); if (iso) { key('Backslash', 12.75, 2); key('', 13.75, 2, 1.25, ''); } else key('', 12.75, 2, 2.25, 'Invio');
  if (iso) { key('', 0, 3, 1.25, '⇧'); key('IntlBackslash', 1.25, 3); } else key('', 0, 3, 2.25, '⇧');
  row([...'ZXCVBNM'].map(c => 'Key' + c).concat('Comma', 'Period', 'Slash'), 2.25, 3); key('', 12.25, 3, 2.75, '⇧');
  key('Space', 3.75, 4, 6.25, 'Spazio: pedale');
  return `<svg viewBox="0 0 ${15 * U} ${5 * U}" role="img" aria-label="La tua tastiera: i tasti chiari sono i tasti bianchi del piano, quelli scuri i tasti neri">${out.join('')}</svg>`;
}
