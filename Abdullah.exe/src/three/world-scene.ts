import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  type Material,
  type Scene,
} from 'three';
import {
  BENDS,
  EDGE,
  HEIGHTS,
  HILL,
  LIGHTHOUSE,
  LOOPS,
  NEON_WORLD as N,
  SEA,
  TILE,
  TILES,
  TOWN,
  WINDMILL,
  chance,
  covered,
  inCut,
  tileSurface,
  type Surface,
} from '../data/world';
import { makeKit } from './kit';

const GROUND: Record<'light' | 'dark', Record<Surface | 'sea' | 'tunnel', string>> = {
  light: {
    road: '#3c3c3c',
    concrete: '#c9c5b8',
    grass: '#58d667',
    gravel: '#c98f55',
    sand: '#ffe39a',
    water: '#e8c777',
    pitch: '#2fae4e',
    sea: '#3ba7f6',
    tunnel: '#2b2b2b',
  },
  dark: {
    road: '#33304a',
    concrete: '#5d5780',
    grass: '#257a4a',
    gravel: '#7d5639',
    sand: '#b3925c',
    water: '#6f5a3c',
    pitch: '#1c6b3c',
    sea: '#2447a8',
    tunnel: '#1e1b2e',
  },
};

/** The ground outside the city, the sea, the loop, and the things that turn in the wind. */
export function makeWorld(scene: Scene, outline: Material) {
  const points: number[] = [];
  const kinds: (Surface | 'tunnel')[] = [];
  const tints: number[] = [];
  const height = (row: number, col: number) => HEIGHTS[row * (TILES + 1) + col]!;
  function tile(row: number, col: number, kind: Surface | 'tunnel', flat: boolean) {
    const [x, z] = [col * TILE - EDGE, row * TILE - EDGE];
    const y = (r: number, c: number) => (flat ? 0 : height(row + r, col + c));
    const a = [x, y(0, 0), z];
    const b = [x + TILE, y(0, 1), z];
    const c = [x, y(1, 0), z + TILE];
    const d = [x + TILE, y(1, 1), z + TILE];
    // Split along the same corner as terrainAt, or wheels would sink into the ground.
    points.push(...a, ...d, ...b, ...a, ...c, ...d);
    kinds.push(kind);
    const plain = kind === 'road' || kind === 'tunnel';
    tints.push(plain ? 0 : (chance(row * 131 + col) - 0.5) * 0.05 + ((row + col) % 2 ? 0.012 : -0.012));
  }
  for (let row = 0; row < TILES; row++) {
    for (let col = 0; col < TILES; col++) {
      const x = (col + 0.5) * TILE - EDGE;
      const z = (row + 0.5) * TILE - EDGE;
      if (Math.max(Math.abs(x), Math.abs(z)) < TOWN) continue;
      if (!inCut(x, z)) tile(row, col, tileSurface(x, z), false);
      else {
        const roofed = covered(z);
        tile(row, col, roofed ? 'tunnel' : 'road', true);
        if (roofed) tile(row, col, 'grass', false);
      }
    }
  }
  for (const { x, z, dx, dz, r, kind } of BENDS) {
    const parts = 16;
    const lap = 0.6; // Runs on over the ground next to it, or a thin line would show between the two.
    const at = (i: number) => {
      const angle = (i / parts) * (Math.PI / 2);
      return [x + dx * r * (1 - Math.cos(angle)), 0.03, z + dz * r * (1 - Math.sin(angle))];
    };
    const edge = Array.from({ length: parts + 1 }, (_, i) => at(i));
    edge.unshift([x - dx * lap, 0.03, z + dz * r]);
    edge.push([x + dx * r, 0.03, z - dz * lap]);
    const tip = [x - dx * lap, 0.03, z - dz * lap];
    for (let i = 1; i < edge.length; i++) {
      const [a, b] = dx * dz > 0 ? [edge[i - 1]!, edge[i]!] : [edge[i]!, edge[i - 1]!];
      // Two triangles for every piece of ground, so the second one here is empty.
      points.push(...tip, ...a, ...b, ...tip, ...tip, ...tip);
      kinds.push(kind);
      tints.push(0);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  const paint = new BufferAttribute(new Float32Array(points.length), 3);
  shape.setAttribute('color', paint);
  shape.computeVertexNormals();
  const ground = new Mesh(shape, new MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true;

  const town = new Mesh(new PlaneGeometry(TOWN * 2, TOWN * 2), new MeshLambertMaterial());
  town.rotation.x = -Math.PI / 2;
  town.receiveShadow = true;

  const sea = new Mesh(new PlaneGeometry(1400, 1400), new MeshLambertMaterial());
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA;
  const waves = makeKit();
  for (let i = 0; i < 70; i++) {
    const z = -EDGE + chance(i + 300) * 78;
    waves.box(
      3 + chance(i) * 5,
      0.1,
      0.5,
      '#fffdf5',
      [(chance(i + 200) * 2 - 1) * EDGE, 0, z],
      undefined,
      false,
    );
  }
  const foam = waves.build(outline);
  scene.add(ground, town, sea, foam);

  const loops = makeKit(0.12);
  for (const { x, z, radius, shift } of LOOPS) {
    const parts = 30;
    for (let i = 0; i < parts; i++) {
      const angle = ((i + 0.5) / parts) * Math.PI * 2;
      const out = radius + 0.35;
      const at: [number, number, number] = [
        x - (shift * angle) / (Math.PI * 2),
        radius - Math.cos(angle) * out,
        z + Math.sin(angle) * out,
      ];
      loops.box(7, 0.5, (Math.PI * 2 * radius) / parts + 0.25, i % 2 ? N.pink : N.yellow, at, [-angle, 0, 0]);
    }
  }
  scene.add(loops.build(outline));

  const blades = makeKit(0.1);
  for (let i = 0; i < 4; i++) {
    const turn = (i * Math.PI) / 2;
    const at: [number, number, number] = [0, Math.cos(turn) * 4.6, Math.sin(turn) * 4.6];
    blades.box(0.3, 7.6, 1.7, i % 2 ? N.pink : N.yellow, at, [turn, 0, 0]);
  }
  blades.box(1.2, 1.2, 1.2, '#121212', [0, 0, 0]);
  const windmill = blades.build(outline);
  windmill.position.set(WINDMILL.x + 2.4, WINDMILL.y, WINDMILL.z);

  const beamLook = new MeshBasicMaterial({
    color: N.yellow,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const beam = new Group();
  for (const side of [-1, 1]) {
    const ray = new Mesh(new BoxGeometry(46, 1.2, 1.2), beamLook);
    ray.position.x = side * 24;
    beam.add(ray);
  }
  beam.position.set(LIGHTHOUSE.x, LIGHTHOUSE.y, LIGHTHOUSE.z);

  const flag = makeKit(0.1);
  flag.box(5.4, 3.4, 0.3, N.pink, [2.8, 0, 0]);
  const banner = flag.build(outline);
  banner.position.set(HILL.x, HILL.top + 9, HILL.z + 6);
  scene.add(windmill, beam, banner);

  return {
    update(time: number) {
      windmill.rotation.x = time * 0.8;
      beam.rotation.y = time * 0.7;
      banner.rotation.y = Math.sin(time * 1.6) * 0.35;
      foam.position.set(Math.sin(time * 0.4) * 3, SEA + 0.04 + Math.sin(time * 1.3) * 0.06, 0);
    },
    /** Night has its own colours, because dark versions of the day's look muddy. */
    paint(dark: boolean) {
      const colors = GROUND[dark ? 'dark' : 'light'];
      const mix = new Color();
      kinds.forEach((kind, i) => {
        mix.set(colors[kind]).offsetHSL(0, 0, tints[i]!);
        for (let n = 0; n < 6; n++) paint.setXYZ(i * 6 + n, mix.r, mix.g, mix.b);
      });
      paint.needsUpdate = true;
      town.material.color.set(colors.road);
      sea.material.color.set(colors.sea);
    },
  };
}
