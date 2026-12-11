// D0UBL3 V1S10N — DSP worklets
const TAU = Math.PI * 2;
const ch2 = (i, c) => (i && i.length ? (i[c] || i[0]) : null);

class Crusher extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'bits', defaultValue: 8, minValue: 1, maxValue: 16 },
      { name: 'down', defaultValue: 1, minValue: 1, maxValue: 64 },
    ];
  }
  constructor() { super(); this.h = [0, 0]; this.c = 0; }
  process(I, O, P) {
    const o = O[0], n = o[0].length;
    const bits = P.bits[0], down = Math.max(1, P.down[0]);
    const q = Math.pow(2, bits - 1);
    let cEnd = this.c;
    for (let c = 0; c < o.length; c++) {
      const x = ch2(I[0], c), y = o[c];
      let h = this.h[c], cnt = this.c;
      for (let k = 0; k < n; k++) {
        if (cnt <= 0) { h = Math.round((x ? x[k] : 0) * q) / q; cnt += down; }
        cnt--; y[k] = h;
      }
      this.h[c] = h; cEnd = cnt;
    }
    this.c = cEnd;
    return true;
  }
}

// Beat repeater: captures the last `len` seconds and loops them while on.
class Repeater extends AudioWorkletProcessor {
  constructor() {
    super();
    this.N = Math.floor(sampleRate * 4);
    this.b = [new Float32Array(this.N), new Float32Array(this.N)];
    this.w = 0; this.on = false; this.len = 1000; this.pos = 0; this.st = 0; this.g = 0; this.gate = 1;
    this.port.onmessage = (e) => {
      const d = e.data;
      if (d.on) {
        const L = Math.max(128, Math.min(this.N - 1, Math.floor(d.len * sampleRate)));
        if (!this.on || d.retrig) { this.len = L; this.st = (this.w - L + this.N) % this.N; this.pos = 0; }
        else { this.len = L; }
        this.gate = d.gate || 1; this.on = true;
      } else this.on = false;
    };
  }
  process(I, O) {
    const o = O[0], n = o[0].length, N = this.N, F = 96;
    for (let k = 0; k < n; k++) {
      const xl = ch2(I[0], 0), xr = ch2(I[0], 1);
      const l = xl ? xl[k] : 0, r = xr ? xr[k] : l;
      this.g += ((this.on ? 1 : 0) - this.g) * 0.004;
      if (!this.on && this.g < 0.001) { this.b[0][this.w] = l; this.b[1][this.w] = r; this.w = (this.w + 1) % N; }
      let ol = l, or = r;
      if (this.g > 0.0005) {
        const p = this.pos, idx = (this.st + p) % N;
        const playLen = this.len * this.gate;
        let env = Math.min(1, p / F, (this.len - p) / F);
        if (p > playLen) env = 0;
        const rl = this.b[0][idx] * env, rr = this.b[1][idx] * env;
        ol = l * (1 - this.g) + rl * this.g; or = r * (1 - this.g) + rr * this.g;
        this.pos++; if (this.pos >= this.len) this.pos = 0;
      }
      o[0][k] = ol; if (o[1]) o[1][k] = or;
    }
    return true;
  }
}

// Random glitch events: reverse, stutter, octave-down, tape-stop.
class Glitch extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'chance', defaultValue: 0.3, minValue: 0, maxValue: 1 },
      { name: 'size', defaultValue: 0.15, minValue: 0.01, maxValue: 1 },
    ];
  }
  constructor() {
    super();
    this.N = Math.floor(sampleRate * 3);
    this.b = [new Float32Array(this.N), new Float32Array(this.N)];
    this.w = 0; this.cd = 0; this.ev = null;
  }
  process(I, O, P) {
    const o = O[0], n = o[0].length, N = this.N, F = 48;
    const chance = P.chance[0], size = Math.max(64, Math.floor(P.size[0] * sampleRate));
    for (let k = 0; k < n; k++) {
      const xl = ch2(I[0], 0), xr = ch2(I[0], 1);
      const l = xl ? xl[k] : 0, r = xr ? xr[k] : l;
      this.b[0][this.w] = l; this.b[1][this.w] = r;
      if (--this.cd <= 0) {
        this.cd = size;
        if (!this.ev && Math.random() < chance) {
          const type = Math.floor(Math.random() * 4);
          const seg = type === 1 ? Math.floor(size / [2, 4, 8][Math.floor(Math.random() * 3)]) : size;
          this.ev = { type, t: 0, len: size, seg, st: (this.w - seg + N) % N, ph: 0, sp: 1 };
        }
      }
      let ol = l, or = r;
      const e = this.ev;
      if (e) {
        let idx;
        if (e.type === 0) idx = e.st + (e.seg - 1 - (e.t % e.seg));
        else if (e.type === 1) idx = e.st + (e.t % e.seg);
        else if (e.type === 2) idx = e.st + Math.floor(e.t * 0.5);
        else { e.sp = Math.max(0, 1 - e.t / e.len); e.ph += e.sp; idx = e.st + Math.floor(e.ph); }
        idx = ((idx % N) + N) % N;
        const env = Math.min(1, e.t / F, (e.len - e.t) / F);
        ol = l * (1 - env) + this.b[0][idx] * env;
        or = r * (1 - env) + this.b[1][idx] * env;
        if (++e.t >= e.len) this.ev = null;
      }
      this.w = (this.w + 1) % N;
      o[0][k] = ol; if (o[1]) o[1][k] = or;
    }
    return true;
  }
}

