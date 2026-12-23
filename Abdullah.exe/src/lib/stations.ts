/** The songs of the car radio, written as notes. One step is a sixteenth, so a bar has 16 steps. */

export interface Station {
  name: string;
  /** Beats per minute. */
  tempo: number;
  /** Off-beat steps come this much later, as a share of a step. */
  swing: number;
  /** One chord per bar, as MIDI notes. The first one is the bass. */
  chords: number[][];
  bass: { wave: OscillatorType; steps: number[]; length: number };
  /** Steps the chord starts on. */
  pad: { wave: OscillatorType; steps: number[]; length: number };
  /** Which chord note to pluck on each step. -1 is silence. */
  lead: { wave: OscillatorType; notes: number[]; octave: number; length: number };
  drums: { kick: number[]; snare: number[]; hat: number[] };
}

const _ = -1;
export const STATIONS: Station[] = [
  {
    name: 'NEON 86 FM',
    tempo: 104,
    swing: 0,
    chords: [
      [33, 57, 60, 64, 67],
      [29, 53, 57, 60, 64],
      [36, 55, 60, 64, 71],
      [31, 55, 59, 62, 69],
    ],
    bass: { wave: 'sawtooth', steps: [0, 2, 4, 6, 8, 10, 12, 14], length: 0.13 },
    pad: { wave: 'sawtooth', steps: [0], length: 2.1 },
    lead: {
      wave: 'square',
      notes: [1, _, 2, 3, _, 4, _, 3, 2, _, 3, _, 4, _, 2, _],
      octave: 12,
      length: 0.16,
    },
    drums: { kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14] },
  },
  {
    name: 'DUNE RADIO',
    tempo: 84,
    swing: 0.12,
    // The raised third over a flat second gives the desert colour.
    chords: [
      [38, 62, 66, 69, 74],
      [38, 63, 67, 70, 75],
      [36, 60, 63, 67, 72],
      [38, 62, 66, 69, 74],
    ],
    bass: { wave: 'triangle', steps: [0, 6, 10], length: 0.4 },
    pad: { wave: 'triangle', steps: [0], length: 2.6 },
    lead: {
      wave: 'triangle',
      notes: [1, _, _, 2, _, 3, 4, _, 3, _, 2, _, 1, 2, _, _],
      octave: 0,
      length: 0.28,
    },
    drums: { kick: [0, 6, 8], snare: [4, 12, 15], hat: [2, 3, 7, 10, 14] },
  },
  {
    name: 'LATE TAPE',
    tempo: 74,
    swing: 0.3,
    chords: [
      [38, 60, 65, 69, 72],
      [31, 59, 65, 69, 74],
      [36, 59, 64, 67, 71],
      [33, 61, 64, 67, 70],
    ],
    bass: { wave: 'sine', steps: [0, 7, 10], length: 0.5 },
    pad: { wave: 'sine', steps: [0, 7], length: 1.3 },
    lead: { wave: 'sine', notes: [_, _, 4, _, _, _, 3, _, _, 2, _, _, _, _, 3, _], octave: 12, length: 0.45 },
    drums: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  },
];

export interface Note {
  part: 'bass' | 'pad' | 'lead' | 'kick' | 'snare' | 'hat';
  /** MIDI number. Drums have none. */
  pitch?: number;
}

/** Everything that starts on one step of a song. The songs loop forever. */
export function notesAt(station: Station, step: number): Note[] {
  const place = step % 16;
  const bar = Math.floor(step / 16);
  const chord = station.chords[bar % station.chords.length]!;
  const notes: Note[] = [];
  if (station.bass.steps.includes(place)) notes.push({ part: 'bass', pitch: chord[0]! });
  if (station.pad.steps.includes(place)) {
    for (const pitch of chord.slice(1)) notes.push({ part: 'pad', pitch });
  }
  const pick = station.lead.notes[place]!;
  // The tune rests for two bars out of every eight, so it does not get old.
  if (pick >= 0 && bar % 8 < 6) notes.push({ part: 'lead', pitch: chord[pick]! + station.lead.octave });
  for (const drum of ['kick', 'snare', 'hat'] as const) {
    if (station.drums[drum].includes(place)) notes.push({ part: drum });
  }
  return notes;
}

/** When a step starts, in seconds from the start of the song. */
export const stepTime = (station: Station, step: number) =>
  (step + (step % 2 ? station.swing : 0)) * (60 / station.tempo / 4);
