/** A pretend gearbox. It only decides what the engine sounds like, the physics do not know about it. */

/** The speed where each gear runs out. */
const TOPS = [11, 19, 27, 36, 64];
const SHIFT_TIME = 0.16;
/** A new gear starts at this share of the revs, so the pitch drops on every change. */
const LOW = 0.38;

export interface Gearbox {
  gear: number;
  /** 0 is idling, 1 is the limit. */
  revs: number;
  /** Seconds left of the gear change. The engine goes quiet for that long. */
  shifting: number;
  /** How hard the turbo blows, from 0 to 1. It comes in late, like the real ones. */
  turbo: number;
}

export const makeGearbox = (): Gearbox => ({ gear: 0, revs: 0, shifting: 0, turbo: 0 });

export interface EngineState {
  speed: number;
  throttle: number;
  /** Wheels in the air or sliding spin faster than the car moves. */
  loose: boolean;
}

/** Moves the gearbox on. Returns true at the moment a loaded turbo lets go of its air. */
export function stepGearbox(box: Gearbox, { speed, throttle, loose }: EngineState, dt: number) {
  const pushing = throttle > 0;
  const floor = box.gear ? TOPS[box.gear - 1]! * 0.62 : 0;
  box.shifting = Math.max(0, box.shifting - dt);
  const share = Math.min(1, speed / TOPS[box.gear]!);
  if (!box.shifting && !loose) {
    if (share > 0.96 && box.gear < TOPS.length - 1) {
      box.gear++;
      box.shifting = SHIFT_TIME;
    } else if (box.gear && speed < floor) {
      box.gear--;
      box.shifting = SHIFT_TIME;
    }
  }
  const low = box.gear ? LOW : 0;
  const start = box.gear ? floor : 0;
  let goal = low + (1 - low) * Math.max(0, Math.min(1, (speed - start) / (TOPS[box.gear]! - start)));
  if (loose && pushing) goal = Math.min(1, goal + 0.25);
  if (speed < 2 && pushing) goal = Math.max(goal, 0.25);
  box.revs += (goal - box.revs) * (1 - Math.exp(-dt * (box.shifting ? 22 : 12)));

  const loaded = box.turbo > 0.45;
  const blowing = pushing && !box.shifting;
  box.turbo += ((blowing ? box.revs : 0) - box.turbo) * (1 - Math.exp(-dt * (blowing ? 1.8 : 14)));
  const released = loaded && !blowing && box.turbo <= 0.45;
  return released;
}
