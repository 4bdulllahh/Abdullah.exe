import {
  BoxGeometry,
  BufferAttribute,
  Color,
  Group,
  Mesh,
  MeshLambertMaterial,
  Matrix4,
  Euler,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = new MeshLambertMaterial({ vertexColors: true });

/** Builds one model out of many coloured parts. It is drawn in two calls: the parts and their black edge. */
export function makeKit(rim = 0.07) {
  const parts: BufferGeometry[] = [];
  const hulls: BufferGeometry[] = [];

  /** Adds any shape, centred on x, y, z. */
  function add(
    source: BufferGeometry,
    color: string,
    [x, y, z]: [number, number, number],
    turn: [number, number, number] = [0, 0, 0],
    edge = true,
  ) {
    const shape = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(shape.attributes)) {
      if (name !== 'position' && name !== 'normal') shape.deleteAttribute(name);
    }
    shape.clearGroups();
    shape.center();
    const at = new Matrix4().makeRotationFromEuler(new Euler(...turn)).setPosition(x, y, z);
    if (edge) {
      const hull = shape.clone();
      const box = shape.boundingBox!;
      const grow = (low: number, high: number) => (high - low + rim * 2) / (high - low);
      hull
        .scale(grow(box.min.x, box.max.x), grow(box.min.y, box.max.y), grow(box.min.z, box.max.z))
        .applyMatrix4(at);
      hulls.push(hull);
    }
    shape.applyMatrix4(at);
    const { r, g, b } = new Color(color);
    const count = shape.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    shape.setAttribute('color', new BufferAttribute(colors, 3));
    parts.push(shape);
  }

  return {
    add,
    box: (
      w: number,
      h: number,
      d: number,
      color: string,
      at: [number, number, number],
      turn?: [number, number, number],
      edge?: boolean,
    ) => add(new BoxGeometry(w, h, d), color, at, turn, edge),
    build(outline: Material) {
      const body = new Mesh(mergeGeometries(parts), paint);
      body.castShadow = true;
      const group = new Group().add(body);
      if (hulls.length) group.add(new Mesh(mergeGeometries(hulls), outline));
      return group;
    },
  };
}
