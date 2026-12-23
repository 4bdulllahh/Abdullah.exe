import {
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  type Material,
  type Scene,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALL, screenOf, type Place } from '../data/city';
import { lineOf, styleOf, type Style } from '../data/personality';
import { NEON_WORLD as N } from '../data/world';
import { makeKit } from './kit';

/** What stands on the roofs. Each piece sleeps until the car comes near, then it starts to move. */

const BLACK = '#121212';
const WHITE = '#fffdf5';
const WOOD = '#a5672f';
const WAKE = 65; // How close the car has to be. Roofs are only in view from a distance.
type Kit = ReturnType<typeof makeKit>;
interface Target {
  x: number;
  y: number;
  z: number;
}
/** `time` only runs while the piece is awake. `awake` goes from 0 to 1. */
type Move = (time: number, awake: number, car: Target) => void;
type Build = (outline: Material, place: Place) => { group: Group; move: Move };

const model = (outline: Material, build: (kit: Kit) => void) => {
  const kit = makeKit(0.1);
  build(kit);
  return kit.build(outline);
};

// ---- The six showrooms ------------------------------------------------------------------------
const SHOWROOMS: Record<string, Build> = {
  /** A card table that turns, with cards floating over it. */
  jackarooarena(outline) {
    const table = model(outline, ({ add, box }) => {
      add(new CylinderGeometry(4.4, 4.4, 0.7, 12), WOOD, [0, 1.3, 0]);
      add(new CylinderGeometry(3.8, 3.8, 0.2, 12), '#0f8a3c', [0, 1.7, 0], undefined, false);
      add(new CylinderGeometry(0.8, 1.4, 1, 8), WOOD, [0, 0.5, 0]);
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const color = [N.red, N.blue, N.yellow, N.green][i % 4]!;
        add(new IcosahedronGeometry(0.32, 0), color, [Math.sin(angle) * 3.1, 2, Math.cos(angle) * 3.1]);
      }
      box(1, 0.1, 1.4, WHITE, [0.7, 1.86, 0], [0, 0.4, 0]);
      box(1, 0.1, 1.4, N.red, [-0.7, 1.86, 0.2], [0, -0.3, 0]);
    });
    const cards = model(outline, ({ box }) => {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const [x, z] = [Math.sin(angle) * 2.6, Math.cos(angle) * 2.6];
        box(1.5, 2.1, 0.14, WHITE, [x, 0, z], [0, angle, 0]);
        box(0.6, 0.6, 0.2, i % 2 ? N.red : BLACK, [x, 0, z], [0, angle, Math.PI / 4], false);
      }
    });
    return {
      group: new Group().add(table, cards),
      move(time, awake) {
        table.rotation.y = time * 0.7;
        cards.rotation.y = -time * 1.1;
        cards.position.y = 1.9 + awake * 2 + Math.sin(time * 2) * 0.25;
      },
    };
  },

  /** A tiny world that grows out of a QR code. */
  qrscape() {
    const SIDE = 11;
    const cells = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshLambertMaterial(), SIDE * SIDE);
    cells.castShadow = true;
    const color = new Color();
    const heights: number[] = [];
    for (let i = 0; i < SIDE * SIDE; i++) {
      const [x, z] = [i % SIDE, Math.floor(i / SIDE)];
      // The three squares in the corners of every QR code.
      const corner = [[0, 0], [SIDE - 4, 0], [0, SIDE - 4]].find(([a, b]) => x >= a! && x < a! + 4 && z >= b! && z < b! + 4); // prettier-ignore
      const ring =
        corner && (x === corner[0] || x === corner[0]! + 3 || z === corner[1] || z === corner[1]! + 3);
      const filled = corner ? ring : (x * 7 + z * 5 + x * z) % 3 !== 0;
      heights.push(filled ? (corner ? 1.6 : 1 + ((x * 13 + z * 7) % 5) * 0.8) : 0.25);
      const tone = corner ? BLACK : [N.green, '#1fa83a', N.blue, N.yellow, '#8a4b20'][(x * 3 + z) % 5]!;
      cells.setColorAt(i, color.set(filled ? tone : WHITE));
    }
    const pose = new Object3D();
    return {
      group: new Group().add(cells),
      move(time, awake) {
        heights.forEach((height, i) => {
          const wave = Math.max(0, Math.min(1, awake * 2.4 - ((i * 7) % 10) / 8));
          const tall = 0.25 + (height - 0.25) * wave * (1 + Math.sin(time * 2 + i) * 0.08);
          pose.position.set(((i % SIDE) - 5) * 1.02, tall / 2, (Math.floor(i / SIDE) - 5) * 1.02);
          pose.scale.set(1, tall, 1);
          pose.updateMatrix();
          cells.setMatrixAt(i, pose.matrix);
        });
        cells.instanceMatrix.needsUpdate = true;
      },
    };
  },

  /** Papers ride through a machine that blacks out the private lines. */
  docsanitize(outline) {
    const machine = model(outline, ({ box }) => {
      box(12, 0.8, 3.6, BLACK, [0, 0.4, 0]);
      for (const z of [-2, 2]) box(3, 4.4, 0.7, N.red, [0, 2.2, z]);
      box(3, 1.3, 4.7, N.red, [0, 4.6, 0]);
      box(1.8, 0.5, 4.9, WHITE, [0, 4.6, 0], undefined, false);
    });
    const papers = [0, 1, 2].map(() => {
      const sheet = model(outline, ({ box }) => {
        box(2.2, 3, 0.16, WHITE, [0, 0, 0]);
        for (let i = 0; i < 4; i++) box(1.5, 0.16, 0.2, '#8b879b', [0, 0.9 - i * 0.6, 0], undefined, false);
      });
      const bars = model(outline, ({ box }) => {
        for (const y of [0.9, -0.3]) box(1.7, 0.42, 0.26, BLACK, [0, y, 0], undefined, false);
      });
      return { paper: new Group().add(sheet, bars), bars };
    });
    return {
      group: new Group().add(machine, ...papers.map((p) => p.paper)),
      move(time) {
        papers.forEach(({ paper, bars }, i) => {
          const along = (time * 0.16 + i / 3) % 1;
          paper.position.set(-6 + along * 12, 2.4 + Math.abs(Math.sin(time * 5 + i)) * 0.12, 0);
          paper.scale.setScalar(Math.min(1, Math.sin(along * Math.PI) * 4));
          bars.visible = along > 0.5;
        });
      },
    };
  },

  /** A giant keyboard that types, and a car that weaves over it. */
  typencut(outline) {
    const keys = Array.from({ length: 18 }, (_, i) =>
      model(outline, ({ box }) =>
        box(1.9, 0.9, 1.9, [WHITE, N.pink, N.yellow][((i * 5) % 7) % 3]!, [0, 0.45, 0]),
      ),
    );
    const base = model(outline, ({ box }) => box(13.4, 0.5, 7.4, BLACK, [0, 0.25, 0]));
    const racer = model(outline, ({ box }) => {
      box(1.5, 0.5, 2.8, N.pink, [0, 0.5, 0]);
      box(1.2, 0.45, 1.2, BLACK, [0, 0.95, -0.2]);
      box(1.7, 0.16, 0.5, N.yellow, [0, 1.15, -1.3]);
      for (const x of [-0.75, 0.75]) for (const z of [-0.9, 0.9]) box(0.3, 0.6, 0.6, BLACK, [x, 0.3, z]);
    });
    return {
      group: new Group().add(base, racer, ...keys),
      move(time, awake) {
        keys.forEach((key, i) => {
          const press = Math.max(0, Math.sin(time * 5 - i * 1.7)) ** 8;
          key.position.set(((i % 6) - 2.5) * 2.15, 0.45 - press * 0.45, (Math.floor(i / 6) - 1) * 2.2);
        });
        const lane = Math.sin(time * 1.6);
        racer.position.set(lane * 5, 1.35 + awake * 0.6, Math.cos(time * 0.8) * 2);
        racer.rotation.set(0, Math.cos(time * 1.6) * 0.7, -lane * 0.15);
      },
    };
  },

  /** Pigeons carry letters around their tower. */
  homingpigeon(outline) {
    const tower = model(outline, ({ box, add }) => {
      box(3.4, 3, 3.4, WHITE, [0, 1.5, 0]);
      add(new ConeGeometry(3.2, 2, 4), N.green, [0, 4, 0], [0, Math.PI / 4, 0]);
      for (const x of [-0.8, 0.8]) box(0.8, 1, 3.6, BLACK, [x, 1.8, 0], undefined, false);
      for (const z of [-0.8, 0.8]) box(3.6, 1, 0.8, BLACK, [0, 1.8, z], undefined, false);
    });
    const birds = Array.from({ length: 6 }, () => {
      const body = model(outline, ({ box }) => {
        box(0.7, 0.7, 1.4, '#a9adc2', [0, 0, 0]);
        box(0.5, 0.55, 0.5, '#5a5e78', [0, 0.45, 0.75]);
        box(0.2, 0.16, 0.3, N.orange, [0, 0.42, 1.1], undefined, false);
        box(1.1, 0.7, 0.12, WHITE, [0, -0.9, 0.2]);
        box(0.4, 0.3, 0.18, N.red, [0, -0.85, 0.2], undefined, false);
      });
      const wings = model(outline, ({ box }) => box(3, 0.12, 0.8, '#d7daea', [0, 0.2, 0]));
      return { bird: new Group().add(body, wings), wings };
    });
    return {
      group: new Group().add(tower, ...birds.map((b) => b.bird)),
      move(time, awake) {
        birds.forEach(({ bird, wings }, i) => {
          const angle = time * 0.9 + (i / 6) * Math.PI * 2;
          const wide = 2.6 + awake * (3.6 + (i % 2) * 1.6);
          bird.position.set(
            Math.sin(angle) * wide,
            2.4 + awake * 1.4 + Math.sin(time * 2 + i) * 0.6,
            Math.cos(angle) * wide,
          );
          bird.rotation.y = angle + Math.PI / 2;
          wings.rotation.z = Math.sin(time * 12 + i * 2) * 0.55 * awake;
        });
      },
    };
  },

  /** The turret looks at you. All the time. */
  'face-tracking-laser-turret'(outline) {
    const foot = model(outline, ({ add, box }) => {
      add(new CylinderGeometry(1.8, 2.6, 1.6, 8), BLACK, [0, 0.8, 0]);
      box(5, 0.4, 5, N.yellow, [0, 0.2, 0]);
    });
    const head = model(outline, ({ box }) => {
      box(2.4, 2, 2.6, N.purple, [0, 0, 0]);
      box(0.6, 0.6, 2.4, BLACK, [0, 0, 2.2]);
      box(1.1, 0.8, 0.5, WHITE, [0, 1.1, 1.1]);
      box(0.45, 0.45, 0.2, N.red, [0, 1.1, 1.45], undefined, false);
    });
    head.position.y = 2.7;
    return {
      group: new Group().add(foot, head),
      move: (_time, _awake, car) => head.lookAt(car.x, car.y + 1.5, car.z),
    };
  },
};

