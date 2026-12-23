import { reduceMotion } from '../lib/motion';
import { growTree, type Bubble, type Tree } from '../lib/tree';
import { play } from './sound';

interface Node extends Bubble {
  name: string;
  color: string;
  /** Lines of the label and the letter size next to the radius. */
  lines: string[];
  font: number;
  item: HTMLElement;
  /** How far it is from its place, and how fast it moves. */
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  grown: number;
  big: number;
}

const DISPLAY = '"Space Grotesk Variable", sans-serif';
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Past the end and back, like something that pops out. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);

/** The skills page: a tree of bubbles. It reads the skills from the list on the same page. */
export function initSkillTree() {
  const canvas = document.querySelector<HTMLCanvasElement>('#tree');
  const pen = canvas?.getContext('2d');
  const card = document.getElementById('tree-card');
  if (!canvas || !pen || !card) return;
  const branches = [...document.querySelectorAll<HTMLElement>('[data-branch]')];
  const chips = [...document.querySelectorAll<HTMLElement>('[data-grow]')];
  const items = branches.map((branch) => [...branch.querySelectorAll<HTMLElement>('[data-level]')]);
  const sizes = items.flat().map((item) => 0.55 + Number(item.dataset.level) / 200);

  let tree: Tree = { bubbles: [], ground: 0, trunk: { x: 0, top: 0, width: 0 } };
  let nodes: Node[] = [];
  let [width, height] = [0, 0];
  let age = reduceMotion ? 9 : 0;
  let focus = -1;
  let picked: Node | undefined;
  const camera = { x: 0, y: 0, zoom: 1 };
  const goal = { x: 0, y: 0, zoom: 1 };
  const mouse = { x: -9999, y: -9999 };
  let colors = { line: '#000', side: '#000', ink: '#121212' };
  const leaves: { x: number; y: number; vx: number; vy: number; turn: number; color: string }[] = [];

  function paint() {
    const css = getComputedStyle(document.documentElement);
    const get = (name: string) => css.getPropertyValue(name).trim();
    colors = { line: get('--line'), side: get('--side'), ink: get('--ink') };
    for (const node of nodes) node.color = get(`--color-neo-${branches[node.branch]!.dataset.color}`);
    wake();
  }

  /** Splits a name over lines and finds the biggest letters that fit in the circle. */
  function label(name: string) {
    pen!.font = `800 100px ${DISPLAY}`;
    const wide = (text: string) => pen!.measureText(text).width / 100;
    let best = { lines: [name], font: 0 };
    const words = name.split(' ');
    for (let most = 1; most <= Math.min(3, words.length); most++) {
      const lines: string[] = [];
      const limit = wide(name) / most;
      for (const word of words) {
        const last = lines.at(-1);
        if (last !== undefined && (wide(`${last} ${word}`) <= limit * 1.25 || lines.length === most))
          lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
      }
      // The corners of the text block have to stay inside the circle.
      const font = 1.8 / Math.hypot(Math.max(...lines.map(wide)), lines.length * 0.95);
      if (font > best.font) best = { lines, font: Math.min(font, 0.52) };
    }
    return best;
  }

  function build() {
    const box = canvas!.getBoundingClientRect();
    if (!box.width || (Math.abs(box.width - width) < 1 && Math.abs(box.height - height) < 1)) return;
    [width, height] = [box.width, box.height];
    const sharp = Math.min(devicePixelRatio, 2);
    canvas!.width = width * sharp;
    canvas!.height = height * sharp;
    tree = growTree(
      items.map((list) => list.length),
      sizes,
      width,
      height,
    );
    const seen = branches.map(() => 0);
    nodes = tree.bubbles.map((bubble) => {
      const item = bubble.hub ? branches[bubble.branch]! : items[bubble.branch]![seen[bubble.branch]!++]!;
      const name = item.dataset.name!;
      return {
        ...bubble,
        name,
        item,
        color: '#fff',
        ...label(name),
        dx: 0,
        dy: 0,
        vx: 0,
        vy: 0,
        grown: 0,
        big: 1,
      };
    });
    picked = undefined;
    aim();
    Object.assign(camera, goal);
    paint();
  }

  /** Points the camera at one branch, or at the whole tree. */
  function aim() {
    const group = focus < 0 ? [] : nodes.filter((n) => n.branch === focus);
    if (!group.length) Object.assign(goal, { x: width / 2, y: height / 2, zoom: 1 });
    else {
      const left = Math.min(...group.map((n) => n.x - n.r));
      const right = Math.max(...group.map((n) => n.x + n.r));
      const top = Math.min(...group.map((n) => n.y - n.r));
      const bottom = Math.max(...group.map((n) => n.y + n.r));
      const zoom = Math.min(3.2, (width * 0.94) / (right - left), (height * 0.86) / (bottom - top));
      Object.assign(goal, { x: (left + right) / 2, y: (top + bottom) / 2, zoom });
    }
    chips.forEach((chip) => chip.setAttribute('aria-pressed', String(Number(chip.dataset.grow) === focus)));
    wake();
  }

  function show(node: Node) {
    picked = node;
    const { item } = node;
    const text = (id: string, value: string) => (document.getElementById(id)!.textContent = value);
    card!.style.setProperty('--accent', node.color);
    card!.classList.remove('is-new');
    void card!.offsetWidth;
    card!.classList.add('is-new');
    text('tree-name', node.name);
    text(
      'tree-branch',
      node.hub ? `${items[node.branch]!.length} skills on this branch` : branches[node.branch]!.dataset.name!,
    );
    const level = Number(item.dataset.level ?? 0);
    text('tree-level', node.hub ? '' : `${level}%`);
    document.getElementById('tree-bar')!.style.width = node.hub ? '100%' : `${level}%`;
    text(
      'tree-note',
      node.hub ? 'Tap a bubble to see where I used it.' : (item.querySelector('p')?.textContent ?? ''),
    );
    document
      .getElementById('tree-used')!
      .replaceChildren(...[...(node.hub ? [] : item.querySelectorAll('a'))].map((a) => a.cloneNode(true)));
  }

  /** From the screen to the tree. */
  const inTree = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left - width / 2) / camera.zoom + camera.x,
      y: (event.clientY - box.top - height / 2) / camera.zoom + camera.y,
    };
  };
  const at = ({ x, y }: { x: number; y: number }) =>
    nodes.find(
      (n) => (focus < 0 || n.branch === focus) && Math.hypot(n.x + n.dx - x, n.y + n.dy - y) < n.r * 1.08,
    );

  function shake() {
    play('smash', 0, 0.4);
    for (const node of nodes) {
      node.vx += (Math.random() - 0.5) * 1500;
      node.vy += (Math.random() - 0.7) * 900;
      if (leaves.length < 90) {
        const { x, y } = node;
        const { color } = nodes[Math.floor(Math.random() * nodes.length)]!;
        leaves.push({
          x,
          y,
          color,
          vx: (Math.random() - 0.5) * 160,
          vy: -Math.random() * 120,
          turn: Math.random() * 6,
        });
      }
    }
    wake();
  }

  // ---- Drawing ------------------------------------------------------------------------------------
  function curve(x1: number, y1: number, x2: number, y2: number, share: number, bend: number) {
    // Only the first part of the curve, so branches can grow.
    const [cx, cy] = [x1 + (x2 - x1) * bend, y1 + (y2 - y1) * (1 - bend)];
    const [ax, ay] = [x1 + (cx - x1) * share, y1 + (cy - y1) * share];
    const [bx, by] = [cx + (x2 - cx) * share, cy + (y2 - cy) * share];
    pen!.moveTo(x1, y1);
    pen!.quadraticCurveTo(ax, ay, ax + (bx - ax) * share, ay + (by - ay) * share);
  }
  function draw(now: number) {
    const sharp = canvas!.width / width;
    const sway = (n: Node) => (reduceMotion ? 0 : Math.sin(now / 900 + n.x / 90) * 2.4);
    pen!.setTransform(1, 0, 0, 1, 0, 0);
    pen!.clearRect(0, 0, canvas!.width, canvas!.height);
    const z = camera.zoom * sharp;
    pen!.setTransform(z, 0, 0, z, (width / 2) * sharp - camera.x * z, (height / 2) * sharp - camera.y * z);
    pen!.lineJoin = 'round';
    pen!.lineCap = 'round';
    const { trunk, ground } = tree;

    // The branches first, black and a little wider, then again in brown on top.
    const wood = clamp(age / 0.9);
    const arms = clamp((age - 0.5) / 1);
    const hubs = nodes.filter((n) => n.hub);
    const top = ground + (trunk.top - ground) * wood;
    for (const [extra, color] of [
      [7, colors.line],
      [0, '#8a4b20'],
    ] as const) {
      pen!.strokeStyle = pen!.fillStyle = color;
      const w = trunk.width / 2 + extra / 2;
      pen!.beginPath();
      pen!.moveTo(trunk.x - w * 1.9, ground + 9);
      pen!.quadraticCurveTo(trunk.x - w * 0.9, ground - 40, trunk.x - w * 0.8, top);
      pen!.lineTo(trunk.x + w * 0.8, top);
      pen!.quadraticCurveTo(trunk.x + w * 0.9, ground - 40, trunk.x + w * 1.9, ground + 9);
      pen!.fill();
      for (const hub of hubs) {
        if (!arms) continue;
        pen!.lineWidth = Math.max(7, trunk.width * 0.24) + extra;
        pen!.beginPath();
        const low = Math.max(trunk.top + 6, Math.min(ground - 60, hub.y + 50));
        curve(trunk.x, Math.max(top, low), hub.x + hub.dx + sway(hub), hub.y + hub.dy, arms, 0.35);
        pen!.stroke();
      }
    }
    for (const node of nodes) {
      if (node.hub || node.grown <= 0) continue;
      const hub = hubs[node.branch]!;
      pen!.globalAlpha = focus < 0 || focus === node.branch ? 1 : 0.2;
      pen!.strokeStyle = colors.line;
      pen!.lineWidth = 3;
      pen!.beginPath();
      curve(
        hub.x + hub.dx + sway(hub),
        hub.y + hub.dy,
        node.x + node.dx + sway(node),
        node.y + node.dy,
        clamp(node.grown),
        0.6,
      );
      pen!.stroke();
    }

    for (const node of nodes) {
      const r = node.r * node.grown * node.big;
      if (r <= 0) continue;
      const [x, y] = [node.x + node.dx + sway(node), node.y + node.dy];
      pen!.globalAlpha = focus < 0 || focus === node.branch ? 1 : 0.2;
      const deep = Math.max(3, node.r * 0.13);
      pen!.fillStyle = colors.side;
      for (let i = pen!.globalAlpha < 1 ? 9 : 1; i <= 3; i++) {
        pen!.beginPath();
        pen!.arc(x + (deep * i) / 3, y + (deep * i) / 3, r + 1.5, 0, 7);
        pen!.fill();
      }
      pen!.beginPath();
      pen!.arc(x, y, r, 0, 7);
      pen!.fillStyle = node.hub ? '#121212' : node.color;
      pen!.fill();
      pen!.lineWidth = node === picked ? 6 / Math.sqrt(camera.zoom) : 3;
      pen!.strokeStyle = node.hub ? node.color : '#000';
      pen!.stroke();
      // Letters nobody could read are left out. A closer look brings them back.
      const size = node.font * r;
      if (size * camera.zoom < 6.5) continue;
      pen!.fillStyle = node.hub ? node.color : '#121212';
      pen!.font = `800 ${size}px ${DISPLAY}`;
      pen!.textAlign = 'center';
      pen!.textBaseline = 'middle';
      node.lines.forEach((line, i) =>
        pen!.fillText(line, x, y + (i - (node.lines.length - 1) / 2) * size * 0.98 + size * 0.05),
      );
    }
    pen!.globalAlpha = 1;
    pen!.lineWidth = 2;
    pen!.strokeStyle = '#000';
    for (const leaf of leaves) {
      pen!.save();
      pen!.translate(leaf.x, leaf.y);
      pen!.rotate(leaf.turn);
      pen!.fillStyle = leaf.color;
      pen!.fillRect(-5, -4, 10, 8);
      pen!.strokeRect(-5, -4, 10, 8);
      pen!.restore();
    }
  }

  let grab: { node: Node; moved: number; x: number; y: number } | undefined;
  let frame = 0;
  let last = 0;
  let visible = false;
  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.033, (now - last) / 1000);
    const busy = age < 3.4 || grab || leaves.length || nodes.some((n) => Math.abs(n.vx) + Math.abs(n.vy) > 6);
    // Only the wind is blowing: half of the frames is enough.
    if (!busy && !reduceMotion && now - last < 30) {
      frame = requestAnimationFrame(tick);
      return;
    }
    last = now;
    age += dt;
    for (const key of ['x', 'y', 'zoom'] as const)
      camera[key] += (goal[key] - camera[key]) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 7));
    nodes.forEach((node, i) => {
      node.grown = reduceMotion ? 1 : pop((age - (node.hub ? 1.1 : 1.4) - i * 0.022) / 0.45);
      const near = Math.hypot(node.x + node.dx - mouse.x, node.y + node.dy - mouse.y);
      const over = near < node.r * 1.08 || node === picked;
      node.big += ((over ? 1.12 : 1) - node.big) * 0.2;
      if (grab?.node === node) return;
      // A spring back to its place, and a small push away from the mouse.
      let [ax, ay] = [-node.dx * 130 - node.vx * 7, -node.dy * 130 - node.vy * 7];
      const reach = node.r + 60;
      if (near < reach && near > node.r * 1.08) {
        const push = ((reach - near) / near) * 28;
        ax += (node.x + node.dx - mouse.x) * push;
        ay += (node.y + node.dy - mouse.y) * push;
      }
      node.vx += ax * dt;
      node.vy += ay * dt;
      node.dx += node.vx * dt;
      node.dy += node.vy * dt;
    });
    for (const leaf of leaves) {
      leaf.vy += 260 * dt;
      leaf.vx *= 0.99;
      leaf.x += (leaf.vx + Math.sin(now / 200 + leaf.turn) * 40) * dt;
      leaf.y += Math.min(leaf.vy, 190) * dt;
      leaf.turn += dt * 3;
    }
    for (let i = leaves.length - 1; i >= 0; i--) if (leaves[i]!.y > tree.ground - 4) leaves.splice(i, 1);
    draw(now);
    const settled =
      Math.abs(goal.zoom - camera.zoom) + Math.abs(goal.x - camera.x) + Math.abs(goal.y - camera.y) < 0.01;
    if (visible && !(reduceMotion && settled && !grab)) frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (frame || !visible) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  // ---- Input --------------------------------------------------------------------------------------
  let over: Node | undefined;
  canvas.addEventListener('pointermove', (event) => {
    const point = inTree(event);
    if (event.pointerType === 'mouse') {
      Object.assign(mouse, point);
      const node = at(point);
      if (node && node !== over) play('note', nodes.indexOf(node) % 14);
      over = node;
    }
    if (grab) {
      grab.moved += Math.hypot(point.x - grab.x, point.y - grab.y);
      Object.assign(grab, point);
      Object.assign(grab.node, { dx: point.x - grab.node.x, dy: point.y - grab.node.y, vx: 0, vy: 0 });
    }
    wake();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = inTree(event);
    const node = at(point);
    if (node) grab = { node, moved: 0, ...point };
    if (node && event.pointerType === 'mouse') canvas.setPointerCapture(event.pointerId);
    wake();
  });
  canvas.addEventListener('pointerup', () => {
    if (grab && grab.moved < 8) {
      const { node } = grab;
      play('knock');
      node.vy -= 420;
      if (node.hub && focus !== node.branch) {
        focus = node.branch;
        aim();
      }
      show(node);
    }
    grab = undefined;
    wake();
  });
  canvas.addEventListener('pointercancel', () => (grab = undefined));
  canvas.addEventListener('pointerleave', () => Object.assign(mouse, { x: -9999, y: -9999 }));
  for (const chip of chips) {
    chip.addEventListener('click', () => {
      focus = Number(chip.dataset.grow);
      aim();
      const hub = nodes.find((n) => n.hub && n.branch === focus);
      if (hub) show(hub);
    });
  }
  document.getElementById('tree-shake')?.addEventListener('click', shake);

  new IntersectionObserver(
    ([entry]) => {
      visible = entry?.isIntersecting ?? false;
      wake();
    },
    { threshold: 0.15 },
  ).observe(canvas);
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  void document.fonts.ready.then(() => {
    build();
    new ResizeObserver(build).observe(canvas);
    const first = nodes.find((n) => n.name === 'TypeScript');
    if (first) show(first);
  });
}
