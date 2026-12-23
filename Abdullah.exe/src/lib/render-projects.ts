import type { Project } from '../data/projects';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => ESCAPES[char] ?? char);

const accent = (project: Project) => `style="--accent: var(--color-neo-${project.color})"`;

const tags = (stack: string[]) =>
  stack.map((tag) => `<span class="bg-neo-black px-2 py-1 text-white">${escapeHtml(tag)}</span>`).join('');

function picture({ name, tagline, image }: Project) {
  if (!image) return '<i class="ri-cpu-line text-7xl text-(--accent)" aria-hidden="true"></i>';
  const alt = escapeHtml(`${name}: ${tagline}`);
  return `<img src="/Assets/images/${encodeURIComponent(image)}" alt="${alt}" loading="lazy" class="h-full w-full object-cover object-top opacity-85 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100">`;
}

const section = (title: string, text: string) => `
  <div class="mb-4">
    <h4 class="mb-1 font-mono text-[10px] font-bold tracking-widest text-muted uppercase">${title}</h4>
    <p class="font-mono text-sm leading-relaxed text-muted">${escapeHtml(text)}</p>
  </div>`;

/** The full card on the Works page. */
export function projectCard(project: Project) {
  const { name, tagline, kinds, problem, built, note, stack, links, featured } = project;
  const buttons = links.map(
    ({ label, url }, i) =>
      `<a href="${escapeHtml(url)}" target="_blank" rel="noopener" aria-label="${escapeHtml(`${label}: ${name}`)}" class="cursor-hover inline-flex items-center gap-2 border-2 border-line ${i === 0 ? 'bg-neo-black text-white' : 'bg-surface text-ink'} px-5 py-3 font-mono text-sm font-bold shadow-hard-sm press hover:bg-(--accent) hover:text-black">${escapeHtml(label)} <i class="ri-arrow-right-up-line text-lg" aria-hidden="true"></i></a>`,
  );
  return `
<article data-stack="${kinds.join(' ')}" ${accent(project)} class="reveal project-card tilt group border-4 border-line bg-surface shadow-hard transition-all hover:shadow-hard-xl">
  <div data-cursor="LOOK" class="relative flex aspect-video items-center justify-center overflow-hidden border-b-4 border-line bg-neo-black">${picture(project)}</div>
  <div class="flex flex-1 flex-col p-6">
    ${featured ? '<span class="mb-3 inline-block self-start border-2 border-line bg-(--accent) px-2 py-1 font-mono text-[10px] font-black text-black uppercase">Featured</span>' : ''}
    <h3 class="glitch-hover mb-1 text-3xl font-black uppercase">${escapeHtml(name)}</h3>
    <p class="mb-4 border-b-4 border-(--accent) pb-2 font-mono text-xs font-bold uppercase">${escapeHtml(tagline)}</p>
    ${section('The problem', problem)}
    ${section('What I built', built)}
    ${note ? `<p class="mb-4 border-l-4 border-(--accent) pl-3 font-mono text-xs text-muted">${escapeHtml(note)}</p>` : ''}
    <div class="project-card-footer pt-4">
      <div class="mb-5 flex flex-wrap gap-2 font-mono text-xs font-bold">${tags(stack)}</div>
      <div class="flex flex-wrap gap-3">${buttons.join('')}</div>
    </div>
  </div>
</article>`;
}

/** The short card on the main page. */
export function featuredCard(project: Project) {
  const { name, tagline, stack, links } = project;
  return `
<article ${accent(project)} class="reveal project-card tilt group border-4 border-line bg-surface p-4 shadow-hard">
  <div data-cursor="LOOK" class="relative mb-6 flex aspect-video items-center justify-center overflow-hidden border-2 border-line bg-black">${picture(project)}</div>
  <div class="project-card-footer flex items-start justify-between gap-4">
    <div>
      <h3 class="glitch-hover mb-2 text-3xl font-black uppercase">${escapeHtml(name)}</h3>
      <p class="mb-4 font-mono text-sm">${escapeHtml(tagline)}</p>
      <div class="flex flex-wrap gap-2 font-mono text-xs font-bold">${tags(stack.slice(0, 5))}</div>
    </div>
    <a href="${escapeHtml(links[0]?.url ?? '/work.html')}" target="_blank" rel="noopener" aria-label="Open ${escapeHtml(name)}" class="cursor-hover flex h-12 w-12 shrink-0 items-center justify-center border-2 border-line bg-(--accent) shadow-hard-sm hover:bg-black hover:text-white press"><i class="ri-arrow-right-up-line text-2xl" aria-hidden="true"></i></a>
  </div>
</article>`;
}