// ---- Everybody else ---------------------------------------------------------------------------
type Motion = 'spin' | 'bob' | 'beat' | 'hop' | 'swing' | 'fly';
const TOPPERS: Record<string, [Motion, (kit: Kit) => void]> = {
  // Scales that never settle.
  imbalance: ['swing', ({ box, add }) => {
    box(0.4, 4, 0.4, BLACK, [0, 2, 0]);
    box(6.4, 0.4, 0.4, N.yellow, [0, 4, 0]);
    for (const x of [-3, 3]) add(new CylinderGeometry(1.2, 0.7, 0.6, 8), x < 0 ? N.orange : N.purple, [x, 2.9, 0]);
  }],
  // A shrinking pile of tokens.
  ration: ['beat', ({ add }) => {
    for (let i = 0; i < 6; i++) add(new CylinderGeometry(1.7, 1.7, 0.5, 10), i % 2 ? N.yellow : N.orange, [Math.sin(i * 2) * 0.25, 0.3 + i * 0.6, 0]);
  }],
  skillbridge: ['spin', ({ box }) => {
    box(3, 1, 3, BLACK, [0, 1.6, 0]);
    box(5, 0.35, 5, N.blue, [0, 2.4, 0], [0, Math.PI / 4, 0]);
    box(0.2, 1.8, 0.2, N.yellow, [2.6, 1.6, 0]);
    box(0.5, 0.7, 0.5, N.yellow, [2.6, 0.7, 0]);
  }],
  paperless: ['fly', ({ box }) => {
    box(2.6, 0.12, 3.6, WHITE, [-1, 0.25, 0], [0, 0.35, 0.35]);
    box(2.6, 0.12, 3.6, WHITE, [1, 0.25, 0], [0, -0.35, -0.35]);
    box(0.3, 1, 3.4, N.orange, [0, 0, 0]);
  }],
  geoharvest: ['hop', ({ add, box }) => {
    add(new IcosahedronGeometry(1.7, 1), N.red, [0, 3.6, 0]);
    add(new ConeGeometry(1.2, 2.4, 8), N.red, [0, 1.5, 0], [Math.PI, 0, 0]);
    box(1, 1, 3.6, WHITE, [0, 3.7, 0], undefined, false);
  }],
  matrixii: ['beat', ({ box }) => {
    for (let i = 0; i < 7; i++) for (let j = 0; j <= (i * 3) % 5; j++) box(0.8, 0.7, 0.8, j ? '#0f8a3c' : N.green, [(i - 3) * 1.2, 4 - j * 0.9, (i % 2) - 0.5]);
  }],
  'perfect-shades': ['spin', ({ add, box }) => {
    box(0.4, 3.4, 0.4, BLACK, [0, 1.7, 0]);
    add(new ConeGeometry(4, 1.6, 4), N.yellow, [0, 4, 0]);
    add(new ConeGeometry(2.6, 1.2, 4), WHITE, [0, 5, 0], [0, 0.8, 0]);
  }],
  dekor: ['bob', ({ box }) => {
    box(5, 1, 2.2, N.red, [0, 1, 0]);
    box(5, 1.8, 0.7, N.red, [0, 2, -0.9]);
    for (const x of [-2.5, 2.5]) box(0.7, 1.7, 2.4, '#c21a1a', [x, 1.3, 0]);
    box(1.2, 1, 0.5, N.yellow, [-1.2, 1.9, -0.3], [0, 0, 0.3]);
  }],
  'hannah-morgan-homes': ['bob', ({ box, add }) => {
    box(3.4, 2.4, 3, WHITE, [0, 1.2, 0]);
    add(new ConeGeometry(3.1, 2, 4), N.blue, [0, 3.4, 0], [0, Math.PI / 4, 0]);
    box(0.9, 1.5, 3.2, BLACK, [0, 0.75, 0], undefined, false);
    box(0.6, 1.6, 0.6, N.red, [1.2, 3.8, 0]);
  }],
  // A crane that swings around.
  'prime-real-estate': ['spin', ({ box }) => {
    box(0.8, 5, 0.8, N.yellow, [0, 2.5, 0]);
    box(8, 0.6, 0.6, N.yellow, [1.8, 5.2, 0]);
    box(1.4, 1.2, 1, BLACK, [-2, 4.9, 0]);
    box(0.12, 2, 0.12, BLACK, [5, 4, 0]);
    box(1.4, 1, 1.4, N.blue, [5, 2.6, 0]);
  }],
  'stroke-prediction-model': ['beat', ({ box }) => {
    box(2.4, 2.4, 1.4, N.red, [0, 2.2, 0], [0, 0, Math.PI / 4]);
    for (const x of [-1, 1]) box(1.7, 1.7, 1.4, N.red, [x, 3.3, 0], [0, 0, Math.PI / 4]);
    box(5.6, 0.3, 1.7, WHITE, [0, 2.7, 0], undefined, false);
  }],
  uniformers: ['spin', ({ box }) => {
    box(2.8, 3.2, 1.2, '#22304a', [0, 2, 0]);
    for (const x of [-1.9, 1.9]) box(1, 2, 1.1, '#22304a', [x, 2.6, 0], [0, 0, x > 0 ? 0.35 : -0.35]);
    box(0.9, 1.3, 1.3, WHITE, [0, 3, 0], undefined, false);
    box(0.35, 1.7, 1.4, N.pink, [0, 2.7, 0], undefined, false);
  }],
  // The block from the main page.
  'abdullah-exe': ['hop', ({ box }) => {
    box(3.6, 3.6, 3.6, N.blue, [0, 2, 0]);
    for (const x of [-0.9, 0.9]) {
      box(0.9, 0.9, 3.8, BLACK, [x, 2.7, 0], undefined, false);
      box(0.35, 0.35, 4, WHITE, [x, 2.8, 0], undefined, false);
    }
    box(1.3, 1.4, 3.8, BLACK, [0, 0.95, 0], undefined, false);
  }],
  leadpulse: ['spin', ({ add, box }) => {
    box(0.5, 2, 0.5, BLACK, [0, 1, 0]);
    add(new CylinderGeometry(2.6, 0.8, 1.2, 10), WHITE, [0, 2.8, 0.4], [1, 0, 0]);
    box(0.3, 0.3, 2.4, N.red, [0, 3.7, 1.4], [-0.6, 0, 0]);
  }],
  'al-habibi-bakery': ['spin', ({ box, add }) => {
    add(new CylinderGeometry(2.6, 2.6, 1.2, 10), WOOD, [0, 0.7, 0]);
    add(new CylinderGeometry(2, 2, 1.1, 10), N.pink, [0, 1.9, 0]);
    add(new CylinderGeometry(1.3, 1.3, 1, 10), WHITE, [0, 3, 0]);
    box(0.3, 1.1, 0.3, N.yellow, [0, 4, 0]);
  }],
  'supercar-app': ['spin', ({ box, add }) => {
    add(new CylinderGeometry(3.6, 3.6, 0.5, 12), BLACK, [0, 0.3, 0]);
    box(2.2, 0.7, 4.8, N.orange, [0, 1.2, 0]);
    box(1.8, 0.6, 1.9, BLACK, [0, 1.8, -0.2]);
    box(2.4, 0.2, 0.6, N.orange, [0, 2, -2.2]);
    for (const x of [-1.1, 1.1]) for (const z of [-1.5, 1.5]) box(0.4, 0.9, 0.9, '#33304a', [x, 0.95, z]);
  }],
  'trivia-app': ['swing', ({ box }) => {
    box(0.9, 0.9, 0.9, BLACK, [0, 0.6, 0]);
    box(0.9, 1.4, 0.9, BLACK, [0, 2.1, 0]);
    box(2, 0.9, 0.9, BLACK, [0.6, 3, 0]);
    box(0.9, 1.6, 0.9, BLACK, [1.4, 4, 0]);
    box(3, 0.9, 0.9, BLACK, [0.2, 5, 0]);
    box(0.9, 1, 0.9, BLACK, [-1.2, 4.4, 0]);
  }],
  'dragons-knights': ['bob', ({ box, add }) => {
    box(1.8, 1.8, 3.4, '#1fa83a', [0, 2, 0]);
    box(1.5, 1.5, 2, N.green, [0, 3.7, 2]);
    box(1.2, 0.6, 1.2, N.red, [0, 3.2, 3], undefined, false);
    for (const x of [-0.5, 0.5]) {
      box(0.35, 0.35, 0.3, N.yellow, [x, 4.1, 3], undefined, false);
      add(new ConeGeometry(0.3, 1, 4), WHITE, [x, 4.9, 1.6]);
    }
    for (const x of [-2.6, 2.6]) box(3.6, 0.3, 2.2, N.purple, [x, 3.2, -0.2], [0, 0, x > 0 ? 0.5 : -0.5]);
    box(0.9, 0.9, 2.6, '#1fa83a', [0, 1.6, -2.8], [0.3, 0, 0]);
  }],
  // A door that goes nowhere.
  hallways: ['swing', ({ box }) => {
    for (const x of [-1.6, 1.6]) box(0.6, 5, 0.8, BLACK, [x, 2.5, 0]);
    box(3.8, 0.6, 0.8, BLACK, [0, 5.2, 0]);
    box(2.6, 4.7, 0.3, N.red, [0, 2.5, 0.8], [0, 0.6, 0]);
    box(0.4, 0.4, 0.8, N.yellow, [0.8, 2.4, 0.4]);
  }],
  bound: ['spin', ({ box }) => {
    for (let i = 0; i < 5; i++) {
      const turn = (i - 2) * 0.35;
      box(1.8, 2.8, 0.16, [N.red, WHITE, N.purple, WHITE, N.blue][i]!, [-Math.sin(turn) * -2.6, 1.2 + Math.cos(turn) * 2, i * 0.22 - 0.5], [0, 0, -turn]);
    }
  }],
  'creative-coding': ['spin', ({ box }) => {
    for (let i = 0; i < 14; i++) {
      const angle = i * 0.75;
      const size = 1.5 - i * 0.07;
      box(size, size, size, Object.values(N)[i % 7]!, [Math.sin(angle) * (3 - i * 0.16), 0.8 + i * 0.36, Math.cos(angle) * (3 - i * 0.16)], [angle, angle, 0]);
    }
  }],
  'arduino-projects': ['bob', ({ box }) => {
    box(6, 0.5, 4.2, '#0e7490', [0, 1, 0]);
    box(2, 0.6, 1.4, BLACK, [0.4, 1.5, 0]);
    box(1.4, 1, 1.4, '#c9ccd8', [-2.6, 1.6, 1]);
    for (let i = 0; i < 8; i++) box(0.4, 0.7, 0.4, BLACK, [-1.6 + i * 0.6, 1.5, -1.7], undefined, false);
    box(0.5, 0.9, 0.5, N.red, [2.4, 1.7, 1.2]);
    box(0.5, 0.9, 0.5, N.green, [1.5, 1.7, 1.2]);
  }],
}; // prettier-ignore

