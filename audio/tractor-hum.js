// Tractor beam hum (#144): two soft sines with a slow vibrato through a low-pass; louder and
// higher with strain. createTractorHum takes the AudioContext so an OfflineAudioContext can render it.
export const HUM = { baseGain: 0.08, extraGain: 0.1, maxDetune: 300, attackTau: 0.1, releaseTau: 0.06, vibratoHz: 3 };

export function humStrain(strain) {
  const f = Math.min(Math.max(strain, 0), 1);
  return { gain: HUM.baseGain + HUM.extraGain * f, detune: HUM.maxDetune * f };
}

export function createTractorHum(ac, destination) {
  const master = ac.createGain(); master.gain.value = 0;
  const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 900;
  low.connect(master).connect(destination);
  const tones = [160, 240].map((freq, i) => {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = i ? 0.4 : 0.6;
    o.connect(g).connect(low);
    return o;
  });
  const lfo = ac.createOscillator(); lfo.frequency.value = HUM.vibratoHz;
  const depth = ac.createGain(); depth.gain.value = 6;
  lfo.connect(depth);
  for (const o of tones) depth.connect(o.detune);
  const t0 = ac.currentTime;
  for (const s of [...tones, lfo]) s.start(t0);
  master.gain.setTargetAtTime(humStrain(0).gain, t0, HUM.attackTau);
  let stopped = false;
  return {
    setStrain(s) {
      if (stopped) return;
      const t = ac.currentTime, l = humStrain(s);
      master.gain.setTargetAtTime(l.gain, t, HUM.attackTau);
      for (const o of tones) o.detune.setTargetAtTime(l.detune, t, HUM.attackTau);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const t = ac.currentTime;
      master.gain.setTargetAtTime(0, t, HUM.releaseTau);
      for (const s of [...tones, lfo]) s.stop(t + HUM.releaseTau * 6);
    },
  };
}
