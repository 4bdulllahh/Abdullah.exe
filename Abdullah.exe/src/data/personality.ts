/** How a building says hello. */
export type Style = 'wave' | 'cheer' | 'dance' | 'point' | 'shy' | 'flex' | 'robot' | 'jump' | 'spin';

/** What every building may say from the second visit on. */
const ANYONE = ['Yo, click me!', 'Psst. Over here.', 'Knock knock.', 'Click me. I dare you.'];

const PEOPLE: Record<string, [Style, ...string[]]> = {
  jackarooarena: ['cheer', 'Your turn!', 'One more round?'],
  qrscape: ['jump', 'Scan me!', 'Look at me from above.'],
  docsanitize: ['shy', 'I saw nothing.', 'Your secret is safe.'],
  typencut: ['dance', 'Type faster!', 'Mind the keys.'],
  homingpigeon: ['wave', 'You have mail.', 'Coo. Coo.'],
  'face-tracking-laser-turret': ['robot', 'I see you.', 'Target: friendly.'],
  imbalance: ['dance', 'Left? Right? Left?'],
  ration: ['flex', 'Fewer tokens, more gains.'],
  skillbridge: ['point', 'Class starts here!'],
  paperless: ['cheer', 'No paper, no cuts!'],
  geoharvest: ['point', 'You are here.'],
  matrixii: ['robot', 'Wake up, driver.'],
  'perfect-shades': ['shy', 'Some shade?'],
  dekor: ['wave', 'Sit down. Stay.'],
  'hannah-morgan-homes': ['wave', 'Come in, shoes off.'],
  'prime-real-estate': ['flex', 'Great view up here.'],
  'stroke-prediction-model': ['wave', 'Drink some water.'],
  uniformers: ['flex', 'Dress sharp!'],
  'abdullah-exe': ['jump', 'I am this website!'],
  leadpulse: ['point', 'Is that a real email?'],
  'al-habibi-bakery': ['dance', 'Fresh bread!'],
  'supercar-app': ['jump', 'Nice car. Swap?'],
  'trivia-app': ['spin', 'Quick question!'],
  'dragons-knights': ['flex', 'Fear me! Or wave.'],
  hallways: ['shy', 'Do not open the door.'],
  bound: ['cheer', 'Pick a card!'],
  'creative-coding': ['spin', 'Wheee! Maths!'],
  'arduino-projects': ['robot', 'Beep. Blink. Beep.'],
  contact: ['point', 'Yo, click me!', 'Write to me!'],
  about: ['wave', 'Nice to meet you.'],
  skills: ['jump', 'Climb my tree!'],
  logs: ['flex', 'I grow every year.'],
  works: ['cheer', 'They are all in here!'],
  cv: ['point', 'Psst. Read me.'],
  home: ['wave', 'Leaving already?'],
};

export const styleOf = (id: string): Style => PEOPLE[id]?.[0] ?? 'wave';

/** The next thing a building says. It starts with its own lines. */
export function lineOf(id: string, visit: number) {
  const own = (PEOPLE[id]?.slice(1) ?? []) as string[];
  const all = [...own, ANYONE[id.length % ANYONE.length]!];
  return all[visit % all.length]!;
}