const MOTIONS: Record<Motion, (thing: Object3D, time: number, awake: number) => void> = {
  spin: (thing, time) => (thing.rotation.y = time * 1.3),
  bob(thing, time, awake) {
    thing.position.y = awake * (0.5 + Math.sin(time * 2.6) * 0.5);
    thing.rotation.y = Math.sin(time * 1.3) * 0.5;
  },
  beat: (thing, time, awake) =>
    thing.scale.setScalar(1 + awake * Math.max(0, Math.sin(time * 6)) ** 4 * 0.22),
  hop(thing, time, awake) {
    const up = Math.abs(Math.sin(time * 3.4)) * awake;
    thing.position.y = up * 2;
    thing.scale.set(1.1 - up * 0.1, 0.88 + up * 0.14, 1.1 - up * 0.1);
    thing.rotation.y = time * 0.8;
  },
  swing: (thing, time, awake) => (thing.rotation.z = Math.sin(time * 2.2) * 0.2 * awake),
  fly(thing, time, awake) {
    thing.position.set(
      Math.sin(time) * 5 * awake,
      2 + awake * 1.6 + Math.sin(time * 2) * 0.5,
      Math.cos(time) * 5 * awake,
    );
    thing.rotation.set(0, time + Math.PI / 2, -0.35 * awake);
  },
};

