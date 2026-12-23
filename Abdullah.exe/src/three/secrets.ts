import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  type Material,
  type Scene,
} from 'three';
import { COINS, touching } from '../data/secrets';
import { SKY_DECK, UFO } from '../data/world';
import type { Car } from '../lib/car';
import { reduceMotion } from '../lib/motion';
import { play } from '../ui/sound';
import { makeKit } from './kit';
import { copies } from './life-models';

const STORE = 'city-coins';
const LIFT_TIME = 4;

function readCoins() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    return new Set(
      Array.isArray(saved) ? saved.filter((i): i is number => Number.isInteger(i) && i in COINS) : [],
    );
  } catch {
    return new Set<number>(); // Blocked or damaged storage only costs the visitor their coins.
  }
}

export function makeSecrets(
  scene: Scene,
  outline: Material,
  onCoin: (count: number, coin: { x: number; y: number; z: number }) => void,
) {
  const taken = readCoins();
  const coin = makeKit(0.08);
  coin.add(new CylinderGeometry(0.95, 0.95, 0.3, 10), '#ffc400', [0, 0, 0], [Math.PI / 2, 0, 0]);
  coin.box(0.35, 0.9, 0.4, '#fff3a0', [0, 0, 0], undefined, false);
  const draw = copies(scene, coin.build(outline), COINS.length);

  const saucer = makeKit(0.14);
  saucer.add(new CylinderGeometry(3, 6, 1.3, 12), '#8b879b', [0, 0, 0]);
  saucer.add(new CylinderGeometry(6, 3.4, 1, 12), '#d7dbe8', [0, -1.1, 0]);
  saucer.add(new CylinderGeometry(1.4, 2.6, 1.7, 8), '#33ff57', [0, 1.4, 0]);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    saucer.box(0.8, 0.8, 0.8, i % 2 ? '#ff70a6' : '#fbff48', [
      Math.sin(angle) * 5.4,
      -0.6,
      Math.cos(angle) * 5.4,
    ]);
  }
  const ufo = saucer.build(outline);
  const beam = new Mesh(
    new CylinderGeometry(1.6, UFO.reach, UFO.y, 12, 1, true).translate(0, -UFO.y / 2 - 1, 0),
    new MeshBasicMaterial({
      color: '#33ff57',
      transparent: true,
      opacity: 0.4,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  ufo.add(beam);
  ufo.visible = false;
  scene.add(ufo);

  const pose = new Object3D();
  let lift: { time: number; x: number; y: number; z: number } | undefined;

  return {
    taken,
    get lifting() {
      return lift !== undefined;
    },
    /** Moves the car while the UFO has it. False when it does not. */
    carry(car: Car, dt: number) {
      if (!lift) return false;
      lift.time += dt / LIFT_TIME;
      const t = Math.min(1, lift.time);
      // First up into the light, then over the city, then down on the deck.
      const over = Math.max(0, Math.min(1, (t - 0.25) / 0.6));
      const glide = over * over * (3 - 2 * over);
      car.x = lift.x + (SKY_DECK.x - lift.x) * glide;
      car.z = lift.z + (SKY_DECK.z - lift.z) * glide;
      const top = SKY_DECK.top + 6;
      const rise = Math.min(1, t / 0.6);
      car.y =
        t > 0.85 ? top - ((t - 0.85) / 0.15) * 6 : lift.y + (top - lift.y) * rise * rise * (3 - 2 * rise);
      Object.assign(car, {
        vx: 0,
        vz: 0,
        vy: 0,
        grounded: false,
        air: 0,
        heading: car.heading + (reduceMotion ? 0 : dt * 2),
      });
      if (t >= 1) lift = undefined;
      return true;
    },
    update(time: number, night: boolean, car: Car) {
      COINS.forEach((c, i) => {
        pose.position.set(c.x, c.y + Math.sin(time * 2 + i) * 0.15, c.z);
        pose.rotation.set(0, time * 2.4 + i, 0);
        pose.scale.setScalar(taken.has(i) ? 0 : 1);
        draw(i, pose);
      });
      for (const i of touching(car, taken)) {
        taken.add(i);
        play('coin');
        try {
          localStorage.setItem(STORE, JSON.stringify([...taken]));
        } catch (error) {
          console.warn('Your coins could not be saved:', error);
        }
        onCoin(taken.size, COINS[i]!);
      }

      ufo.visible = night || lift !== undefined;
      if (lift) ufo.position.set(car.x, car.y + 9, car.z);
      else ufo.position.set(UFO.x + Math.sin(time * 0.7) * 0.8, UFO.y + Math.sin(time * 1.6) * 0.5, UFO.z);
      ufo.rotation.y = time * 1.4;
      const under = Math.hypot(car.x - UFO.x, car.z - UFO.z) < UFO.reach && car.y < 6;
      if (night && !lift && under && !car.loop) {
        lift = { time: 0, x: car.x, y: car.y, z: car.z };
        play('ufo');
        return true;
      }
      return false;
    },
  };
}

/** The reward for finding everything: the same car, in gold. */
export function goldPlate(car: Object3D) {
  car.traverse((part) => {
    if (!(part instanceof Mesh) || !(part.material instanceof MeshLambertMaterial)) return;
    part.material = part.material.clone();
    (part.material as MeshLambertMaterial).color = new Color('#ffcc33');
    (part.material as MeshLambertMaterial).emissive = new Color('#4a2c00');
  });
}
