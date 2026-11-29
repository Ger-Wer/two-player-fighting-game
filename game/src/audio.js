// Ember Clash — every sound is synthesised with WebAudio, no audio files.
// The context starts on the first key or click (browsers demand a gesture),
// so nothing here plays before the player touches the game.

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  // A short, punchy bass line that loops under the fight: A minor, driving.
  const BASS_LINE = [55, 0, 55, 65.41, 55, 0, 49, 55, 55, 0, 55, 65.41, 82.41, 73.42, 65.41, 49];
  const STEP_SECONDS = 0.21;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  // Some headless browsers implement only part of WebAudio (the
  // screenshot browser used here has no exponentialRampToValueAtTime).
  // A sound that cannot be scheduled must be a silent no-op, never an
  // exception: a throw here used to kill the frame that starts the game.
  function ramp(param, value, when) {
    try {
      if (typeof param.exponentialRampToValueAtTime === 'function') {
        param.exponentialRampToValueAtTime(Math.max(0.001, value), when);
      } else if (typeof param.linearRampToValueAtTime === 'function') {
        param.linearRampToValueAtTime(Math.max(0.001, value), when);
      } else {
        param.setValueAtTime(value, when);
      }
    } catch {
      // A partial AudioParam: leave the value where setValueAtTime put it.
    }
  }

  function tone(freq, dur, type, vol, slideTo, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) ramp(osc.frequency, slideTo, t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      ramp(gain.gain, 0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // No sound on this browser; the game goes on without it.
    }
  }

  function noise(dur, vol, lowpass, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      ramp(gain.gain, 0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // No sound on this browser; the game goes on without it.
    }
  }

  function playMusicStep() {
    if (!ctx || muted) return;
    try {
      const freq = BASS_LINE[musicStep % BASS_LINE.length];
      musicStep += 1;
      if (freq > 0) {
        const t0 = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.9, t0);
        ramp(gain.gain, 0.001, t0 + STEP_SECONDS * 0.95);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(t0);
        osc.stop(t0 + STEP_SECONDS);
        // A soft fifth above, every fourth step, for movement.
        if (musicStep % 4 === 0) tone(freq * 1.5, 0.18, 'sine', 0.12);
      }
    } catch {
      // No sound on this browser; the game goes on without it.
    }
  }

  return {
    unlock,
    get muted() { return muted; },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (muted) this.stopMusic();
      else this.startMusic();
    },
    startMusic() {
      if (!ensure() || musicTimer !== null || muted) return;
      musicTimer = window.setInterval(playMusicStep, STEP_SECONDS * 1000);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    swing() { noise(0.08, 0.25, 2400); },
    hitLight() { tone(180, 0.09, 'square', 0.5, 70); noise(0.07, 0.4, 1800); },
    hitHeavy() { tone(120, 0.16, 'square', 0.65, 45); noise(0.14, 0.55, 1200); },
    hitUpper() { tone(140, 0.2, 'sawtooth', 0.55, 320); noise(0.12, 0.4, 2000); },
    block() { tone(620, 0.06, 'square', 0.3, 480); tone(930, 0.05, 'square', 0.18, 700); },
    jump() { noise(0.12, 0.18, 900); tone(300, 0.12, 'sine', 0.15, 520); },
    land() { noise(0.06, 0.25, 700); },
    dash() { noise(0.1, 0.2, 1600); },
    special() { tone(90, 0.4, 'sawtooth', 0.5, 720); noise(0.3, 0.35, 3000); },
    fireball() { tone(520, 0.25, 'sawtooth', 0.35, 140); noise(0.2, 0.3, 2400); },
    slam() { tone(70, 0.35, 'sine', 0.8, 30); noise(0.25, 0.6, 500); },
    ko() {
      tone(60, 0.7, 'sine', 0.9, 28);
      noise(0.5, 0.7, 600);
      tone(880, 0.12, 'square', 0.2, 880, 0.05);
      tone(880, 0.12, 'square', 0.2, 880, 0.2);
    },
    bell() { tone(1046, 0.5, 'sine', 0.4); tone(1568, 0.4, 'sine', 0.2, 1568, 0.02); },
    round() { tone(784, 0.18, 'square', 0.35); tone(1046, 0.25, 'square', 0.35, 1046, 0.18); },
    select() { tone(660, 0.08, 'square', 0.3); tone(990, 0.1, 'square', 0.3, 990, 0.08); },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'square', 0.3, f, i * 0.14));
    },
  };
}
