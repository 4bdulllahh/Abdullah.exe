const NEON = ['yellow', 'pink', 'blue', 'green', 'purple', 'orange', 'red'];
/** The same number for the same input, so every build draws the same street. */
const chance = (seed: number) => Math.abs(Math.sin(seed * 127.1) * 43758.5453) % 1;

/** The row of houses above the footer of every page. Windows light up in the dark theme. */
export function skyline() {
  let x = 0;
  let houses = '';
  for (let i = 0; x < 2000; i++) {
    const w = 60 + Math.floor(chance(i + 1) * 5) * 14;
    const h = 44 + Math.floor(chance(i + 40) * 7) * 14;
    const color = `var(--color-neo-${NEON[(i * 3) % 7]})`;
    const top = 170 - h;
    const roof = [
      `<path d="M${x + w / 2} ${top}v-16"/><circle class="sky-lamp" cx="${x + w / 2}" cy="${top - 18}" r="4"/>`,
      `<path d="M${x + 8} ${top}v-12h14v12" fill="#121212"/>`,
      `<path d="M${x} ${top}l${w / 2}-16l${w / 2} 16z" fill="${color}"/>`,
      '',
    ][Math.floor(chance(i + 80) * 4)]!;
    let windows = '';
    for (let wx = x + 10; wx < x + w - 14; wx += 16) {
      for (let wy = top + 12; wy < 144; wy += 20) {
        const lit = chance(wx * 3 + wy);
        windows += `<rect x="${wx}" y="${wy}" width="8" height="10" class="${lit > 0.93 ? 'sky-window sky-blink' : lit > 0.35 ? 'sky-window' : ''}"/>`;
      }
    }
    houses += `<g stroke="#000" stroke-width="3">${roof}<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${color}"/></g><g fill="#121212">${windows}</g>`;
    x += w + Math.floor(chance(i + 9) * 3) * 6;
  }
  return `<svg class="skyline" aria-hidden="true" viewBox="0 0 1920 170" preserveAspectRatio="xMidYMax slice">${houses}</svg>`;
}
