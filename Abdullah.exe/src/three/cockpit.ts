import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
} from 'three';
import { makeKit } from './kit';

const PINK = '#ff2f7d';
const WHITE = '#fffdf5';
const BLACK = '#161616';
const DARK = '#2a2836';
const STEEL = '#9a97ab';
const YELLOW = '#fbff48';
const BLUE = '#2f6bff';
const GOLD = '#ffb300';
const GREEN = '#33ff57';
const RED = '#ff2a2a';

/** Everything the dashboard shows. */
export interface Dials {
  /** Metres per second. */
  speed: number;
  reversing: boolean;
  /** 0 to 1. */
  revs: number;
  gear: number;
  turbo: number;
  boost: number;
  boosting: boolean;
  drifting: boolean;
  /** -1 to 1. */
  steer: number;
  lean: number;
  radio: string;
  raining: boolean;
  night: boolean;
}

/** A flat screen with a drawing on it, that glows a little in the dark. */
function screen(width: number, height: number, pixels: number) {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = Math.round((pixels * height) / width);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // The driver looks along +z, so the picture has to face the other way.
  const mesh = new Mesh(
    new PlaneGeometry(width, height).rotateY(Math.PI),
    new MeshBasicMaterial({ map: texture }),
  );
  return { mesh, texture, pen: canvas.getContext('2d')!, w: canvas.width, h: canvas.height };
}

/** From lower left, over the top, to lower right. */
const sweep = (share: number) => Math.PI * (0.75 + 1.5 * Math.max(0, Math.min(1, share)));

function gauge(
  pen: CanvasRenderingContext2D,
  [x, y, r]: [number, number, number],
  share: number,
  { marks, red, label, value }: { marks: string[]; red: number; label: string; value?: string },
) {
  pen.lineWidth = r * 0.07;
  pen.strokeStyle = WHITE;
  pen.fillStyle = '#0b0b10';
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  pen.stroke();
  pen.lineWidth = r * 0.11;
  pen.strokeStyle = RED;
  pen.beginPath();
  pen.arc(x, y, r * 0.84, sweep(red), sweep(1));
  pen.stroke();
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  marks.forEach((mark, i) => {
    const at = i / (marks.length - 1);
    const [cos, sin] = [Math.cos(sweep(at)), Math.sin(sweep(at))];
    pen.strokeStyle = pen.fillStyle = at >= red ? RED : WHITE;
    pen.lineWidth = r * 0.05;
    pen.beginPath();
    pen.moveTo(x + cos * r * 0.9, y + sin * r * 0.9);
    pen.lineTo(x + cos * r * 0.76, y + sin * r * 0.76);
    pen.stroke();
    pen.font = `700 ${r * 0.2}px "Space Grotesk", sans-serif`;
    pen.fillText(mark, x + cos * r * 0.58, y + sin * r * 0.58);
  });
  pen.fillStyle = YELLOW;
  pen.font = `700 ${r * 0.17}px "Space Grotesk", sans-serif`;
  pen.fillText(label, x, y + r * 0.78);
  if (value !== undefined) {
    pen.fillStyle = WHITE;
    pen.font = `800 ${r * 0.27}px "Space Grotesk", sans-serif`;
    pen.fillText(value, x, y + r * 0.42);
  }
  const angle = sweep(share);
  pen.strokeStyle = PINK;
  pen.lineCap = 'round';
  pen.lineWidth = r * 0.08;
  pen.beginPath();
  pen.moveTo(x - Math.cos(angle) * r * 0.16, y - Math.sin(angle) * r * 0.16);
  pen.lineTo(x + Math.cos(angle) * r * 0.74, y + Math.sin(angle) * r * 0.74);
  pen.stroke();
  pen.lineCap = 'butt';
  pen.fillStyle = PINK;
  pen.beginPath();
  pen.arc(x, y, r * 0.12, 0, Math.PI * 2);
  pen.fill();
}

