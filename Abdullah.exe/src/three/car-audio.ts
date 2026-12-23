import { makeGearbox, stepGearbox, type EngineState } from '../lib/gearbox';
import { mixer } from '../ui/sound';

/** How loud each part gets at most. The engine stays low on purpose, so it never gets tiring. */
const LOUD = {
  idle: 0.12,
  pull: 0.22,
  turbo: 0.012,
  tyres: 0.1,
  wind: 0.1,
  boost: 0.16,
  gravel: 0.18,
  rain: 0.035,
};

/** Firing pulses of a five cylinder engine, written into a loop. No two pulses are the same. */
function engineLoop(audio: AudioContext, bite: number) {
  const CYCLES = 24;
  const cycle = Math.round(audio.sampleRate / 20);
  const buffer = audio.createBuffer(1, cycle * CYCLES, audio.sampleRate);
  const data = buffer.getChannelData(0);
  const strength = [1, 0.72, 0.94, 0.62, 0.86];
  for (let i = 0; i < CYCLES * 5; i++) {
    const start = Math.round((i + (Math.random() - 0.5) * 0.05) * (cycle / 5));
    const power = strength[i % 5]! * (0.9 + Math.random() * 0.2);
    let rough = 0;
    for (let n = 0; n < cycle * 0.6; n++) {
      const t = n / audio.sampleRate;
      rough += (Math.random() * 2 - 1 - rough) * 0.25;
      const thump = Math.sin(2 * Math.PI * 105 * t) * Math.exp(-t * 95);
      const bark = Math.sin(2 * Math.PI * 265 * t) * Math.exp(-t * 150) * bite;
      const at = (start + n + data.length) % data.length;
      data[at] = data[at]! + power * (thump + bark + rough * Math.exp(-t * 170) * bite * 0.7);
    }
  }
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < data.length; i++) data[i]! /= peak;
  return buffer;
}

function noiseLoop(audio: AudioContext) {
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export interface CarNoise extends EngineState {
  slide: number;
  boosting: boolean;
  grounded: boolean;
  gravel: boolean;
  rain: boolean;
}

export function makeCarAudio() {
  const box = makeGearbox();
  let parts: ReturnType<typeof wire> | undefined;
  let steady = 0;
  let quiet = true;

  function wire(audio: AudioContext, output: AudioNode) {
    const noise = noiseLoop(audio);
    const loop = (buffer: AudioBuffer, ...chain: AudioNode[]) => {
      const source = new AudioBufferSourceNode(audio, { buffer, loop: true });
      const volume = new GainNode(audio, { gain: 0 });
      [...chain, volume, output].reduce<AudioNode>((from, to) => from.connect(to), source);
      source.start(0, Math.random());
      return { source, volume };
    };
    const filter = (type: BiquadFilterType, frequency: number, Q = 0.8) =>
      new BiquadFilterNode(audio, { type, frequency, Q });
    const muffler = filter('lowpass', 500);
    const squeal = filter('bandpass', 920, 14);
    return {
      audio,
      output,
      noise,
      muffler,
      squeal,
      idle: loop(engineLoop(audio, 0.15), filter('lowpass', 420)),
      pull: loop(engineLoop(audio, 0.8), muffler),
      turbo: loop(noise, filter('bandpass', 3400, 24)),
      tyres: loop(noise, squeal),
      wind: loop(noise, filter('lowpass', 420)),
      boost: loop(noise, filter('bandpass', 700, 0.7)),
      rain: loop(noise, filter('lowpass', 1100, 0.3)),
      gravel: loop(noise, filter('bandpass', 1500, 0.5)),
    };
  }

  /** A short burst of noise, for the turbo, pops and dust. */
  function hiss(
    from: number,
    to: number,
    length: number,
    gain: number,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
  ) {
    if (!parts) return;
    const { audio, output, noise } = parts;
    const at = audio.currentTime + delay;
    const source = new AudioBufferSourceNode(audio, { buffer: noise });
    const filter = new BiquadFilterNode(audio, { type, frequency: from, Q: 1.2 });
    const volume = new GainNode(audio, { gain: 0 });
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    volume.gain.setValueAtTime(gain, at);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(volume).connect(output);
    source.start(at, Math.random(), length + 0.05);
  }

  return {
    box,
    /** Stops every loop, for menus and hidden tabs. */
    silence() {
      if (!parts || quiet) return;
      quiet = true;
      for (const name of Object.keys(LOUD) as (keyof typeof LOUD)[]) {
        parts[name].volume.gain.setTargetAtTime(0, parts.audio.currentTime, 0.06);
      }
    },
    update(car: CarNoise, dt: number) {
      const released = stepGearbox(box, car, dt);
      const mix = mixer();
      if (!mix) {
        this.silence();
        return;
      }
      parts ??= wire(mix.context, mix.output);
      quiet = false;
      const { audio } = parts;
      const now = audio.currentTime;
      const level = (name: keyof typeof LOUD, amount: number, speed = 0.06) =>
        parts![name].volume.gain.setTargetAtTime(LOUD[name] * Math.min(1, amount), now, speed);

      const push = car.throttle > 0 || car.boosting ? 1 : 0;
      // Cruising in a straight line lets the engine fade into the background.
      steady =
        push && !car.boosting && car.slide < 3 ? Math.min(1, steady + dt / 5) : Math.max(0, steady - dt * 2);
      const calm = 1 - steady * 0.5;
      const cut = box.shifting ? 0.25 : 1;
      const rate = 0.5 + box.revs * 1.9 + Math.sin(now * 31) * 0.012;
      parts.idle.source.playbackRate.setTargetAtTime(rate, now, 0.03);
      parts.pull.source.playbackRate.setTargetAtTime(rate, now, 0.03);
      level('idle', (1 - box.revs * 0.6) * (push ? 0.7 : 1) * calm);
      level('pull', (push ? 0.45 + box.revs * 0.55 : 0.12) * calm * cut, 0.035);
      parts.muffler.frequency.setTargetAtTime(push ? 480 + box.revs * 900 : 380, now, 0.08);
      level('turbo', box.turbo ** 2);

      const slide = car.grounded && !car.gravel ? Math.max(0, car.slide - 5) / 14 : 0;
      level('tyres', slide, 0.05);
      parts.squeal.frequency.setTargetAtTime(820 + slide * 260 + Math.sin(now * 23) * 40, now, 0.03);
      level('gravel', car.grounded && car.gravel ? car.speed / 30 + car.slide / 20 : 0);
      level('rain', car.rain ? 1 : 0, 0.6);
      level('wind', (car.speed / 58) ** 2, 0.15);
      level('boost', car.boosting ? 1 : 0, 0.09);

      if (released) {
        // The "stu-tu-tu" of an old turbo when the driver lifts.
        for (let i = 0; i < 6; i++)
          hiss(2600 - i * 180, 1300, 0.045, 0.08 * (1 - i / 7), i * 0.052 + i * i * 0.003);
        const pops = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < pops; i++)
          hiss(900, 120, 0.07, 0.2, 0.12 + i * 0.11 + Math.random() * 0.06, 'lowpass');
      }
    },
  };
}