// Granular cloud from a rolling buffer.
class Grain extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'size', defaultValue: 0.08, minValue: 0.005, maxValue: 1 },
      { name: 'dens', defaultValue: 20, minValue: 0.5, maxValue: 200 },
      { name: 'pitch', defaultValue: 0, minValue: -48, maxValue: 48 },
      { name: 'spread', defaultValue: 0.3, minValue: 0, maxValue: 2.5 },
      { name: 'freeze', defaultValue: 0, minValue: 0, maxValue: 1 },
    ];
  }
  constructor() {
    super();
    this.N = Math.floor(sampleRate * 3);
    this.b = [new Float32Array(this.N), new Float32Array(this.N)];
    this.w = 0; this.acc = 0; this.gr = [];
  }
  process(I, O, P) {
    const o = O[0], n = o[0].length, N = this.N;
    const size = Math.max(64, P.size[0] * sampleRate), dens = P.dens[0];
    const rate = Math.pow(2, P.pitch[0] / 12), spread = P.spread[0] * sampleRate, frz = P.freeze[0] > 0.5;
    for (let k = 0; k < n; k++) {
      const xl = ch2(I[0], 0), xr = ch2(I[0], 1);
      if (!frz) { this.b[0][this.w] = xl ? xl[k] : 0; this.b[1][this.w] = xr ? xr[k] : (xl ? xl[k] : 0); this.w = (this.w + 1) % N; }
      this.acc += dens / sampleRate;
      if (this.acc >= 1 && this.gr.length < 48) {
        this.acc -= 1;
        const back = size * Math.max(rate, 1) + 64 + Math.random() * spread;
        this.gr.push({ p: (this.w - back + N * 4) % N, t: 0, len: size, r: rate * (1 + (Math.random() - 0.5) * 0.01), pan: Math.random() });
      }
      let l = 0, r = 0;
      for (let g = this.gr.length - 1; g >= 0; g--) {
        const G = this.gr[g];
        const wdw = 0.5 - 0.5 * Math.cos(TAU * G.t / G.len);
        const i0 = Math.floor(G.p) % N, fr = G.p - Math.floor(G.p), i1 = (i0 + 1) % N;
        const sl = this.b[0][i0] + (this.b[0][i1] - this.b[0][i0]) * fr;
        const sr = this.b[1][i0] + (this.b[1][i1] - this.b[1][i0]) * fr;
        l += sl * wdw * (1 - G.pan * 0.6); r += sr * wdw * (0.4 + G.pan * 0.6);
        G.p += G.r; if (G.p >= N) G.p -= N;
        if (++G.t >= G.len) this.gr.splice(g, 1);
      }
      const norm = 1 / Math.max(1, Math.sqrt(dens * size / sampleRate) * 1.2);
      o[0][k] = l * norm; if (o[1]) o[1][k] = r * norm;
    }
    return true;
  }
}

// Master tap: records stereo blocks when asked.
class Tap extends AudioWorkletProcessor {
  constructor() {
    super(); this.rec = false; this.L = []; this.R = []; this.n = 0;
    this.port.onmessage = (e) => { this.rec = !!e.data.rec; if (!this.rec) this.flush(); };
  }
  flush() {
    if (!this.L.length) return;
    this.port.postMessage({ l: this.L, r: this.R }); this.L = []; this.R = []; this.n = 0;
  }
  process(I, O) {
    const i = I[0];
    if (i && i.length) {
      if (O[0]) for (let c = 0; c < O[0].length; c++) O[0][c].set(i[c] || i[0]);
      if (this.rec) {
        this.L.push(new Float32Array(i[0])); this.R.push(new Float32Array(i[1] || i[0]));
        this.n += i[0].length; if (this.n > 16384) this.flush();
      }
    }
    return true;
  }
}

registerProcessor('dv-crusher', Crusher);
registerProcessor('dv-repeater', Repeater);
registerProcessor('dv-glitch', Glitch);
registerProcessor('dv-grain', Grain);
registerProcessor('dv-tap', Tap);