/** The inside of the rally car. It takes the place of the body in the driver view. Left is +x. */
export function makeCockpit(outline: Material) {
  const cabin = new Group();
  const part = (rim: number, build: (kit: ReturnType<typeof makeKit>) => void) => {
    const kit = makeKit(rim);
    build(kit);
    const model = kit.build(outline);
    cabin.add(model);
    return model;
  };

  // The shell: floor, doors, bonnet, window frame and roof.
  part(0.02, ({ box, add }) => {
    box(2.4, 0.1, 3, BLACK, [0, 0.62, -0.6]);
    box(2.2, 0.75, 0.6, DARK, [0, 1.06, 0.85]);
    box(2.24, 0.1, 0.55, BLACK, [0, 1.47, 0.9]);
    box(2.2, 0.2, 1.6, WHITE, [0, 1.2, 1.9], [0.14, 0, 0]);
    box(0.5, 0.04, 1.6, BLUE, [-0.45, 1.32, 1.9], [0.14, 0, 0], false);
    box(0.24, 0.04, 1.6, PINK, [0, 1.32, 1.9], [0.14, 0, 0], false);
    // Scoops and pins on the bonnet.
    for (const x of [-0.75, 0.75]) {
      box(0.4, 0.12, 0.5, BLACK, [x, 1.38, 1.7], [0.14, 0, 0]);
      box(0.09, 0.09, 0.09, STEEL, [x, 1.26, 2.45]);
    }
    for (const x of [-1, 1]) {
      box(0.4, 0.1, 1.44, PINK, [x * 1.4, 1.62, 1.45]);
      box(0.07, 1.3, 0.07, WHITE, [x * 1.1, 1.92, 0.62], [-0.72, 0, 0]);
      // Doors: a panel, a pocket, a handle and a window line.
      box(0.1, 0.8, 3, PINK, [x * 1.2, 1.05, -0.6]);
      box(0.06, 0.34, 1.3, DARK, [x * 1.13, 0.98, -0.25]);
      box(0.08, 0.07, 0.3, STEEL, [x * 1.12, 1.28, -0.1]);
      box(0.16, 0.07, 3, BLACK, [x * 1.2, 1.47, -0.6]);
      // Side mirrors.
      box(0.34, 0.24, 0.14, PINK, [x * 1.5, 1.72, 0.6]);
      box(0.28, 0.17, 0.02, '#bfe3ff', [x * 1.5, 1.72, 0.52], undefined, false);
    }
    box(2.4, 0.08, 1.4, WHITE, [0, 2.54, -0.4]);
    box(2.1, 0.08, 0.05, PINK, [0, 2.47, 0.3]);
    // Roll cage, with padding where a head could hit it.
    const tube = new CylinderGeometry(0.04, 0.04, 1, 6);
    for (const x of [-1.02, 1.02]) {
      add(tube.clone().scale(1, 1.45, 1), YELLOW, [x, 1.86, 0.42], [-0.72, 0, 0]);
      add(tube.clone().scale(1, 1.2, 1), YELLOW, [x, 2.44, -0.4], [Math.PI / 2, 0, 0]);
    }
    add(tube.clone().scale(1, 2.05, 1), YELLOW, [0, 2.5, 0.12], [0, 0, Math.PI / 2]);
    // The seat of the co-driver, with belts and a book of notes.
    box(0.72, 0.2, 0.8, RED, [-0.52, 0.86, -0.35]);
    box(0.72, 1, 0.2, RED, [-0.52, 1.34, -0.85], [-0.15, 0, 0]);
    box(0.4, 0.28, 0.18, BLACK, [-0.52, 1.98, -0.95]);
    for (const x of [-0.7, -0.34]) box(0.08, 0.9, 0.03, BLUE, [x, 1.36, -0.72], [-0.15, 0, 0], false);
    box(0.34, 0.03, 0.44, WHITE, [-0.52, 0.98, -0.2], [0, 0.3, 0]);
  });

  // The dashboard: a hood over the dials, vents, switches, a grab bar and pedals.
  part(0.012, ({ box, add }) => {
    box(1.16, 0.5, 0.16, BLACK, [0.42, 1.62, 0.55], [0.2, 0, 0]);
    box(1.24, 0.05, 0.3, DARK, [0.42, 1.89, 0.56]);
    box(0.84, 0.52, 0.1, BLACK, [-0.52, 1.3, 0.52], [0.12, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const color = [RED, YELLOW, GREEN, BLUE, WHITE, GOLD][i]!;
      box(0.08, 0.05, 0.05, '#4b475c', [-0.84 + i * 0.128, 0.97, 0.53]);
      box(0.03, 0.1, 0.03, color, [-0.84 + i * 0.128, 1, 0.49], [i % 2 ? 0.5 : -0.5, 0, 0]);
    }
    for (const x of [-1, -0.05]) {
      box(0.16, 0.16, 0.05, '#4b475c', [x, 1.36, 0.53]);
      for (const y of [-0.04, 0, 0.04]) box(0.13, 0.015, 0.03, BLACK, [x, 1.36 + y, 0.5], undefined, false);
    }
    add(new CylinderGeometry(0.025, 0.025, 0.6, 6), STEEL, [-0.55, 1.6, 0.5], [0, 0, Math.PI / 2]);
    // The big red button.
    box(0.17, 0.17, 0.04, YELLOW, [-0.04, 1.12, 0.53]);
    add(new CylinderGeometry(0.055, 0.06, 0.06, 10), RED, [-0.04, 1.12, 0.49], [Math.PI / 2, 0, 0]);
    for (const [x, color] of [[0.66, STEEL], [0.42, STEEL], [0.2, STEEL]] as const) box(0.13, 0.2, 0.04, color, [x, 0.8, 0.42], [-0.5, 0, 0]); // prettier-ignore
    // Tunnel between the seats, with the handbrake and a fire extinguisher.
    box(0.34, 0.24, 1.5, DARK, [-0.02, 0.8, -0.3]);
    add(new CylinderGeometry(0.03, 0.03, 0.46, 6), STEEL, [-0.12, 1.05, -0.42], [0.9, 0, 0]);
    box(0.07, 0.07, 0.16, RED, [-0.12, 1.2, -0.24], [-0.6, 0, 0]);
    add(new CylinderGeometry(0.1, 0.1, 0.44, 10), RED, [-0.95, 0.92, 0.3]);
    add(new CylinderGeometry(0.04, 0.04, 0.12, 8), BLACK, [-0.95, 1.18, 0.3]);
  });

  const main = screen(1.08, 0.42, 1024);
  main.mesh.position.set(0.42, 1.635, 0.455);
  const side = screen(0.76, 0.44, 512);
  side.mesh.position.set(-0.52, 1.3, 0.455);
  main.mesh.rotation.x = 0.2;
  side.mesh.rotation.x = 0.12;
  const mirror = part(0.015, ({ box }) => {
    box(0.6, 0.17, 0.05, BLACK, [0, 0, 0]);
    box(0.54, 0.12, 0.02, '#9fd2f5', [0, 0, -0.03], undefined, false);
    box(0.54, 0.04, 0.022, '#58d667', [0, -0.04, -0.031], undefined, false);
    box(0.04, 0.12, 0.04, BLACK, [0, 0.13, 0.02], undefined, false);
  });
  mirror.position.set(-0.3, 2.33, 0.3);
  cabin.add(main.mesh, side.mesh);

  // Gear lever.
  const lever = part(0.012, ({ box, add }) => {
    add(new CylinderGeometry(0.02, 0.03, 0.42, 6), STEEL, [0, 0.21, 0]);
    add(new IcosahedronGeometry(0.07, 1), PINK, [0, 0.46, 0]);
    box(0.2, 0.05, 0.2, BLACK, [0, 0, 0]);
  });
  lever.position.set(0.02, 0.94, 0.12);

  // Steering wheel, with the driver's gloves on it.
  const steering = part(0.01, ({ box, add }) => {
    add(new TorusGeometry(0.27, 0.032, 6, 20), BLACK, [0, 0, 0]);
    add(new TorusGeometry(0.27, 0.036, 6, 3, 0.35), YELLOW, [0, 0.265, 0], [0, 0, 1.4], false);
    box(0.5, 0.05, 0.025, STEEL, [0, 0, 0], undefined, false);
    box(0.05, 0.26, 0.025, STEEL, [0, -0.13, 0], undefined, false);
    add(new CylinderGeometry(0.075, 0.075, 0.05, 10), PINK, [0, 0, -0.02], [Math.PI / 2, 0, 0]);
    for (const x of [-1, 1]) {
      box(0.13, 0.17, 0.12, WHITE, [x * 0.265, 0.03, -0.03], [0, 0, x * 0.2]);
      for (let i = 0; i < 3; i++) box(0.125, 0.035, 0.05, PINK, [x * 0.265, -0.02 + i * 0.05, -0.1], [0, 0, x * 0.2], false); // prettier-ignore
      box(0.05, 0.11, 0.06, WHITE, [x * 0.19, 0.08, -0.06], [0, 0, x * 0.7]);
      box(0.14, 0.09, 0.14, BLACK, [x * 0.285, -0.09, -0.06], [0.4, 0, x * 0.2]);
    }
  });
  const column = new Group().add(steering);
  column.position.set(0.42, 1.24, 0.2);
  column.rotation.x = 0.3;
  cabin.add(column);

  // Two dice on a string, and wipers for the rain.
  const dice = part(0.012, ({ box }) => {
    for (const [x, y, color] of [[-0.05, -0.3, PINK], [0.06, -0.36, YELLOW]] as const) {
      box(0.008, -y, 0.008, BLACK, [x, y / 2, 0], undefined, false);
      box(0.1, 0.1, 0.1, color, [x, y, 0], [0.3, 0.5, 0]);
      box(0.03, 0.03, 0.102, BLACK, [x, y, 0], [0.3, 0.5, 0], false);
    }
  }); // prettier-ignore
  dice.position.set(-0.3, 2.27, 0.28);
  const wipers = [0.62, -0.38].map((x) => {
    const wiper = part(0.008, ({ box }) => {
      box(0.03, 0.72, 0.03, BLACK, [0, 0.36, 0], undefined, false);
      box(0.015, 0.5, 0.05, STEEL, [0, 0.48, -0.02], undefined, false);
    });
    wiper.position.set(x, 1.52, 1.02);
    wiper.rotation.set(-0.72, 0, 1.45);
    return wiper;
  });

  let swing = 0;
  let swingSpeed = 0;
  let wiping = 0;
  let frames = 0;
  let shownSpeed = 0;
  const start = performance.now();

  function drawMain(d: Dials, time: number) {
    const { pen, w, h } = main;
    pen.fillStyle = d.night ? '#1d1038' : '#17161f';
    pen.fillRect(0, 0, w, h);
    const kmh = Math.round(shownSpeed * 3.6);
    const revMarks = ['0', '1', '2', '3', '4', '5', '6', '7', '8'];
    const speedMarks = ['0', '40', '80', '120', '160', '200', '240'];
    gauge(pen, [w * 0.2, h * 0.5, h * 0.44], (shownSpeed * 3.6) / 240, { marks: speedMarks, red: 0.84, label: 'KM/H', value: String(kmh) }); // prettier-ignore
    gauge(pen, [w * 0.8, h * 0.5, h * 0.44], 0.1 + d.revs * 0.85, { marks: revMarks, red: 0.8, label: 'RPM x1000' }); // prettier-ignore
    // Gear in the middle, with shift lights over it.
    pen.fillStyle = '#0b0b10';
    pen.fillRect(w * 0.42, h * 0.26, w * 0.16, h * 0.42);
    pen.strokeStyle = WHITE;
    pen.lineWidth = 6;
    pen.strokeRect(w * 0.42, h * 0.26, w * 0.16, h * 0.42);
    pen.fillStyle = YELLOW;
    pen.font = `800 ${h * 0.38}px "Space Grotesk", sans-serif`;
    pen.fillText(d.reversing ? 'R' : String(d.gear + 1), w * 0.5, h * 0.485);
    for (let i = 0; i < 7; i++) {
      const lit = d.revs > 0.3 + i * 0.1 && (d.revs < 0.97 || time % 0.16 < 0.08);
      pen.fillStyle = lit ? (i < 3 ? GREEN : i < 5 ? YELLOW : RED) : '#3a3748';
      pen.fillRect(w * (0.405 + i * 0.028), h * 0.1, w * 0.02, h * 0.09);
    }
    // Boost, and three warning lights.
    pen.fillStyle = '#3a3748';
    pen.fillRect(w * 0.41, h * 0.75, w * 0.18, h * 0.08);
    pen.fillStyle = d.boosting ? YELLOW : PINK;
    pen.fillRect(w * 0.41, h * 0.75, w * 0.18 * d.boost, h * 0.08);
    pen.font = `800 ${h * 0.045}px "Space Grotesk", sans-serif`;
    const lights: [string, boolean, string][] = [
      ['BOOST', d.boosting, YELLOW],
      ['DRIFT', d.drifting, GREEN],
      ['LOW', d.boost < 0.15, RED],
    ];
    lights.forEach(([text, lit, color], i) => {
      pen.fillStyle = lit ? color : '#4b475c';
      pen.fillText(text, w * (0.435 + i * 0.065), h * 0.88);
    });
    main.texture.needsUpdate = true;
  }

  function drawSide(d: Dials, time: number) {
    const { pen, w, h } = side;
    pen.fillStyle = '#17161f';
    pen.fillRect(0, 0, w, h);
    // Radio, with bars that dance to nothing in particular.
    pen.fillStyle = '#0c2b18';
    pen.fillRect(w * 0.04, h * 0.06, w * 0.92, h * 0.34);
    pen.fillStyle = GREEN;
    pen.textAlign = 'left';
    pen.textBaseline = 'middle';
    pen.font = `800 ${h * 0.15}px "Space Grotesk", sans-serif`;
    pen.fillText(d.radio, w * 0.08, h * 0.17);
    const silent = d.radio.includes('OFF');
    for (let i = 0; i < 22; i++) {
      const loud = silent ? 0.1 : 0.25 + Math.abs(Math.sin(time * (3 + (i % 5)) + i * 1.7)) * 0.75;
      pen.fillRect(w * (0.08 + i * 0.039), h * (0.37 - loud * 0.1), w * 0.026, h * loud * 0.1);
    }
    const oil = 0.45 + Math.sin(time * 0.3) * 0.03 + d.revs * 0.1;
    gauge(pen, [w * 0.18, h * 0.7, h * 0.25], d.turbo, { marks: ['0', '1', '2'], red: 0.8, label: 'BAR' });
    gauge(pen, [w * 0.5, h * 0.7, h * 0.25], oil, { marks: ['C', '', 'H'], red: 0.85, label: 'OIL' });
    gauge(pen, [w * 0.82, h * 0.7, h * 0.25], d.boost, { marks: ['E', '', 'F'], red: 2, label: 'FUN' });
    side.texture.needsUpdate = true;
  }

  return {
    cabin,
    update(d: Dials, dt: number, calm: boolean) {
      const time = (performance.now() - start) / 1000;
      steering.rotation.z = d.steer * 1.5;
      shownSpeed += (d.speed - shownSpeed) * Math.min(1, dt * 10);
      // The lever moves through an H, like a real gearbox.
      const [across, along] = [Math.floor(d.gear / 2) - 1, d.gear % 2 ? -1 : 1];
      const ease = Math.min(1, dt * 14);
      lever.rotation.z += (across * -0.2 - lever.rotation.z) * ease;
      lever.rotation.x += (along * 0.22 - lever.rotation.x) * ease;
      if (!calm) {
        swingSpeed += (d.lean * 5 - swing * 40 - swingSpeed * 1.6) * dt;
        swing = Math.max(-0.8, Math.min(0.8, swing + swingSpeed * dt));
        dice.rotation.set(Math.sin(time * 2.1) * 0.05, 0, swing);
      }
      if (d.raining && !calm) wiping += dt * 3.4;
      // Finishes the last wipe before it rests.
      else if (wiping % (Math.PI * 2) > 0.1)
        wiping += Math.min(dt * 3.4, Math.PI * 2 - (wiping % (Math.PI * 2)));
      for (const wiper of wipers) wiper.rotation.z = 1.45 - (1 - Math.cos(wiping)) * 0.72;
      if (frames % 2 === 0) drawMain(d, time);
      if (frames % 4 === 1) drawSide(d, time);
      frames++;
    },
  };
}
