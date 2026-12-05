/*
 * Somnia audio engine
 * Supports a single continuous score OR multiple scene-based tracks,
 * plus optional environmental layers. No audio is bundled or selected.
 */
const AUDIO_PLAN = {
  mode: "continuous", // "continuous" or "scene"
  masterVolume: 0.72,
  fadeSeconds: 2.4,
  continuous: null,   // { src: "./assets/score.mp3", loop: true }
  scenes: [
    null, // prologue
    null, // Origin
    null, // First Break
    null, // Drift
    null, // Return
    null, // True Self
    null  // Closing
  ],
  ambience: []        // [{ src, volume, loop, fromScene, toScene }]
};

export class SomniaAudio {
  constructor(plan = AUDIO_PLAN) {
    this.plan = plan;
    this.enabled = false;
    this.master = null;
    this.context = null;
    this.current = null;
    this.ambience = [];
    this.scene = 0;
  }
  async enable() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.context) {
      this.context = new AC();
      this.master = this.context.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.context.destination);
    }
    await this.context.resume();
    this.enabled = true;
    this.fadeMaster(this.plan.masterVolume);
    await this.setScene(this.scene);
    return true;
  }
  disable() {
    this.enabled = false;
    this.fadeMaster(0);
  }
  fadeMaster(value) {
    if (!this.master || !this.context) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(value, now, Math.max(.08, this.plan.fadeSeconds / 3));
  }
  async setScene(index) {
    this.scene = index;
    if (!this.enabled || !this.context) return;
    const item = this.plan.mode === "continuous"
      ? this.plan.continuous
      : (this.plan.scenes[index] || null);
    await this.crossfade(item);
    await this.syncAmbience(index);
  }
  async crossfade(item) {
    if (!item?.src) {
      if (this.current) this.current.pause();
      this.current = null;
      return;
    }
    if (this.current?.dataset?.source === item.src) return;
    const next = new Audio(item.src);
    next.loop = item.loop !== false;
    next.preload = "auto";
    next.dataset.source = item.src;
    next.crossOrigin = "anonymous";
    const source = this.context.createMediaElementSource(next);
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(this.master);
    next._somniaGain = gain;
    next._somniaSource = source;
    try { await next.play(); } catch { return; }
    const now = this.context.currentTime;
    gain.gain.setTargetAtTime(item.volume ?? 1, now, this.plan.fadeSeconds / 3);
    if (this.current) {
      const old = this.current, oldGain = old._somniaGain;
      oldGain.gain.setTargetAtTime(0, now, this.plan.fadeSeconds / 3);
      window.setTimeout(() => old.pause(), this.plan.fadeSeconds * 1000 + 200);
    }
    this.current = next;
  }
  async syncAmbience(index) {
    for (const layer of this.ambience) {
      const active = index >= (layer.config.fromScene ?? 0) && index <= (layer.config.toScene ?? 6);
      layer.gain.gain.setTargetAtTime(active ? (layer.config.volume ?? .2) : 0, this.context.currentTime, .7);
      if (active && layer.audio.paused) layer.audio.play().catch(()=>{});
      if (!active && !layer.audio.paused) layer.audio.pause();
    }
    if (this.ambience.length || !this.plan.ambience.length) return;
    for (const config of this.plan.ambience) {
      if (!config?.src) continue;
      const audio = new Audio(config.src); audio.loop = config.loop !== false; audio.preload = "auto";
      const src = this.context.createMediaElementSource(audio), gain = this.context.createGain();
      gain.gain.value = 0; src.connect(gain).connect(this.master);
      this.ambience.push({audio,gain,config});
    }
    await this.syncAmbience(index);
  }
  setVolume(value) {
    this.plan.masterVolume = Math.max(0, Math.min(1, value));
    if (this.enabled) this.fadeMaster(this.plan.masterVolume);
  }
}
export const audioPlan = AUDIO_PLAN;
