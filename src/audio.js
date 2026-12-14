// 老牧师鬼畜音效包 + 8-bit 合成混合音频引擎
const PACK_NAMES = [
  'godzilla', 'nailong', 'hungry', 'diulei',
  'scream1', 'scream2', 'aiyo', 'angry',
  'thunder', 'wow', 'yohoho', 'bahaha', 'en',
];

class LaomushiAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.buffers = new Map();
    this.loading = false;
    this.lastPlayed = new Map();
    this.nodes=new Set();
    this.timers=new Set();
  }

  stop(){
    for(const timer of this.timers)clearTimeout(timer);
    this.timers.clear();
    for(const node of this.nodes)try{node.stop()}catch{}
    this.nodes.clear();this.lastPlayed.clear();
  }
  later(fn,ms){
    if(!this.enabled)return;
    const timer=setTimeout(()=>{this.timers.delete(timer);fn()},ms);
    this.timers.add(timer);
  }
  track(node){
    this.nodes.add(node);
    node.onended=()=>this.nodes.delete(node);
  }
  _ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.loading) {
      this.loading = true;
      this._preloadAll();
    }
    return this.ctx;
  }

  async _preloadAll() {
    const ctx = this.ctx;
    if (!ctx) return;
    await Promise.all(PACK_NAMES.map(async name => {
      try {
        const res = await fetch(`snd/${name}.mp3`);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        const buf = await ctx.decodeAudioData(arr);
        this.buffers.set(name, buf);
      } catch {}
    }));
  }

  // 播放指定老牧师音效，支持 gap 节流与 rate 随机变速
  play(name, { vol = 0.72, rate = 1.0, gap = 0.25 } = {}) {
    const ctx = this._ensure();
    if (!ctx) return false;
    const now = performance.now() / 1000;
    const prev = this.lastPlayed.get(name) || 0;
    if (now - prev < gap) return false;

    const buf = this.buffers.get(name);
    if (!buf) return false;

    this.lastPlayed.set(name, now);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain);
    gain.connect(ctx.destination);
    this.track(src);
    src.start(0);
    return true;
  }

  tone(freq, dur = 0.06, type = 'square', vol = 0.08, slideTo = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    this.track(osc);
    osc.start(now);
    osc.stop(now + dur);
  }

  // === 语义化游戏事件映射 ===
  click() {
    if (!this.play('en', { vol: 0.45, rate: 0.95 + Math.random() * 0.2, gap: 0.18 })) {
      this.tone(660, 0.04, 'square', 0.07, 880);
    }
  }
  customerService() {
    this.play('en', { vol: 0.85, rate: 1.0, gap: 0.15 });
  }
  hit() {
    const r = Math.random();
    if (r < 0.35) this.play('scream2', { vol: 0.5, rate: 0.85 + Math.random() * 0.5, gap: 0.35 });
    else if (r < 0.65) this.play('aiyo', { vol: 0.52, rate: 0.9 + Math.random() * 0.25, gap: 0.55 });
    else this.tone(180, 0.07, 'sawtooth', 0.1, 60);
  }
  heavy() {
    if (!this.play('diulei', { vol: 0.72, gap: 0.6 })) {
      this.play('scream1', { vol: 0.65, gap: 0.4 });
    }
  }
  jsonDrop() {
    this.tone(420, 0.06, 'triangle', 0.09, 170);
  }
  collect() {
    if (!this.play('wow', { vol: 0.72, gap: 0.3 })) {
      this.play('yohoho', { vol: 0.7, gap: 0.5 });
    }
  }
  ok() {
    this.play('bahaha', { vol: 0.68, gap: 0.8 });
  }
  err() {
    if (!this.play('hungry', { vol: 0.72, gap: 0.8 })) {
      this.play('angry', { vol: 0.65, gap: 0.7 });
    }
  }
  popup() {
    if (!this.play('angry', { vol: 0.65, gap: 0.6 })) {
      this.play('diulei', { vol: 0.65, gap: 0.6 });
    }
  }
  bossSpawn(side) {
    this.play(side === 'trash' ? 'godzilla' : 'nailong', { vol: 0.85, gap: 0.6 });
  }
  superMove() {
    this.play('thunder', { vol: 0.85, gap: 0.5 });
    this.later(() => this.play('yohoho', { vol: 0.75, gap: 0.5 }), 180);
  }
  sixDegrees() {
    this.play('bahaha', { vol: 0.85, gap: 0.3 });
    this.later(() => this.play('thunder', { vol: 0.7, gap: 0.3 }), 120);
  }
  sodiumCrash() {
    this.play('thunder', { vol: 0.9, gap: 0.2 });
    this.later(() => this.play('diulei', { vol: 0.85, gap: 0.2 }), 220);
    this.later(() => this.play('scream1', { vol: 0.8, gap: 0.2 }), 520);
  }
}

export const sfx = new LaomushiAudio();
