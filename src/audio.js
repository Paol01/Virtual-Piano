// Pianoforte campionato: un campione ogni tre semitoni, intonato con la velocità di lettura.
export class Piano {
  constructor(files) { this.files = files; this.voices = new Map(); this.buffers = new Map(); this.sustain = false; }
  start() {
    return this.ready ??= (async () => {
      this.ctx = new AudioContext({ latencyHint: 0 });
      this.out = new DynamicsCompressorNode(this.ctx, { threshold: -14, ratio: 4, attack: 0.002, release: 0.2 });
      this.out.connect(this.ctx.destination);
      await Promise.all(Object.entries(this.files).map(async ([midi, b64]) =>
        this.buffers.set(+midi, await this.ctx.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer))));
    })();
  }
  async wake() { await this.start(); if (this.ctx.state !== 'running') await this.ctx.resume(); }
  on(midi, velocity = 0.7, when = 0) {
    if (!this.buffers.size) return;
    this.off(midi, true);
    const base = [...this.buffers.keys()].reduce((a, b) => Math.abs(b - midi) < Math.abs(a - midi) ? b : a);
    const src = new AudioBufferSourceNode(this.ctx, { buffer: this.buffers.get(base), playbackRate: 2 ** ((midi - base) / 12) });
    const gain = new GainNode(this.ctx, { gain: 0.15 + 1.3 * velocity ** 1.6 });
    src.connect(gain).connect(this.out); src.start(when);
    const v = { src, gain, held: true }; this.voices.set(midi, v);
    src.onended = () => { if (this.voices.get(midi) === v) this.voices.delete(midi); };
    return v;
  }
  off(midi, force) {
    const v = this.voices.get(midi); if (!v) return;
    v.held = false; if (this.sustain && !force) return;
    v.gain.gain.setTargetAtTime(0, this.ctx.currentTime, force ? 0.015 : 0.09); v.src.stop(this.ctx.currentTime + 0.6);
    this.voices.delete(midi);
  }
  setSustain(on) { this.sustain = on; if (!on) for (const [m, v] of [...this.voices]) if (!v.held) this.off(m); }
  click(strong) {
    const t = this.ctx.currentTime, o = new OscillatorNode(this.ctx, { frequency: strong ? 1500 : 1000 }), g = new GainNode(this.ctx, { gain: 0.18 });
    g.gain.setTargetAtTime(0, t + 0.01, 0.012); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.1);
  }
}

// Colpi sul tavolo: energia ad alta frequenza molto sopra il rumore di fondo.
const WORKLET = `registerProcessor('tap',class extends AudioWorkletProcessor{
  constructor(){super();this.p=0;this.slow=1e-3;this.fast=0;this.wait=0}
  process(i){const x=i[0][0];if(!x)return true;let e=0;for(const s of x){const d=s-this.p;this.p=s;e+=d*d}
    e=Math.sqrt(e/x.length);this.fast=Math.max(e,this.fast*.7);
    if(this.wait>0)this.wait-=x.length/sampleRate;
    else if(this.fast>.004&&this.fast>this.slow*6){this.port.postMessage(this.fast);this.wait=.07}
    this.slow+=(Math.min(e,this.slow*3)-this.slow)*.01;return true}})`;
export async function listenTaps(ctx, deviceId, onTap) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const url = 'data:text/javascript,' + encodeURIComponent(WORKLET);
  await (ctx.tapReady ??= ctx.audioWorklet.addModule(url));
  const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0 });
  node.port.onmessage = e => onTap(e.data); src.connect(node);
  return () => { src.disconnect(); node.port.onmessage = null; stream.getTracks().forEach(t => t.stop()); };
}
