import { globSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import { PLACES } from './src/data/city.ts';
import { PROJECTS } from './src/data/projects.ts';
import { branchChips, skillList } from './src/lib/render-skills.ts';
import { BRANCHES } from './src/data/skills.ts';
import { street } from './src/lib/render-street.ts';
import { skyline } from './src/lib/skyline.ts';
import { cityList, featuredCard, filterChips, projectCard } from './src/lib/render-projects.ts';

const PAGES = ['index', 'about', 'skills', 'logs', 'work', '404', 'city'];

/** Fills in the project lists, replaces `<!-- include nav -->` with src/partials/nav.html and marks the current page's link. */
function partials(): Plugin {
  const dir = resolve(import.meta.dirname, 'src/partials');
  return {
    name: 'partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = basename(ctx.filename, '.html');
        return html
          .replace(/<!-- include ([a-z]+) -->/g, (_, name: string) =>
            readFileSync(resolve(dir, `${name}.html`), 'utf8'),
          )
          .replace('<!-- skyline -->', skyline)
          .replace('<!-- projects street -->', () => street(PROJECTS))
          .replace('<!-- skills list -->', () => skillList(BRANCHES, PROJECTS))
          .replace('<!-- skills chips -->', () => branchChips(BRANCHES))
          .replace('<!-- projects all -->', () => PROJECTS.map(projectCard).join(''))
          .replace('<!-- city list -->', () => cityList(PLACES))
          .replace('<!-- projects filters -->', () => filterChips(PROJECTS))
          .replaceAll('<!-- projects count -->', String(PROJECTS.length))
          .replace('<!-- projects featured -->', () =>
            PROJECTS.filter((project) => project.featured)
              .map(featuredCard)
              .join(''),
          )
          .replaceAll(`data-page="${page}"`, `data-page="${page}" aria-current="page"`);
      },
    },
    configureServer(server) {
      server.watcher.add(dir);
      server.watcher.on('change', (file) => {
        if (file.includes('partials')) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

/** Only the icons that are used, as small masks. The whole icon font would be 190 KB. */
function icons(): Plugin {
  const id = '\0virtual:icons.css';
  const files = Object.fromEntries(
    globSync('node_modules/remixicon/icons/**/*.svg', { cwd: import.meta.dirname }).map((file) => [
      basename(file, '.svg'),
      resolve(import.meta.dirname, file),
    ]),
  );
  return {
    name: 'icons',
    resolveId: (source) => (source === 'virtual:icons.css' ? id : undefined),
    load(source) {
      if (source !== id) return;
      const used = new Set<string>();
      for (const file of globSync(['*.html', 'src/**/*.{html,ts}'], { cwd: import.meta.dirname })) {
        const text = readFileSync(resolve(import.meta.dirname, file), 'utf8');
        for (const [, name] of text.matchAll(/\bri-([a-z0-9-]+)/g)) used.add(name!);
      }
      const rules = [...used].map((name) => {
        const file = files[name];
        if (!file) throw new Error(`There is no icon called ri-${name}`);
        const svg = encodeURIComponent(readFileSync(file, 'utf8')).replaceAll("'", '%27');
        return `.ri-${name}{--icon:url("data:image/svg+xml,${svg}")}`;
      });
      return `@layer base{[class^='ri-']{display:inline-block;width:1em;height:1em;line-height:1;vertical-align:-0.14em;background:currentColor;mask:var(--icon) center/contain no-repeat;flex-shrink:0}
@media (forced-colors:active){[class^='ri-']{background:CanvasText}}
${rules.join('\n')}}`;
    },
  };
}

export default defineConfig({
  plugins: [icons(), partials(), tailwindcss()],
  build: {
    rolldownOptions: {
      input: PAGES.map((page) => resolve(import.meta.dirname, `${page}.html`)),
    },
  },
});
