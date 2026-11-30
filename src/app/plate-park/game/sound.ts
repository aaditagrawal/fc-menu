const note = (m: number) => 440 * 2 ** ((m - 69) / 12);

// The transport schedules against audio time so the swing survives uneven render frames.
export function soundtrack() {
  let ac: AudioContext | undefined,
    master: GainNode | undefined,
    filter: BiquadFilterNode | undefined,
    tread: BiquadFilterNode | undefined,
    wheels: GainNode | undefined,
    vinyl: AudioBuffer | undefined,
    loop: AudioBufferSourceNode | undefined;
  let nextMix = 0,
    next = 0,
    beat = 0,
    muted = false,
    active = false;
  function noise() {
    if (!ac || !vinyl) return;
    const src = ac.createBufferSource();
    src.buffer = vinyl;
    return src;
  }
  function voice(
    hz: number,
    t: number,
    length: number,
    volume: number,
    type: OscillatorType,
    end = hz,
  ) {
    if (!ac || !filter) return;
    const osc = ac.createOscillator(),
      gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain);
    gain.connect(filter);
    osc.start(t);
    osc.stop(t + length + 0.02);
    osc.addEventListener(
      "ended",
      () => {
        osc.disconnect();
        gain.disconnect();
      },
      { once: true },
    );
  }
  function hiss(t: number, length: number, vol: number, cut: number) {
    const src = noise();
    if (!src || !ac || !filter) return;
    const hp = ac.createBiquadFilter(),
      g = ac.createGain();
    hp.type = "highpass";
    hp.frequency.value = cut;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(hp);
    hp.connect(g);
    g.connect(filter);
    src.start(t, Math.random() * 0.4);
    src.stop(t + length);
    src.addEventListener(
      "ended",
      () => {
        src.disconnect();
        hp.disconnect();
        g.disconnect();
      },
      { once: true },
    );
  }
  function unlock() {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.63;
      master.connect(ac.destination);
      filter = ac.createBiquadFilter();
      filter.frequency.value = 2400;
      filter.connect(master);
      vinyl = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const data = vinyl.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      loop = noise();
      wheels = ac.createGain();
      wheels.gain.value = 0.001;
      tread = ac.createBiquadFilter();
      tread.type = "bandpass";
      tread.frequency.value = 480;
      if (loop) {
        loop.loop = true;
        loop.connect(tread);
        tread.connect(wheels);
        wheels.connect(master);
        loop.start();
      }
    }
    void ac.resume().catch(() => {});
  }
  const chords = [
    [60, 63, 67, 70],
    [56, 60, 63, 67],
    [58, 62, 65, 69],
    [55, 59, 62, 65],
  ];
  function update(
    speed: number,
    combo: number,
    rolling: boolean,
    rail: boolean,
    table: boolean,
    playing: boolean,
  ) {
    if (!ac || !filter || !tread || !wheels || !master) return;
    const now = ac.currentTime;
    // AudioParam automation is already smoothed by the audio thread. Schedule
    // at mixer cadence, and react immediately to a pause or resume.
    if (playing === active && now < nextMix) return;
    nextMix = now + 1 / 24;
    active = playing;
    tread.frequency.setTargetAtTime(
      rail ? 1430 : table ? 590 + speed * 19 : 210 + speed * 8,
      now,
      0.09,
    );
    tread.Q.setTargetAtTime(rail ? 2.1 : table ? 0.65 : 1.35, now, 0.1);
    master.gain.setTargetAtTime(playing && !muted ? 0.63 : 0, now, 0.06);
    wheels.gain.setTargetAtTime(
      rail ? 0.18 : rolling ? speed * (table ? 0.0017 : 0.0027) + 0.002 : 0.002,
      now,
      0.06,
    );
    if (!playing || muted) return;
    filter.frequency.setTargetAtTime(1600 + speed * 95 + Math.min(3500, combo * 2), now, 0.18);
    if (next < now) next = now + 0.025;
    while (next < now + 0.15) {
      const step = beat % 8,
        chord = chords[Math.floor(beat / 8) % 4],
        t = next + (step % 2 ? 0.038 : 0);
      if (step === 0 || step === 5) {
        for (const [i, m] of chord.entries())
          voice(note(m), t + i * 0.018, step === 0 ? 1.35 : 0.69, 0.052, "triangle");
        voice(note(chord[0] - 24), t, 0.54, 0.17, "sine");
      }
      if (step === 0 || step === 4 || step === 7) voice(105, t, 0.16, 0.23, "sine", 42);
      if (step === 2 || step === 6) hiss(t, 0.13, 0.105, 850);
      hiss(t, 0.045, 0.034, 6200);
      if (Math.random() < 0.33) hiss(t + 0.13, 0.018, 0.014, 2600);
      beat++;
      next += 60 / 82 / 2;
    }
  }
  return {
    unlock,
    update,
    mute(value: boolean) {
      muted = value;
      if (ac && master)
        master.gain.setTargetAtTime(!muted && active ? 0.63 : 0, ac.currentTime, 0.04);
    },
    hit(event: string, value = 0, sand = false) {
      if (!ac || muted) return;
      const t = ac.currentTime;
      if (event === "gate" || event === "lap") {
        const bell = note([72, 75, 77, 79, 82, 84][value]);
        voice(bell, t, 0.61, 0.19, "sine");
        voice(bell * 2.72, t, 0.18, 0.075, "sine");
        voice(bell * 1.5, t + 0.085, 0.42, 0.1, "triangle");
        if (event === "lap") voice(bell * 2, t + 0.24, 0.86, 0.12, "sine");
      } else if (event === "cog") {
        voice(1046, t, 0.12, 0.12, "triangle");
        voice(1568, t + 0.068, 0.3, 0.13, "sine");
      } else if (event === "land") {
        voice(sand ? 80 : 129, t, 0.1 + value * 0.08, 0.08 + value * 0.2, "sine", 46);
        if (sand) hiss(t, 0.13, 0.08 + value * 0.07, 820);
        else voice(535, t + 0.018, 0.14, value * 0.1, "triangle", 501);
      } else if (event === "pump") {
        voice(126, t, 0.26, 0.16, "sine", 233);
      } else if (event === "trick") {
        hiss(t, 0.13, 0.13, 2000);
      } else if (event === "rail") {
        voice(780, t, 0.18, 0.1, "triangle", 550);
      } else if (event === "pop") {
        hiss(t, 0.065, 0.15, 1800);
      }
    },
    dispose() {
      loop?.stop();
      if (ac) void ac.close().catch(() => {});
    },
  };
}
