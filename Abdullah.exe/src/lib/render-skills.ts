import type { Project } from '../data/projects';
import type { Branch } from '../data/skills';
import { escapeHtml, slug } from './render-projects.ts';

/** Other ways the same thing is written in a project's stack. */
const ALSO: Record<string, string> = {
  'tailwind css': 'tailwind',
  'c++': 'c++',
  css3: 'css3',
  'indexeddb & local-first': 'indexeddb',
};
const same = (skill: string, tag: string) => {
  const name = skill.toLowerCase();
  return tag.toLowerCase() === name || tag.toLowerCase() === ALSO[name];
};

/** Every skill as text. The tree on the skills page is drawn from this list. */
export function skillList(branches: Branch[], projects: Project[]) {
  return branches
    .map(({ name, icon, color, skills }) => {
      const items = skills.map((skill) => {
        const used = projects.filter((p) => p.stack.some((tag) => same(skill.name, tag))).slice(0, 5);
        const links = used.map(
          (p) =>
            `<a href="/work.html#${slug(p.name)}" class="hl-link cursor-hover">${escapeHtml(p.name)}</a>`,
        );
        return `<li data-name="${escapeHtml(skill.name)}" data-level="${skill.level}" class="break-inside-avoid border-b border-line/20 py-2"><b>${escapeHtml(skill.name)}</b> <span class="font-mono text-xs">${skill.level}%</span><p class="font-mono text-xs text-muted">${escapeHtml(skill.note)}</p><span class="flex flex-wrap gap-2 pt-1 font-mono text-xs empty:hidden">${links.join('')}</span></li>`;
      });
      return `<section data-branch data-name="${escapeHtml(name)}" data-color="${color}" class="mb-8 border-4 border-line bg-surface p-5"><h3 class="mb-3 flex items-center gap-3 text-2xl font-black uppercase"><span class="inline-flex border-2 border-black bg-neo-${color} p-1 p-0.5" aria-hidden="true"><i class="${icon}"></i></span>${escapeHtml(name)}</h3><ul class="gap-8 sm:columns-2 lg:columns-3">${items.join('')}</ul></section>`;
    })
    .join('');
}

/** The buttons that zoom to one branch of the tree. */
export function branchChips(branches: Branch[]) {
  const chip = (label: string, i: number, color: string, icon = '') =>
    `<button type="button" data-grow="${i}" aria-pressed="${i < 0}" style="--accent: var(--color-neo-${color})" class="tree-chip cursor-hover press border-2 border-line px-3 py-2 font-mono text-sm font-bold shadow-hard-sm">${icon && `<i class="${icon}" aria-hidden="true"></i> `}${escapeHtml(label)}</button>`;
  return (
    chip('WHOLE TREE', -1, 'green') +
    branches.map(({ name, icon, color }, i) => chip(name, i, color, icon)).join('')
  );
}
