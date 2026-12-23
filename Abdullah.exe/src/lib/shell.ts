export interface Answer {
  lines: string[];
  /** A page to open afterwards. */
  go?: string;
  clear?: true;
}

const COMMANDS: Record<string, Answer> = {
  help: {
    lines: ['work, skills, logs, cv, hire, drive, coffee, ls, clear', 'There may be one or two more.'],
  },
  whoami: { lines: ['A visitor with good taste.'] },
  ls: { lines: ['about.md  skills.tree  logs.txt  work.street  secret.game'] },
  work: { lines: ['Walking to the street...'], go: '/work.html' },
  skills: { lines: ['Climbing the tree...'], go: '/skills.html' },
  logs: { lines: ['Taking the lift...'], go: '/logs.html' },
  cv: { lines: ['Printing one CV...'], go: '/Assets/Resume/Abdullah_Kamran_CV.pdf' },
  hire: { lines: ['Excellent idea. Opening the contact form...'], go: '/index.html#contact' },
  drive: { lines: ['Starting the engine...'], go: '/city.html' },
  coffee: { lines: ['Error 418: this terminal is a teapot.'] },
  exit: { lines: ['There is no exit. There is only the footer.'] },
  clear: { lines: [], clear: true },
};
const ALSO: Record<string, string> = {
  '?': 'help',
  dir: 'ls',
  contact: 'hire',
  'hire abdullah': 'hire',
  'sudo hire abdullah': 'hire',
  resume: 'cv',
  game: 'drive',
  './secret.game': 'drive',
  projects: 'work',
};

/** What the terminal on the About page says back. */
export function answer(input: string): Answer {
  const name = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!name) return { lines: [] };
  const known = Object.hasOwn(ALSO, name) ? ALSO[name]! : name;
  if (Object.hasOwn(COMMANDS, known)) return COMMANDS[known]!;
  if (name.startsWith('sudo')) return { lines: ['Nice try. This one works: sudo hire abdullah'] };
  return { lines: [`${name.slice(0, 40)}: not found. Type help.`] };
}