/** Two bright bands around the screens. */
function neonFrame(place: Place) {
  const { size, color } = place;
  const wide = size * 2 + 0.7;
  const { y: middle, tall } = screenOf(place);
  const bands = [middle + tall / 2 + 0.15, middle - tall / 2 - 0.2].map((y) =>
    new BoxGeometry(wide, 0.35, wide).translate(0, y, 0),
  );
  const frame = new Mesh(mergeGeometries(bands), new MeshBasicMaterial({ color: N[color] }));
  return { frame, base: new Color(N[color]) };
}

/** The moving parts on the walls, for each kind of building. */
function makeExtras(outline: Material, place: Place): { group: Group; move: Move } | undefined {
  const { size, height, shape, hall } = place;
  const { y, tall } = screenOf(place);
  const base = hall ? HALL + 0.5 : 3.6;
  // Without a picture the whole wall is free.
  const top = place.image ? y - tall / 2 : height;
  const group = new Group();
  /** One of these for every wall. */
  const each = (build: (kit: Kit) => void, place: (thing: Group) => void) =>
    [0, 1, 2, 3].map((i) => {
      const thing = model(outline, build);
      place(thing);
      const wall = new Group().add(thing);
      wall.rotation.y = (i * Math.PI) / 2;
      group.add(wall);
      return thing;
    });
  if (shape === 'games') {
    const sticks = each(
      ({ box, add }) => {
        box(0.35, 1.5, 0.35, WHITE, [0, 0.75, 0]);
        add(new IcosahedronGeometry(0.6, 1), N.red, [0, 1.8, 0]);
      },
      (stick) => stick.position.set(-size * 0.45, base + 0.7, size + 0.75),
    );
    return {
      group,
      move: (time) =>
        sticks.forEach((s, i) =>
          s.rotation.set(Math.sin(time * 1.7 + i) * 0.3, 0, Math.sin(time * 2.3 + i) * 0.45),
        ),
    };
  }
  if (shape === 'hardware') {
    const r = Math.min(size * 0.38, (top - base - 1) / 2.4);
    const gears = [-1, 1].flatMap((side) =>
      each(
        ({ box, add }) => {
          add(
            new CylinderGeometry(r * 0.8, r * 0.8, 0.4, 12),
            side < 0 ? N.yellow : WHITE,
            [0, 0, 0],
            [Math.PI / 2, 0, 0],
          );
          for (let i = 0; i < 4; i++)
            box(r * 2.1, r * 0.4, 0.36, side < 0 ? N.yellow : WHITE, [0, 0, 0], [0, 0, (i * Math.PI) / 4]);
          add(new CylinderGeometry(r * 0.3, r * 0.3, 0.6, 8), BLACK, [0, 0, 0], [Math.PI / 2, 0, 0], false);
        },
        (gear) => gear.position.set(side * size * 0.45, (base + top) / 2 - 0.2, size + 0.35),
      ),
    );
    const puffs = [0, 1, 2, 3].map(() => {
      const puff = model(outline, ({ add }) => add(new IcosahedronGeometry(0.9, 1), WHITE, [0, 0, 0]));
      group.add(puff);
      return puff;
    });
    return {
      group,
      move(time) {
        gears.forEach((gear, i) => (gear.rotation.z = (i < 4 ? time : -time) * 0.9));
        puffs.forEach((puff, i) => {
          const age = (time * 0.22 + i / 4) % 1;
          const side = i % 2 ? 1 : -1;
          puff.position.set(side * (size - 0.7) + age * 2, height + 5.2 + side + age * 6, 0.7 - size);
          puff.scale.setScalar(0.01 + Math.sin(Math.min(1, age * 1.15) * Math.PI) * 1.1);
        });
      },
    };
  }
  if (shape === 'ai') {
    // A ring of light that reads the tower from top to bottom.
    const ring = model(outline, ({ box }) => box(size * 2 + 0.8, 0.35, size * 2 + 0.8, N.green, [0, 0, 0]));
    group.add(ring);
    return {
      group,
      move: (time) => (ring.position.y = base + 0.6 + ((Math.sin(time * 1.2) + 1) / 2) * (top - base - 1)),
    };
  }
  if (shape === 'mobile') {
    // One new message.
    const badge = model(outline, ({ add, box }) => {
      add(new IcosahedronGeometry(1.2, 2), N.red, [0, 0, 0]);
      for (const turn of [0, Math.PI / 2]) box(0.35, 1.2, 2.5, WHITE, [0, 0, 0], [0, turn, 0], false);
    });
    badge.position.set(size, height + 0.4, size);
    group.add(badge);
    return {
      group,
      move: (time, awake) => badge.scale.setScalar(1 + awake * Math.max(0, Math.sin(time * 4)) ** 6 * 0.35),
    };
  }
  return undefined;
}

