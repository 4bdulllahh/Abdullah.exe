import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { featuredCard, projectCard, filterChips } from '../lib/render-projects';
import { PROJECTS } from './projects';

test('the main page has exactly six projects', () => {
  expect(PROJECTS.filter((p) => p.featured)).toHaveLength(6);
});

test.each(PROJECTS)('$name is complete', (project) => {
  expect(PROJECTS.filter((p) => p.name === project.name)).toHaveLength(1);
  expect(project.kinds.length && project.stack.length && (project.links.length || project.note)).toBeTruthy();
  for (const { url } of project.links) expect(url).toMatch(/^https:\/\//);
  if (project.image) {
    expect(existsSync(resolve(import.meta.dirname, '../../public/Assets/images', project.image))).toBe(true);
  }
  // Em dashes, en dashes and the ellipsis character are not allowed in site text.
  expect(JSON.stringify(project)).not.toMatch(/[\u2013\u2014\u2026]/);
});

test('project text is escaped', () => {
  const [first] = PROJECTS;
  if (!first) throw new Error('No projects');
  const nasty = { ...first, name: '<b>"x"</b>' };
  expect(projectCard(nasty) + featuredCard(nasty)).not.toContain('<b>');
});

test('each filter button shows how many cards it leaves', () => {
  const html = filterChips(PROJECTS);
  const cards = PROJECTS.map(projectCard).join('');
  const chips = [...html.matchAll(/data-filter="(\w+)".*?<span[^>]*>(\d+)</gs)];
  expect(chips).toHaveLength(6);
  for (const [, kind, count] of chips) {
    const shown = [...cards.matchAll(/data-stack="([^"]*)"/g)].filter(
      ([, kinds]) => kind === 'all' || kinds!.split(' ').includes(kind!),
    );
    expect(Number(count), kind).toBe(shown.length);
  }
});
