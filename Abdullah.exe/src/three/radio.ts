import { STATIONS, notesAt, stepTime, type Note } from '../lib/stations';
import { mixer } from '../ui/sound';

/** Very faint: it should feel like it comes from the car, not from the page. */
const VOLUME = 0.14;
const AHEAD = 0.35; // Seconds of music that are planned in advance.
const OFF = STATIONS.length;

/** The car radio. Every song is played live from its notes. */
export function makeRadio() {
  let tuned = 0;
  try {
    const saved = Number(localStorage.getItem('radio') ?? 0);
    if (Number.isInteger(saved) && saved >= 0 && saved <= OFF) tuned = saved;
  } catch {
    // Storage is blocked, so the first station plays.
  }
  let bus: GainNode | undefined;
  let hush: AudioBuffer | undefined;
  let songStart = 0;
  let step = 0;
  let playing = false;

  function voice(audio: AudioContext, note: Note, at: number) {
    const station = STATIONS[tuned]!;
    const volume = new GainNode(audio, { gain: 0 });
    volume.connect(bus!);
    const fade = (gain: number, attack: number, length: number) => {
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(gain, at + attack);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + attack + length);
    };
    if (note.pitch === undefined) {
      if (note.part === 'kick') {
        const drum = new OscillatorNode(audio, { frequency: 120 });
        drum.frequency.setValueAtTime(120, at);
        drum.frequency.exponentialRampToValueAtTime(42, at + 0.12);
        fade(0.7, 0.004, 0.18);
        drum.connect(volume);
        drum.start(at);
        drum.stop(at + 0.25);
        return;
      }
      const hat = note.part === 'hat';
      const source = new AudioBufferSourceNode(audio, { buffer: hush! });
      const filter = new BiquadFilterNode(audio, {
        type: hat ? 'highpass' : 'bandpass',
        frequency: hat ? 7000 : 1700,
      });
      fade(hat ? 0.09 : 0.35, 0.002, hat ? 0.04 : 0.14);
      source.connect(filter).connect(volume);
      source.start(at, Math.random() * 0.5, 0.25);
      return;
    }
    const part = note.part as 'bass' | 'pad' | 'lead';
    const { wave, length } = station[part];
    const frequency = 440 * 2 ** ((note.pitch - 69) / 12);
    const filter = new BiquadFilterNode(audio, {
      type: 'lowpass',
      frequency: { bass: 420, pad: 900, lead: 1900 }[part],
    });
    fade({ bass: 0.4, pad: 0.07, lead: 0.13 }[part], part === 'pad' ? 0.25 : 0.008, length);
    filter.connect(volume);
    // Two slightly different copies sound wider than one.
    for (const detune of part === 'lead' ? [0] : [-6, 6]) {
      const tone = new OscillatorNode(audio, { type: wave, frequency, detune });
      tone.connect(filter);
      tone.start(at);
      tone.stop(at + length + 0.6);
    }
  }

  return {
    get name() {
      return tuned === OFF ? 'RADIO OFF' : STATIONS[tuned]!.name;
    },
    next() {
      tuned = (tuned + 1) % (OFF + 1);
      playing = false;
      try {
        localStorage.setItem('radio', String(tuned));
      } catch (error) {
        console.warn('The radio station could not be saved:', error);
      }
    },
    /** Plans the next few notes. Called on every frame. */
    update(wanted: boolean) {
      const mix = mixer();
      const on = Boolean(mix) && wanted && tuned !== OFF;
      if (!mix || !on) {
        if (playing && bus) bus.gain.setTargetAtTime(0, bus.context.currentTime, 0.05);
        playing = false;
        return;
      }
      const audio = mix.context;
      if (!bus) {
        bus = new GainNode(audio, { gain: 0 });
        bus.connect(new BiquadFilterNode(audio, { type: 'highpass', frequency: 90 })).connect(mix.output);
        hush = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
        const data = hush.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const station = STATIONS[tuned]!;
      if (!playing) {
        playing = true;
        step = 0;
        songStart = audio.currentTime + 0.3;
        bus.gain.setTargetAtTime(VOLUME, audio.currentTime + 0.2, 0.3);
      }
      // After a pause, carry on from now instead of playing everything that was missed.
      if (songStart + stepTime(station, step) < audio.currentTime - 0.2) {
        songStart = audio.currentTime + 0.1 - stepTime(station, step);
      }
      while (songStart + stepTime(station, step) < audio.currentTime + AHEAD) {
        const at = Math.max(audio.currentTime, songStart + stepTime(station, step));
        for (const note of notesAt(station, step)) voice(audio, note, at);
        step++;
      }
    },
  };
}