/** A speech bubble that always faces the visitor. */
function makeBubble() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const pen = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(new SpriteMaterial({ map: texture, fog: false }));
  sprite.center.set(0.5, 0);
  sprite.visible = false;
  return {
    sprite,
    write(text: string) {
      pen.clearRect(0, 0, 512, 160);
      let size = 50;
      do pen.font = `800 ${size--}px "Space Grotesk Variable", sans-serif`;
      while (pen.measureText(text).width > 440);
      const wide = pen.measureText(text).width + 52;
      const left = (512 - wide) / 2;
      pen.lineWidth = 8;
      pen.strokeStyle = BLACK;
      pen.fillStyle = WHITE;
      pen.beginPath();
      pen.moveTo(left, 8);
      pen.lineTo(left + wide, 8);
      pen.lineTo(left + wide, 108);
      pen.lineTo(282, 108);
      pen.lineTo(256, 150);
      pen.lineTo(238, 108);
      pen.lineTo(left, 108);
      pen.closePath();
      pen.fill();
      pen.stroke();
      pen.fillStyle = BLACK;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(text, 256, 61);
      texture.needsUpdate = true;
    },
  };
}

/** What a greeter does at one moment. `arms` go from 0 to 1. */
interface Pose {
  arms: [number, number];
  /** Reaching towards the visitor instead of up. */
  reach: number;
  elbow: number;
  twist: number;
  lift: number;
  /** From 0 to 1: how far the eyes sink behind the edge of the roof. */
  hide: number;
  speed: number;
}
const pose = (more: Partial<Pose>): Pose => ({ arms: [0, 0], reach: 0, elbow: 0, twist: 0, lift: 0, hide: 0, speed: 7.5, ...more }); // prettier-ignore

