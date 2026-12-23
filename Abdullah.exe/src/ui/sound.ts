import { noteFrequency } from '../lib/notes';

type Sound = 'press' | 'smash' | 'wipe' | 'note';

let context: AudioContext | undefined;
let output: GainNode;
let on = false;

function start() {
  context ??= new AudioContext();
  output ??= new GainNode(context, { gain: 0.22 });
  output.connect(context.destination);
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
) {
  const now = audio.currentTime;
  const voice = new OscillatorNode(audio, { type, frequency: from });
  const volume = new GainNode(audio, { gain });
  voice.frequency.exponentialRampToValueAtTime(to, now + length);
  volume.gain.exponentialRampToValueAtTime(0.001, now + length);
  voice.connect(volume).connect(output);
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
  source.connect(filter).connect(volume).connect(output);
  source.start(now);
}

export function play(sound: Sound, step = 0) {
  if (!on) return;
  const audio = start();
  if (audio.state !== 'running') {
    // Browsers keep sound blocked until the first click. Queued sounds would all go off at once.
    void audio.resume();
    return;
  }
  if (sound === 'press') tone(audio, 'square', 190, 60, 0.09, 0.5);
  if (sound === 'note') tone(audio, 'triangle', noteFrequency(step), noteFrequency(step), 0.35, 0.7);
  if (sound === 'wipe') noise(audio, 'bandpass', 300, 3500, 0.5, 0.8);
  if (sound === 'smash') {
    noise(audio, 'lowpass', 4000, 150, 0.7, 1);
    tone(audio, 'square', 120, 30, 0.35, 0.8);
  }
}

/** The sound switch. Off until the visitor turns it on, then remembered. */
export function initSound() {
  const button = document.querySelector<HTMLElement>('[data-sound-toggle]');
  if (!button) return;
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
  // Skill keys and title letters are a small piano: each one has its own note.
  document.addEventListener('pointerover', (event) => {
    const key = (event.target as Element).closest('.key, .hop');
    if (!key || key.contains(event.relatedTarget as Node | null)) return;
    play('note', [...document.querySelectorAll(key.matches('.key') ? '.key' : '.hop')].indexOf(key));
  });
}
