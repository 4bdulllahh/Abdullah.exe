/** Everyone who looks after the site. `job` picks the tool they carry. */
export const CREW = [
  { name: 'Bob', job: 'hammer', hat: 'helmet', shirt: '#3b82f6', skin: '#e0a57a' },
  { name: 'Mina', job: 'paint', hat: 'cap', shirt: '#ff70a6', skin: '#8d5a3b' },
  { name: 'Olu', job: 'broom', hat: 'cap', shirt: '#33ff57', skin: '#5b3a27' },
  { name: 'Yuki', job: 'water', hat: 'straw', shirt: '#a855f7', skin: '#f3c9a5' },
  { name: 'Sami', job: 'letter', hat: 'cap', shirt: '#fbff48', skin: '#c98a5e' },
  { name: 'Greta', job: 'hammer', hat: 'helmet', shirt: '#ff9f1c', skin: '#f6d3b8' },
  { name: 'Pip', job: 'laptop', hat: 'hair', shirt: '#ff2a2a', skin: '#e0a57a' },
] as const;
export type Job = (typeof CREW)[number]['job'];

export const WORK: Record<Job, string[]> = {
  hammer: ['This border was loose.', 'Built it. Broke it. Built it.', 'Hard shadows are heavy, you know.'],
  paint: ['Second coat of yellow.', 'No gradients on my shift.', 'Careful, wet pixels.'],
  broom: [
    'Who left a div here?',
    'Sweeping up old cookies. Kidding, we have none.',
    'Someone dropped a semicolon.',
  ],
  water: ['This one grows into a feature.', 'Grass. You should touch some.', 'Plants love dark mode too.'],
  letter: ['Got a message for me to carry?', 'The form is my favourite building.', 'No spam in this bag.'],
  laptop: ['It works on my roof.', 'Just one more commit.', 'Tests are green. I checked twice.'],
};

/** Said on one page only. */
export const HERE: Record<string, string[]> = {
  index: ['Welcome to the city!', 'You can pick us up, you know.', 'Psst. Try typing "drive".'],
  about: [
    'That is the boss in the photo.',
    'He started in sales. True story.',
    'Read it. I polished every letter.',
  ],
  skills: ['I planted that tree.', 'Shake a bubble. Go on.', 'It grew from one HTML seed.'],
  work: ['Knock on any door.', 'I live behind the arcade.', 'The tall ones took the longest.'],
  logs: ['Every floor is a year of work.', 'Mind the crane.', 'We are still building upwards.'],
  '404': ['Even we do not know this place.', 'I think we are lost.'],
};

export const GRAB = [
  'Whoa!',
  'Hey, my hat!',
  'Put me down!',
  'I can see my house!',
  'Is this a raise?',
  'Again?!',
];
export const LAND = ['Ow.', 'Worth it.', 'Ten out of ten.', 'My shift is over.', 'I am telling the boss.'];
export const POKE = ['Hehe.', 'Hi!', 'Yes?', 'That tickles.', 'I am working here!'];
export const NIGHT = ['zzz', 'five more minutes', 'zzz'];
export const CHATS = [
  ['Is it Friday?', 'It is always Friday.'],
  ['Who are they?', 'A visitor. Smile!'],
  ['Did you deploy?', 'I thought you did.'],
  ['Lunch?', 'After this border.'],
  ['Tabs or spaces?', 'We do not talk about it.'],
] as const;