/** `waving` is the arm on the visitor's side, `age` the seconds since the hello. */
const STYLES: Record<Style, (time: number, age: number, waving: number) => Pose> = {
  wave: (_time, _age, waving) => pose({ arms: [Number(waving === 0), Number(waving === 1)] }),
  cheer: (time) => pose({ arms: [1, 1], lift: Math.max(0, Math.sin(time * 7)) * 0.35 }),
  dance(time) {
    const beat = Math.sin(time * 4.2);
    return pose({ arms: [Number(beat > 0), Number(beat <= 0)], twist: beat * 0.09, speed: 4.2 });
  },
  point: (time) => pose({ arms: [1, 1], reach: 1, elbow: Math.sin(time * 6) * 0.3 }),
  // Looks, gets scared, looks again, and then waves a little.
  shy: (_time, age, waving) =>
    age < 3.2
      ? pose({ hide: Math.sin(age * 3.9) > 0.1 ? 0 : 1 })
      : pose({ arms: [waving ? 0 : 0.7, waving ? 0.7 : 0], speed: 11 }),
  flex: (time) => pose({ arms: [0.85, 0.85], elbow: 0.75 + Math.max(0, Math.sin(time * 5)) * 0.5, speed: 0 }),
  // Moves in steps, like a servo.
  robot(time) {
    const step = Math.floor(time * 2.4) % 4;
    return pose({
      arms: [Number(step < 2), Number(step === 1 || step === 2)],
      twist: [0, 0.08, 0, -0.08][step]!,
      speed: 0,
      elbow: 0.4,
    });
  },
  jump(time) {
    const up = Math.abs(Math.sin(time * 4.4));
    return pose({ arms: [up, up], lift: up * 1.3 });
  },
  spin: (_time, age, waving) => {
    const t = Math.min(1, age / 1.3);
    return pose({
      arms: age < 1.5 ? [1, 1] : [Number(waving === 0), Number(waving === 1)],
      twist: t < 1 ? (1 - (1 - t) ** 3) * Math.PI * 2 : 0,
    });
  },
};

const HELLO = 13; // Metres from the wall where a building says hello.

