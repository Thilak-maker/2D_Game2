window.Abyssal = window.Abyssal || {};

window.Abyssal.Audio = class Audio {
  constructor() {
    this.context = null;
    this.enabled = localStorage.getItem("abyssal-sound") !== "false";
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    localStorage.setItem("abyssal-sound", String(enabled));
  }

  play(kind = "tap") {
    if (!this.enabled) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = this.context || new AudioContext();
    if (this.context.state === "suspended") this.context.resume();
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const frequencies = { tap: 330, move: 440, invalid: 145, win: 660, select: 520 };
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequencies[kind] || frequencies.tap, now);
    if (kind === "win") oscillator.frequency.exponentialRampToValueAtTime(990, now + .23);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(kind === "invalid" ? .045 : .035, now + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, now + (kind === "win" ? .38 : .14));
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + (kind === "win" ? .4 : .16));
  }
};
