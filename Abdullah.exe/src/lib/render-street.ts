import type { Kind, Project } from '../data/projects';
import { floorsOf, shapeOf } from './building.ts';
import { escapeHtml, slug } from './render-projects.ts';

const svg = (box: string, body: string, name = '') =>
  `<svg class="bld-roof ${name}" viewBox="${box}" preserveAspectRatio="none" aria-hidden="true"><g stroke="var(--line)" stroke-width="4" stroke-linejoin="round">${body}</g></svg>`;

const SHOPS = [
  svg(
    '0 0 200 34',
    '<path d="M2 34V16h196v18" fill="var(--accent)"/><path d="M30 16V2h40v14M120 16V8h50v8" fill="var(--surface)"/>',
  ),
  svg(
    '0 0 200 50',
    '<path d="M2 50L100 4l98 46z" fill="var(--accent)"/><circle cx="100" cy="33" r="8" fill="var(--surface)"/>',
  ),
  svg(
    '0 0 200 56',
    '<path d="M2 56V44h196v12" fill="var(--accent)"/><path d="M128 44V30M168 44V30M120 30V10h56v20zM120 10l28-8 28 8" fill="#ff9f1c"/>',
  ),
];
const ROOFS: Record<Exclude<Kind, 'web'>, string> = {
  ai: svg(
    '0 0 200 92',
    '<path d="M100 60V12" fill="none"/><path d="M70 60l30-26 30 26" fill="none"/><path d="M40 92V60h120v32" fill="var(--accent)"/><circle class="bld-lamp" cx="100" cy="10" r="8" fill="#ff2a2a"/>',
  ),
  hardware: svg(
    '0 0 200 84',
    '<path d="M150 84V20h28v64" fill="var(--surface)"/><path d="M2 84V44l48 26V44l48 26V44l50 40z" fill="var(--accent)"/><g fill="var(--surface)" class="bld-smoke"><circle cx="164" cy="10" r="9"/><circle cx="164" cy="10" r="9"/><circle cx="164" cy="10" r="9"/></g>',
  ),
  mobile: '',
  games: svg(
    '0 0 200 58',
    '<path d="M2 58V20L24 4h152l22 16v38z" fill="#121212"/><g class="bld-bulbs" fill="#fbff48" stroke="none"><circle cx="30" cy="32" r="7"/><circle cx="58" cy="32" r="7"/><circle cx="86" cy="32" r="7"/><circle cx="114" cy="32" r="7"/><circle cx="142" cy="32" r="7"/><circle cx="170" cy="32" r="7"/></g>',
  ),
};
const GEAR =
  '<svg class="bld-gear" viewBox="-30 -30 60 60" aria-hidden="true"><path d="M-6-28H6l2 8 8 4 7-4 8 10-5 7 0 6 5 7-8 10-7-4-8 4-2 8H-6l-2-8-8-4-7 4-8-10 5-7 0-6-5-7 8-10 7 4 8-4z" fill="var(--surface)" stroke="var(--line)" stroke-width="4" stroke-linejoin="round"/><circle r="8" fill="var(--accent)" stroke="var(--line)" stroke-width="4"/></svg>';

const GROUND: Record<Kind, string> = {
  web: '<span class="bld-awning"></span><span class="bld-door"></span>',
  ai: '<span class="bld-door"></span>',
  hardware: `${GEAR}<span class="bld-door is-gate"></span>`,
  mobile: '<span class="bld-door"></span>',
  games: '<span class="bld-stick"></span><span class="bld-buttons"></span><span class="bld-door"></span>',
};

/** One building on the Works page. Its shape shows the kind of project, its height how much went into it. */
function facade(project: Project, i: number) {
  const { name, tagline, kinds, color, image, featured } = project;
  const shape = shapeOf(project);
  const roof = shape === 'web' ? SHOPS[i % SHOPS.length]! : ROOFS[shape];
  const ad = image
    ? `<img src="/Assets/images/${encodeURIComponent(image)}" alt="" loading="lazy" draggable="false">`
    : '<i class="ri-cpu-line" aria-hidden="true"></i>';
  return `<li><a href="#${slug(name)}" data-stack="${kinds.join(' ')}" class="bld bld-${shape} ${featured ? 'is-main' : ''} cursor-hover" style="--accent: var(--color-neo-${color}); --floors: ${floorsOf(project)}">${roof}<span class="bld-body"><b class="bld-sign">${escapeHtml(name)}</b><span class="bld-ad">${ad}</span><span class="bld-windows"></span><span class="bld-ground">${GROUND[shape]}</span></span><span class="sr-only">: </span><span class="bld-say">${escapeHtml(tagline)}</span></a></li>`;
}

export const street = (projects: Project[]) => projects.map(facade).join('');