/** Two arms, and eyes that peek over the edge of the roof. */
function makeGreeter(scene: Scene, outline: Material, { x, z, size, height, color, landmark, hall }: Place) {
  const body = new Group();
  body.position.set(x, 0, z);
  const arms = [-1, 1].map((side) => {
    const round = (r: number) => new IcosahedronGeometry(r, 2);
    const sleeve = (r: number, length: number) => new CylinderGeometry(r, r, length, 10);
    // A black collar on the wall and a round shoulder, so the arm never cuts into the building.
    const shoulder = model(outline, ({ add }) => {
      add(new CylinderGeometry(1.25, 1.4, 0.5, 12), BLACK, [side * -0.75, 0, 0], [0, 0, Math.PI / 2]);
      add(round(1), N[color], [0, 0, 0]);
    });
    const upper = model(outline, ({ add }) => {
      add(sleeve(0.62, 2.4), N[color], [0, -1.3, 0]);
      add(round(0.7), N[color], [0, -2.6, 0]);
    });
    const lower = model(outline, ({ add }) => {
      add(sleeve(0.55, 1.9), N[color], [0, -1, 0]);
      add(sleeve(0.8, 0.5), WHITE, [0, -2, 0]);
    });
    const hand = model(outline, ({ box, add }) => {
      add(round(0.95).scale(1, 1, 0.65), WHITE, [0, -0.7, 0]);
      for (const f of [-0.6, 0, 0.6]) {
        box(0.44, 1.1, 0.5, WHITE, [f * 1.1, -1.75 + Math.abs(f) * 0.3, 0], [0, 0, f * 0.35]);
      }
      box(0.44, 0.95, 0.5, WHITE, [side * -1.05, -0.65, 0], [0, 0, side * -0.9]);
    });
    lower.position.y = -2.6;
    hand.position.y = -2.2;
    lower.add(hand);
    upper.add(lower);
    const arm = new Group().add(shoulder, upper);
    arm.position.set(side * (size + 1), Math.min(height * 0.6, 9), size * 0.35);
    body.add(arm);
    return { arm, upper, lower, hand };
  });
  const face = new Group();
  face.scale.setScalar(1.25);
  body.add(face);
  const eyes = landmark
    ? []
    : [-1.25, 1.25].map((side) => {
        const white = model(outline, ({ box }) => box(2, 2.4, 0.6, WHITE, [0, 0, 0]));
        const pupil = model(outline, ({ box }) => box(0.9, 1.1, 0.2, BLACK, [0, 0, 0], undefined, false));
        pupil.position.z = 0.35;
        const eye = new Group().add(white, pupil);
        eye.position.x = side;
        face.add(eye);
        return { eye, pupil };
      });
  const bubble = makeBubble();
  // Over the door, on the side of the visitor.
  bubble.sprite.position.set(0, hall ? 7.2 : 4.4, size + 2.4);
  body.add(bubble.sprite);
  scene.add(body);
  let facing = 0;
  /** How far each arm is up. They swing past the end and settle, like a real wave. */
  const raised = [0, 0];
  const rising = [0, 0];
  let hidden = 0;
  let last = 0;

  const draw = (
    time: number,
    shown: number,
    stretch: number,
    car: Target,
    calm: boolean,
    age: number,
    eye: Target,
    act: (waving: number) => Pose,
  ) => {
    body.visible = shown > 0.02;
    if (!body.visible) return pose({});
    const [dx, dz] = [car.x - x, car.z - z];
    // The arms belong to the side of the building where the car is.
    const side = (Math.round(Math.atan2(dx, dz) / (Math.PI / 2)) * Math.PI) / 2;
    const turn = side - facing;
    facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * (calm ? 1 : 0.12);
    body.scale.y = stretch;
    // Waves with the arm on the car's side. The other one would be behind a corner.
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    const waving = dx * cos - dz * sin < 0 ? 0 : 1;
    const now = act(waving);
    body.rotation.y = facing + now.twist;
    body.position.y = now.lift;
    const said = calm ? 1 : Math.min(1, age * 5) * Math.min(1, Math.max(0, 3.6 - age) * 5);
    // The building behind the visitor would speak right into the camera.
    const reach = bubble.sprite.position.z;
    const near = Math.hypot(x + sin * reach - eye.x, z + cos * reach - eye.z);
    bubble.sprite.visible = said > 0.01 && near > 11;
    bubble.sprite.scale.set(9.6 * said, 3 * said, 1);
    const dt = Math.min(0.05, Math.max(0, time - last));
    last = time;
    arms.forEach(({ arm, upper, lower, hand }, i) => {
      const goal = now.arms[i]!;
      if (calm) raised[i] = goal;
      else {
        rising[i]! += ((goal - raised[i]!) * 85 - rising[i]! * 9) * dt;
        raised[i]! += rising[i]! * dt;
      }
      const up = raised[i]!;
      const way = i ? 1 : -1;
      const beat = calm ? 0 : Math.sin(time * now.speed);
      const late = calm || !now.speed ? 0 : Math.sin(time * now.speed - 0.9);
      const idle = calm ? 0 : Math.sin(time * 2.4);
      // The shoulder lifts, the elbow waves, and the hand follows a little later.
      const high = up * (1 - now.reach);
      upper.rotation.z = way * (0.3 + idle * 0.05 + high * (1.55 + beat * 0.07) - up * now.reach * 0.55);
      upper.rotation.x = -up * now.reach * (1.15 + now.elbow * 0.4);
      lower.rotation.z = way * (-0.2 + idle * 0.06 + high * (0.95 + now.elbow + beat * 0.5));
      hand.rotation.z = way * up * late * 0.4;
      arm.scale.setScalar(shown);
    });
    // The eyes slide along the edge of the roof and always look at the car.
    const edge = (size - 0.5) / Math.max(1, Math.abs(dx), Math.abs(dz));
    face.position.set((dx * cos - dz * sin) * edge, 0, (dx * sin + dz * cos) * edge);
    face.rotation.y = Math.atan2(dx, dz) - facing;
    hidden += (now.hide - hidden) * (calm ? 1 : 0.2);
    face.position.y = height + 0.6 + 1.6 - (1 - shown) * 4 - hidden * 3.4;
    const blink = !calm && time % 3.4 < 0.13 ? 0.1 : 1;
    for (const { eye, pupil } of eyes) {
      eye.scale.y = blink;
      pupil.position.x = calm ? 0 : Math.sin(time * 0.9) * 0.18;
      pupil.position.y = -0.5;
    }
    return now;
  };
  return { draw, say: bubble.write };
}

