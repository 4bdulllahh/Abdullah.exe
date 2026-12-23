import { noteFrequency } from '../lib/notes';

type Sound =
  | 'press'
  | 'smash'
  | 'wipe'
  | 'note'
  | 'knock'
  | 'jump'
  | 'found'
  | 'crash'
  | 'land'
  | 'whoosh'
  | 'horn'
  | 'crate'
  | 'pin'
  | 'ball'
  | 'letter'
  | 'clang'
  | 'splash'
  | 'coin'
  | 'ufo'
  | 'hello'
  | 'beep'
  | 'meow'
  | 'hop'
  | 'flutter'
  | 'keydown'
  | 'keyup';

/** The volume of the whole site. The game is quieter: driving around should feel calm. */
const VOLUME = document.getElementById('city') ? 0.05 : 0.088;

let context: AudioContext | undefined;
let output: GainNode | undefined;
let on = false;

function start() {
  context ??= new AudioContext();
  if (!output) {
    output = new GainNode(context, { gain: VOLUME });
    // Keeps a pile of sounds at once from getting loud.
    output
      .connect(new DynamicsCompressorNode(context, { threshold: -20, ratio: 6 }))
      .connect(context.destination);
  }
  return context;
}

/** A tone that slides from one pitch to another while it fades. */
function tone(
  audio: AudioContext,
  type: OscillatorType,
  from: number,
  to: number,
  length: number,
  gain: number,
  delay = 0,
) {
  const now = audio.currentTime + delay;
  const voice = new OscillatorNode(audio, { type, frequency: from });
  const volume = new GainNode(audio, { gain });
  // Without a fixed start, a slide with a delay would begin too early.
  voice.frequency.setValueAtTime(from, now);
  volume.gain.setValueAtTime(gain, now);
  voice.frequency.exponentialRampToValueAtTime(to, now + length);
  volume.gain.exponentialRampToValueAtTime(0.001, now + length);
  voice.connect(volume).connect(output!);
  voice.start(now);
  voice.stop(now + length);
}

/** A burst of noise through a filter that slides, for crashes and whooshes. */
function noise(
  audio: AudioContext,
  type: BiquadFilterType,
  from: number,
  to: number,
  length: number,
  gain: number,
) {
  const now = audio.currentTime;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = new AudioBufferSourceNode(audio, { buffer });
  const filter = new BiquadFilterNode(audio, { type, frequency: from });
  const volume = new GainNode(audio, { gain });
  filter.frequency.exponentialRampToValueAtTime(to, now + length);
  volume.gain.exponentialRampToValueAtTime(0.001, now + length);
  source.connect(filter).connect(volume).connect(output!);
  source.start(now);
}

