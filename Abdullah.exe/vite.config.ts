import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import { PLACES } from './src/data/city.ts';
import { PROJECTS } from './src/data/projects.ts';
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

export default defineConfig({
  plugins: [partials(), tailwindcss()],
  build: {
    rolldownOptions: {
      input: PAGES.map((page) => resolve(import.meta.dirname, `${page}.html`)),
    },
  },
});