export function makeBuildings(
  scene: Scene,
  outline: Material,
  places: Place[],
  /** Makes the walls of a building taller or shorter, turns them, or takes them off the ground. */
  moveWalls: (place: Place, by: number, twist: number, lift: number) => void,
) {
  const greeters = places.map((place, i) => ({
    place,
    greeter: undefined as ReturnType<typeof makeGreeter> | undefined,
    style: styleOf(place.id),
    /** How often it said hello. */
    visits: 0,
    /** Seconds of jumping left after a click. */
    poked: 0,
    shown: 0,
    /** Seconds since the car came close. */
    age: 9,
    close: false,
    time: i,
  }));
  const pieces = places.flatMap((place, i) => {
    if (place.landmark) return [];
    const show = SHOWROOMS[place.id];
    let group: Group;
    let move: Move;
    if (show) ({ group, move } = show(outline, place));
    else {
      const [motion, build] = TOPPERS[place.id] ?? [
        'spin',
        (kit: Kit) => kit.box(3, 3, 3, N[place.color], [0, 2, 0]),
      ];
      const thing = model(outline, build);
      group = new Group().add(thing);
      move = (time, awake) => MOTIONS[motion](thing, time, awake);
    }
    group.position.set(place.x, place.height + 0.6, place.z);
    scene.add(group);
    const neon = place.image ? neonFrame(place) : undefined;
    if (neon) {
      neon.frame.position.set(place.x, 0, place.z);
      scene.add(neon.frame);
    }
    const extras = makeExtras(outline, place);
    if (extras) {
      extras.group.position.set(place.x, 0, place.z);
      scene.add(extras.group);
    }
    const start = { x: place.x, y: 0, z: place.z + 40 };
    move(i, 0, start);
    extras?.move(i, 0, start);
    return [{ place, group, move, extras, neon, awake: 0, time: i }];
  });

  type Greeter = (typeof greeters)[number];
  function greet(g: Greeter) {
    g.greeter ??= makeGreeter(scene, outline, g.place);
    g.greeter.say(lineOf(g.place.id, g.visits++));
    g.age = 0;
  }

  return {
    /** A visitor clicked on a building. */
    poke(place: Place) {
      const g = greeters.find((one) => one.place === place)!;
      greet(g);
      g.poked = 0.72;
    },
    /** `calm` shows every piece finished and still. `onHello` runs when a building starts to wave. */
    update(dt: number, car: Target, calm: boolean, onHello: (index: number) => void, eye: Target) {
      greeters.forEach((g, i) => {
        const { place } = g;
        const gap = Math.max(Math.abs(car.x - place.x), Math.abs(car.z - place.z)) - place.size;
        // A little further to leave than to arrive, or it would flicker on the border.
        const close = gap < HELLO + (g.close ? 3 : 0) && car.y < 30;
        if (close && !g.close) {
          greet(g);
          onHello(i);
        }
        g.close = close;
        if (!close && g.shown === 0) return;
        g.shown += (Number(close) - g.shown) * (calm ? 1 : 1 - Math.exp(-dt * 6));
        if (!close && g.shown < 0.01) g.shown = 0;
        g.time += dt;
        g.age += dt;
        // A happy bounce at first, then slow breathing.
        const bounce = Math.exp(-g.age * 2.6) * Math.sin(g.age * 13) * 0.09;
        const by = calm ? 1 : 1 + (bounce + Math.sin(g.time * 3) * 0.012) * g.shown;
        g.poked = Math.max(0, g.poked - dt);
        // Lively at first, then calm, and careful when the car stands close to the wall or inside.
        const energy = calm ? 0 : g.shown * (0.25 + 0.75 * Math.min(1, Math.exp(4 - g.age)));
        const room = Math.max(0, Math.min(1, (gap - 1.2) / 1.5));
        const now = g.greeter!.draw(g.time, g.shown, by, car, calm, g.age, eye, (waving) => {
          const p = STYLES[g.style](g.time, g.age, waving);
          if (g.poked) p.lift = Math.sin((1 - g.poked / 0.72) * Math.PI) * 2.2;
          const whole = g.style === 'spin';
          p.twist *= whole ? Number(gap > 5 && !calm) : energy * room;
          p.lift *= (g.poked ? 1 : energy) * Number(gap > 0);
          return p;
        });
        moveWalls(place, by, now.twist, now.lift);
        const piece = pieces.find((p) => p.place === place);
        if (!piece) return;
        piece.group.position.y = (place.height + 0.6) * by + now.lift;
        piece.group.rotation.y = now.twist;
        for (const part of [piece.neon?.frame, piece.extras?.group]) {
          if (!part) continue;
          part.scale.y = by;
          part.position.y = now.lift;
          part.rotation.y = now.twist;
        }
      });
      for (const piece of pieces) {
        const { place, neon } = piece;
        const near = Math.hypot(place.x - car.x, place.z - car.z) < WAKE;
        if (!near && piece.awake < 0.004) continue;
        piece.awake += (Number(near) - piece.awake) * (calm ? 1 : 1 - Math.exp(-dt * 2.5));
        if (!calm) piece.time += dt * piece.awake;
        piece.move(piece.time, piece.awake, car);
        piece.extras?.move(piece.time, piece.awake, car);
        const blink = calm ? 0 : Math.max(0, Math.sin(piece.time * 7)) * piece.awake * 0.6;
        neon?.frame.material.color.copy(neon.base).lerp(LIGHT, blink);
      }
    },
  };
}
const LIGHT = new Color('#ffffff');
