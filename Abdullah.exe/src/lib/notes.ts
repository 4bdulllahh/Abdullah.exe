const PENTATONIC = [0, 2, 4, 7, 9]; // Any two of these sound good together.

/** The pitch of the nth note, climbing a two octave scale and starting again. */
export function noteFrequency(step: number) {
  const place = step % (PENTATONIC.length * 2);
  const semitones = PENTATONIC[place % PENTATONIC.length]! + 12 * Math.floor(place / PENTATONIC.length);
  return 261.63 * 2 ** (semitones / 12);
}
