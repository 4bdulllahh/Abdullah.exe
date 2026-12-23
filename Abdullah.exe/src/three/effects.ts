import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
  type Scene,
} from 'three';

interface Bit {
  at: Vector3;
  speed: Vector3;
  size: number;
  /** Seconds left, and how long it had at the start. */
  life: number;
  full: number;
  gravity: number;
  spin: number;
  /** Smoke grows, everything else shrinks. */
  grows: boolean;
}

export interface Puff {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  color: string;
  size?: number;
  life?: number;
  gravity?: number;
  grows?: boolean;
}

/** Smoke, sparks, flames, confetti and tyre marks. Each kind of thing is one draw call. */
export function makeEffects(scene: Scene, phone: boolean) {
  const count = phone ? 160 : 420;
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), count);
  mesh.frustumCulled = false;
  const pose = new Object3D();
  const color = new Color();
  pose.scale.setScalar(0);
  pose.updateMatrix();
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, color);
  }
  const bits: Bit[] = Array.from({ length: count }, () => ({
    at: new Vector3(),
    speed: new Vector3(),
    size: 1,
    life: 0,
    full: 1,
    gravity: 0,
    spin: Math.random() * 8 - 4,
    grows: false,
  }));
  let next = 0;

  function puff(p: Puff) {
    const bit = bits[next]!;
    bit.at.set(p.x, p.y, p.z);
    bit.speed.set(p.vx ?? 0, p.vy ?? 0, p.vz ?? 0);
    bit.size = p.size ?? 0.5;
    bit.life = bit.full = p.life ?? 0.6;
    bit.gravity = p.gravity ?? 0;
    bit.grows = p.grows ?? false;
    mesh.setColorAt(next, color.set(p.color));
    mesh.instanceColor!.needsUpdate = true;
    next = (next + 1) % count;
  }

  const marks = phone ? 200 : 600;
  const skids = new InstancedMesh(
    new PlaneGeometry(0.42, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: '#0c0c0c', transparent: true, opacity: 0.55, depthWrite: false }),
    marks,
  );
  skids.frustumCulled = false;
  pose.updateMatrix();
  for (let i = 0; i < marks; i++) skids.setMatrixAt(i, pose.matrix);
  let mark = 0;
  scene.add(mesh, skids);

  return {
    puff,
    /** A tyre mark from one point to the next. */
    skid(fromX: number, fromZ: number, toX: number, toZ: number, y: number) {
      const length = Math.hypot(toX - fromX, toZ - fromZ);
      pose.position.set((fromX + toX) / 2, y + 0.14, (fromZ + toZ) / 2);
      pose.rotation.set(0, Math.atan2(toX - fromX, toZ - fromZ), 0);
      pose.scale.set(1, 1, length + 0.1);
      pose.updateMatrix();
      skids.setMatrixAt(mark, pose.matrix);
      skids.instanceMatrix.needsUpdate = true;
      mark = (mark + 1) % marks;
    },
    update(dt: number) {
      let changed = false;
      bits.forEach((bit, i) => {
        if (bit.life <= 0) return;
        changed = true;
        bit.life -= dt;
        bit.speed.y -= bit.gravity * dt;
        bit.at.addScaledVector(bit.speed, dt);
        if (bit.gravity && bit.at.y < 0.2) {
          bit.at.y = 0.2;
          bit.speed.set(0, 0, 0);
        }
        const left = Math.max(0, bit.life / bit.full);
        pose.position.copy(bit.at);
        pose.rotation.set(bit.life * bit.spin, bit.life * bit.spin * 0.7, 0);
        pose.scale.setScalar(
          bit.size * (bit.grows ? (1.6 - left) * Math.min(1, left * 3) : Math.min(1, left * 2)),
        );
        pose.updateMatrix();
        mesh.setMatrixAt(i, pose.matrix);
      });
      if (changed) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