/** `step` picks the note. `force` is how hard something hit, from 0 to 1. */
export function play(sound: Sound, step = 0, force = 1) {
  if (!on) return;
  const audio = start();
  if (audio.state !== 'running') {
    // Browsers keep sound blocked until the first click. Queued sounds would all go off at once.
    void audio.resume();
    return;
  }
  if (sound === 'press') tone(audio, 'square', 190, 60, 0.09, 0.5);
  if (sound === 'note') tone(audio, 'triangle', noteFrequency(step), noteFrequency(step), 0.35, 0.32);
  if (sound === 'jump') tone(audio, 'square', 180, 520, 0.18, 0.35);
  if (sound === 'knock') {
    noise(audio, 'lowpass', 1800, 120, 0.18, 0.7);
    tone(audio, 'square', 140, 50, 0.12, 0.4);
  }
  if (sound === 'found') {
    [0, 2, 4, 7].forEach((note, i) => window.setTimeout(() => play('note', note), i * 90));
  }
  if (sound === 'keydown') {
    // A deep, creamy keyboard: a round pop, the key landing, and hardly any click. Big keys sound lower.
    const pitch = (1 + ((step * 7) % 11) / 60) * (force < 1 ? 0.78 : 1);
    tone(audio, 'sine', 330 * pitch, 165 * pitch, 0.055, 0.4);
    noise(audio, 'lowpass', 1500 * pitch, 380, 0.035, 0.35);
    noise(audio, 'bandpass', 2700 * pitch, 2000, 0.009, 0.12);
  }
  if (sound === 'keyup') {
    tone(audio, 'sine', 470, 330, 0.03, 0.12);
    noise(audio, 'lowpass', 2200, 700, 0.018, 0.12);
  }
  if (sound === 'crash') {
    noise(audio, 'lowpass', 900 + force * 1800, 90, 0.16 + force * 0.25, 0.35 + force * 0.5);
    tone(audio, 'sine', 120, 38, 0.22, 0.7 * force + 0.2);
    // Bits of trim ringing.
    for (const pitch of [610, 880, 1330]) {
      tone(
        audio,
        'triangle',
        pitch * (0.9 + Math.random() * 0.2),
        pitch * 0.8,
        0.14 + force * 0.2,
        0.07 * force,
      );
    }
  }
  if (sound === 'land') {
    tone(audio, 'sine', 100, 34, 0.18, 0.4 + force * 0.6);
    noise(audio, 'lowpass', 700, 120, 0.14, 0.25 + force * 0.35);
    tone(audio, 'triangle', 420, 640, 0.09, 0.06);
  }
  if (sound === 'whoosh') noise(audio, 'bandpass', 380, 1500, 0.42, 0.3);
  if (sound === 'horn') {
    for (const pitch of [392, 494]) tone(audio, 'square', pitch, pitch * 0.99, 0.34, 0.13);
  }
  if (sound === 'crate') {
    tone(audio, 'triangle', 240, 120, 0.09, 0.5 * force);
    noise(audio, 'bandpass', 1100, 500, 0.08, 0.45 * force);
  }
  if (sound === 'pin') {
    tone(audio, 'triangle', 900 + Math.random() * 500, 620, 0.07, 0.4 * force);
    noise(audio, 'bandpass', 2600, 1500, 0.04, 0.35 * force);
  }
  if (sound === 'beep') for (const pitch of [330, 415]) tone(audio, 'square', pitch, pitch, 0.2, 0.05);
  if (sound === 'meow') {
    tone(audio, 'sawtooth', 620, 880, 0.12, 0.07);
    tone(audio, 'triangle', 880, 480, 0.34, 0.16);
  }
  if (sound === 'hop') tone(audio, 'triangle', 420 + Math.random() * 260, 900, 0.12, 0.2);
  if (sound === 'flutter')
    for (let i = 0; i < 3; i++) noise(audio, 'bandpass', 900 + i * 300, 500, 0.12 + i * 0.07, 0.14);
  if (sound === 'hello')
    [0, 2].forEach((n, i) =>
      tone(audio, 'sine', noteFrequency(step + n), noteFrequency(step + n), 0.4, 0.16, i * 0.13),
    );
  if (sound === 'coin') {
    tone(audio, 'square', 988, 988, 0.07, 0.12);
    tone(audio, 'square', 1319, 1319, 0.28, 0.12, 0.07);
  }
  if (sound === 'ufo')
    for (let i = 0; i < 8; i++) tone(audio, 'sine', 300 + i * 90, 700 + i * 90, 0.4, 0.2, i * 0.4);
  if (sound === 'splash') {
    noise(audio, 'lowpass', 2400, 260, 0.6, 0.7);
    noise(audio, 'bandpass', 3600, 1200, 0.3, 0.25);
  }
  if (sound === 'clang') {
    for (const pitch of [420, 673, 1130]) tone(audio, 'triangle', pitch, pitch * 0.97, 0.22, 0.16 * force);
    noise(audio, 'bandpass', 1900, 900, 0.04, 0.3 * force);
  }
  if (sound === 'ball') tone(audio, 'sine', 150, 330, 0.16, 0.65 * force);
  if (sound === 'letter') tone(audio, 'square', 150, 82, 0.13, 0.32 * force);
  if (sound === 'wipe') noise(audio, 'bandpass', 300, 3500, 0.5, 0.8);
  if (sound === 'smash') {
    noise(audio, 'lowpass', 4000, 150, 0.7, 1);
    tone(audio, 'square', 120, 30, 0.35, 0.8);
  }
}

/** Where longer sounds plug in. Nothing while sound is off or the browser still blocks it. */
export function mixer() {
  if (!on || context?.state !== 'running' || !output) return;
  return { context, output };
}

/** The sound switch. Off until the visitor turns it on, then remembered. */
export function initSound() {
  const button = document.querySelector<HTMLElement>('[data-sound-toggle]');
  if (!button) return;
  if (!('AudioContext' in window)) {
    button.hidden = true;
    return;
  }
  try {
    on = localStorage.getItem('sound') === 'on';
  } catch {
    // Storage is blocked, so sound starts off.
  }

  const show = () => {
    button.setAttribute('aria-pressed', String(on));
    button
      .querySelector('i')
      ?.setAttribute('class', `${on ? 'ri-volume-up-fill' : 'ri-volume-mute-fill'} text-2xl`);
  };
  show();

  button.addEventListener('click', () => {
    on = !on;
    show();
    try {
      localStorage.setItem('sound', on ? 'on' : 'off');
    } catch (error) {
      console.warn('The sound choice could not be saved:', error);
    }
    if (on)
      void start()
        .resume()
        .then(() => play('note', 4));
  });

  document.addEventListener('pointerdown', (event) => {
    if ((event.target as Element).closest('a, button, summary')) play('press');
  });
  // Typing sounds like a mechanical keyboard, except in the game, where the keys drive the car.
  if (!document.getElementById('city')) {
    const typed = ({ key, repeat, ctrlKey, metaKey, altKey }: KeyboardEvent) =>
      !repeat && !ctrlKey && !metaKey && !altKey && (key.length === 1 || /^(Enter|Backspace)$/.test(key));
    document.addEventListener('keydown', (event) => {
      if (typed(event))
        play('keydown', event.key.charCodeAt(0), /^(Enter|Backspace| )$/.test(event.key) ? 0.5 : 1);
    });
    document.addEventListener('keyup', (event) => typed(event) && play('keyup'));
  }
  // Skill keys and title letters are a small piano: each one has its own note.
  document.addEventListener('pointerover', (event) => {
    const key = (event.target as Element).closest('.key, .hop');
    if (!key || key.contains(event.relatedTarget as Node | null)) return;
    play('note', [...document.querySelectorAll(key.matches('.key') ? '.key' : '.hop')].indexOf(key));
  });
}
