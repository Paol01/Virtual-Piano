// Notazione: "nota/durata:dito" — durata in battiti, dito 1 (pollice) … 5 (mignolo). "+" unisce un accordo, "_" è pausa.
const L = (id, title, goal, tips, bpm, right, left = '') => ({ id, title, goal, tips, bpm, right, left });
export const LESSONS = [
  L('do', 'Il Do centrale', 'Trovare il Do e suonarlo col pollice destro', [
    'Cerca i gruppi di due tasti neri: il Do è il tasto bianco subito a sinistra.',
    'Siediti con i gomiti all’altezza del tavolo, polso morbido e dita curve, come se tenessi una pallina.',
    'Alza il dito di un paio di centimetri, scendi deciso e resta fermo sul tasto finché dura la nota.'], 60,
    'C4/1:1 C4/1:1 C4/2:1 C4/1:1 C4/1:1 C4/2:1 C4/4:1'),
  L('cinque', 'Cinque dita, mano destra', 'Un dito per tasto, da Do a Sol', [
    'Pollice sul Do, poi un dito per ogni tasto bianco: la mano non si sposta.',
    'Guarda il pentagramma: ogni nota sale di un gradino, come i tasti.'], 60,
    'C4/1:1 D4/1:2 E4/1:3 F4/1:4 G4/2:5 G4/2:5 G4/1:5 F4/1:4 E4/1:3 D4/1:2 C4/4:1'),
  L('salti', 'Passi e salti', 'Saltare un tasto senza guardare le dita', [
    'Da Do a Mi si salta un tasto: sul pentagramma la nota passa da riga a riga.',
    'Prova a guardare lo spartito e non le mani.'], 60,
    'C4/1:1 E4/1:3 G4/2:5 G4/1:5 E4/1:3 C4/2:1 D4/1:2 F4/1:4 D4/2:2 E4/1:3 C4/1:1 C4/2:1'),
  L('inno', 'Inno alla gioia', 'La prima melodia vera (Beethoven)', [
    'Usa le stesse cinque dita della lezione 2.',
    'La nota col punto dura un battito e mezzo: conta «uno-e-due».'], 72,
    'E4/1:3 E4/1:3 F4/1:4 G4/1:5 G4/1:5 F4/1:4 E4/1:3 D4/1:2 C4/1:1 C4/1:1 D4/1:2 E4/1:3 E4/1.5:3 D4/.5:2 D4/2:2 E4/1:3 E4/1:3 F4/1:4 G4/1:5 G4/1:5 F4/1:4 E4/1:3 D4/1:2 C4/1:1 C4/1:1 D4/1:2 E4/1:3 D4/1.5:2 C4/.5:1 C4/2:1'),
  L('sinistra', 'La mano sinistra', 'Le stesse cinque note, un’ottava sotto', [
    'Ora il mignolo (5) sta sul Do grave e il pollice (1) sul Sol.',
    'Le note della sinistra si leggono sul rigo in basso, in chiave di Fa.'], 60, '',
    'C3/1:5 D3/1:4 E3/1:3 F3/1:2 G3/2:1 G3/2:1 G3/1:1 F3/1:2 E3/1:3 D3/1:4 C3/4:5'),
  L('alterna', 'Una mano risponde all’altra', 'Passare la melodia da destra a sinistra', [
    'Appoggia tutte e due le mani in posizione prima di iniziare.',
    'Mentre una mano suona, l’altra resta rilassata sopra i suoi tasti.'], 60,
    'C4/1:1 D4/1:2 E4/2:3 _/4 E4/1:3 D4/1:2 C4/2:1 _/4',
    '_/4 C3/1:5 D3/1:4 E3/2:3 _/4 G3/1:1 E3/1:3 C3/2:5'),
  L('insieme', 'Due mani insieme', 'Tenere una nota a sinistra mentre la destra suona', [
    'La sinistra tiene premuto per quattro battiti: non sollevarla.',
    'Se ti blocchi, studia prima una mano sola.'], 56,
    'E4/1:3 D4/1:2 C4/1:1 D4/1:2 E4/1:3 E4/1:3 E4/2:3 D4/1:2 D4/1:2 D4/2:2 E4/1:3 G4/1:5 G4/2:5 E4/1:3 D4/1:2 C4/1:1 D4/1:2 E4/1:3 E4/1:3 E4/1:3 E4/1:3 D4/1:2 D4/1:2 E4/1:3 D4/1:2 C4/4:1',
    'C3/4:5 C3/4:5 G3/4:1 C3/4:5 C3/4:5 C3/4:5 G3/4:1 C3/4:5'),
  L('accordi', 'I primi tre accordi', 'Do, Fa e Sol: bastano per centinaia di canzoni', [
    'Le tre dita scendono insieme, come un pezzo unico.',
    'Il pollice e il mignolo si spostano poco: cerca il movimento più piccolo.'], 56,
    'C4+E4+G4/4:1+3+5 C4+F4+A4/4:1+4+5 C4+E4+G4/4:1+3+5 B3+D4+G4/4:1+2+5 C4+E4+G4/4:1+3+5'),
  L('scala', 'La scala di Do', 'Passare il pollice sotto la mano', [
    'Dopo il Mi il pollice passa sotto e prende il Fa: è il gesto che ti fa suonare oltre le cinque dita.',
    'È il movimento più difficile da vedere per la telecamera: vai piano.'], 56,
    'C4/1:1 D4/1:2 E4/1:3 F4/1:1 G4/1:2 A4/1:3 B4/1:4 C5/1:5 C5/1:5 B4/1:4 A4/1:3 G4/1:2 F4/1:1 E4/1:3 D4/1:2 C4/1:1'),
  L('neri', 'I tasti neri', 'Il Fa diesis, con la mano in posizione di Re', [
    'Sposta la mano: pollice sul Re, mignolo sul La. Il dito medio cade sul Fa diesis, un tasto nero.',
    'Per i tasti neri porta la mano un po’ più avanti, verso il fondo dei tasti.'], 56,
    'D4/1:1 E4/1:2 F#4/2:3 F#4/1:3 G4/1:4 A4/2:5 A4/1:5 G4/1:4 F#4/1:3 E4/1:2 D4/1:1 F#4/1:3 D4/2:1'),
  L('jingle', 'Jingle Bells', 'Un brano intero a due mani', [
    'La destra non esce mai dalle cinque dita, la sinistra suona solo Do e Sol.',
    'Prima «Aspetta me», poi «A tempo» quando arrivi in fondo senza fermarti.'], 80,
    'E4/1:3 E4/1:3 E4/2:3 E4/1:3 E4/1:3 E4/2:3 E4/1:3 G4/1:5 C4/1.5:1 D4/.5:2 E4/4:3 F4/1:4 F4/1:4 F4/1.5:4 F4/.5:4 F4/1:4 E4/1:3 E4/1.5:3 E4/.5:3 G4/1:5 G4/1:5 F4/1:4 D4/1:2 C4/4:1',
    'C3/4:5 C3/4:5 C3/4:5 C3/4:5 G3/4:1 C3/4:5 G3/4:1 C3/4:5'),
];
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const toMidi = n => { const m = /^([A-G])(#?)(\d)$/.exec(n); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] ? 1 : 0); };

export function parseTrack(text, hand) {
  let beat = 0; const out = [];
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    const [head, fingers = ''] = tok.split(':'), [names, d] = head.split('/'), dur = +d, fs = fingers.split('+');
    if (names !== '_') names.split('+').forEach((n, i) => out.push({ midi: toMidi(n), name: n, beat, dur, finger: +fs[i], hand }));
    beat += dur;
  }
  return { notes: out, beats: beat };
}
export function compile(lesson) {
  const r = parseTrack(lesson.right, 'R'), l = parseTrack(lesson.left, 'L');
  const notes = [...r.notes, ...l.notes].sort((a, b) => a.beat - b.beat || a.midi - b.midi), steps = [];
  for (const n of notes) { const s = steps.at(-1); if (s && s.beat === n.beat) s.notes.push(n); else steps.push({ beat: n.beat, notes: [n] }); }
  return { notes, steps, beats: Math.max(r.beats, l.beats) };
}

/** "Aspetta me": si va avanti solo quando sono state suonate tutte le note del passo. */
export class WaitRun {
  constructor(piece) { this.piece = piece; this.i = 0; this.hit = new Set(); this.errors = 0; this.total = piece.notes.length; }
  get step() { return this.piece.steps[this.i]; }
  get done() { return this.i >= this.piece.steps.length; }
  press(midi) {
    if (this.done) return 'done';
    if (!this.step.notes.some(n => n.midi === midi)) { this.errors++; return 'wrong'; }
    this.hit.add(midi);
    if (this.step.notes.every(n => this.hit.has(n.midi))) { this.i++; this.hit.clear(); return 'next'; }
    return 'partial';
  }
  get score() { return Math.round(100 * this.total / (this.total + this.errors)); }
}
/** "A tempo": ogni nota va suonata entro una finestra intorno al suo battito. */
export class TimedRun {
  constructor(piece, bpm, latency) { this.piece = piece; this.ms = 60000 / bpm; this.latency = latency; this.state = piece.notes.map(() => null); this.extra = 0; this.window = Math.min(300, this.ms * 0.45); }
  /** ms dall'inizio del brano, non ancora corretti per il ritardo */
  press(midi, ms) {
    const t = ms - this.latency; let best = -1, bd = this.window;
    this.piece.notes.forEach((n, i) => { const d = Math.abs(t - n.beat * this.ms); if (n.midi === midi && !this.state[i] && d <= bd) { best = i; bd = d; } });
    if (best < 0) { this.extra++; return false; }
    this.state[best] = { off: t - this.piece.notes[best].beat * this.ms }; return true;
  }
  get result() {
    const ok = this.state.filter(Boolean), off = ok.length ? ok.reduce((s, x) => s + x.off, 0) / ok.length : 0;
    return { hit: ok.length, total: this.state.length, extra: this.extra, off: Math.round(off), score: Math.round(100 * ok.length / (this.state.length + this.extra)) };
  }
}
