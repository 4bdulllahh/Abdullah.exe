import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Points,
  PointsMaterial,
  SpotLight,
  Vector3,
  type AmbientLight,
  type DirectionalLight,
  type Fog,
  type PerspectiveCamera,
  type Scene,
} from 'three';

interface Look {
  name: string;
  /** Empty means the colour of the page. */
  sky: string;
  fog: [near: number, far: number];
  ambient: [color: string, strength: number];
  sun: [color: string, strength: number];
  /** Where the light comes from, seen from the car. */
  from: [x: number, y: number, z: number];
  ball: string;
  night: boolean;
  rain: boolean;
}
const LOOKS: Look[] = [
  { name: 'DAY', sky: '', fog: [100, 330], ambient: ['#ffffff', 1.5], sun: ['#ffffff', 2.1], from: [45, 80, -35], ball: '#fbff48', night: false, rain: false },
  { name: 'SUNSET', sky: '#ff9f7a', fog: [90, 320], ambient: ['#ffc9d6', 1.35], sun: ['#ffa04d', 2.3], from: [85, 42, 40], ball: '#ff5a3c', night: false, rain: false },
  { name: 'NIGHT', sky: '#1d1233', fog: [80, 310], ambient: ['#c9c2ff', 0.95], sun: ['#aebcff', 0.9], from: [-45, 80, -35], ball: '#fffdf5', night: true, rain: false },
  { name: 'RAIN', sky: '#8d9db8', fog: [50, 240], ambient: ['#cfdcf2', 1.45], sun: ['#dfe8ff', 0.6], from: [30, 90, 20], ball: '#8d9db8', night: false, rain: true },
]; // prettier-ignore
/** How long each one lasts before the next begins, in seconds. */
const LASTS = 80;
const NIGHT = 2;

const RAIN_BOX = 46;

/** Day, sunset, night and rain, with what belongs to them: stars, headlights, street light and drops. */
export function makeSky(
  scene: Scene,
  camera: PerspectiveCamera,
  ambient: AmbientLight,
  sun: DirectionalLight,
  fog: Fog,
  lamps: number,
  phone: boolean,
  onNight: (night: boolean) => void,
) {
  const dark = () => document.documentElement.dataset.theme === 'dark';
  const paper = () => getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  // Reading a style on every frame is slow, so it is only read when the theme changes.
  let day = dark() ? '#8ec5ff' : paper();
  let index = dark() ? NIGHT : 0;
  let age = 0;
  let night = LOOKS[index]!.night;
  /** How far the lights are on, from 0 to 1. */
  let glow = Number(night);
  let wet = 0;

  const ball = new Mesh(new BoxGeometry(26, 26, 26), new MeshBasicMaterial({ fog: false }));
  const spots: number[] = [];
  for (let i = 0; i < 260; i++) {
    const angle = i * 2.399;
    const up = 0.08 + ((i * 0.618) % 1) * 0.9;
    const flat = Math.sqrt(1 - up * up);
    spots.push(Math.sin(angle) * flat * 390, up * 390, Math.cos(angle) * flat * 390);
  }
  const starShape = new BufferGeometry();
  starShape.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
  const stars = new Points(
    starShape,
    new PointsMaterial({ color: '#fffdf5', size: 3, sizeAttenuation: false, fog: false, transparent: true }),
  );
  stars.frustumCulled = ball.frustumCulled = false;

  const drops = phone ? 260 : 700;
  const falling = new Float32Array(drops * 6);
  for (let i = 0; i < drops; i++) {
    const [x, y, z] = [0.618, 0.382, 0.777].map((n) => (((i + 1) * n) % 1) * RAIN_BOX) as [
      number,
      number,
      number,
    ];
    falling.set([x, y, z, x, y - 1.3, z], i * 6);
  }
  const rainShape = new BufferGeometry();
  rainShape.setAttribute('position', new BufferAttribute(falling, 3));
  const rain = [0, 1].map(() => {
    const look = new LineBasicMaterial({ color: '#e6f1ff', transparent: true, opacity: 0.7, fog: false });
    const lines = new LineSegments(rainShape, look);
    lines.frustumCulled = false;
    return lines;
  });

  const light = () =>
    new MeshBasicMaterial({
      color: '#ffd84a',
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
  const pools = new InstancedMesh(new CircleGeometry(4.6, 8).rotateX(-Math.PI / 2), light(), lamps);
  // What a pair of headlights paints on the road, narrow at the car.
  const beamShape = new BufferGeometry();
  const beam = [-0.9, 0, 0, 0.9, 0, 0, 3, 0, 11, -0.9, 0, 0, 3, 0, 11, -3, 0, 11];
  beamShape.setAttribute('position', new BufferAttribute(new Float32Array(beam), 3));
  beamShape.setIndex([0, 2, 1, 3, 5, 4]); // Faces up.
  const beams = new InstancedMesh(beamShape, light(), 24);
  pools.frustumCulled = beams.frustumCulled = false;

  const head = new SpotLight('#fff3b8', 0, 80, 0.5, 0.5, 1);
  scene.add(ball, stars, ...rain, pools, beams, head, head.target);

  const skyNow = scene.background as Color;
  const target = new Color();
  const from = new Vector3(...LOOKS[index]!.from);
  const aim = new Vector3();
  const pose = new Object3D();

  function apply(share: number) {
    const look = LOOKS[index]!;
    skyNow.lerp(target.set(look.sky || day), share);
    fog.color.copy(skyNow);
    fog.near += (look.fog[0] - fog.near) * share;
    fog.far += (look.fog[1] - fog.far) * share;
    ambient.color.lerp(target.set(look.ambient[0]), share);
    ambient.intensity += (look.ambient[1] - ambient.intensity) * share;
    sun.color.lerp(target.set(look.sun[0]), share);
    sun.intensity += (look.sun[1] - sun.intensity) * share;
    from.lerp(aim.set(...look.from), share);
    ball.material.color.lerp(target.set(look.ball), share);
    glow += (Number(look.night) - glow) * share;
    wet += (Number(look.rain) - wet) * share;
  }
  function change(next: number) {
    index = next;
    age = 0;
  }
  apply(1);

  return {
    get name() {
      return LOOKS[index]!.name;
    },
    get raining() {
      return LOOKS[index]!.rain;
    },
    next: () => change((index + 1) % LOOKS.length),
    /** The page's theme was switched. */
    followTheme() {
      day = dark() ? '#8ec5ff' : paper();
      change(dark() ? NIGHT : 0);
    },
    setPool(i: number, x: number, z: number, shown: boolean) {
      pose.position.set(x, 0.16, z);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(shown ? 1 : 0);
      pose.updateMatrix();
      pools.setMatrixAt(i, pose.matrix);
      pools.instanceMatrix.needsUpdate = true;
    },
    setBeam(i: number, x: number, y: number, z: number, heading: number, shown: boolean) {
      pose.position.set(x + Math.sin(heading) * 2, y + 0.18, z + Math.cos(heading) * 2);
      pose.rotation.set(0, heading, 0);
      pose.scale.setScalar(shown ? 1 : 0);
      pose.updateMatrix();
      beams.setMatrixAt(i, pose.matrix);
      beams.instanceMatrix.needsUpdate = true;
    },
    /** Returns true when a new sky begins by itself. */
    update(
      dt: number,
      time: number,
      car: { x: number; y: number; z: number; heading: number },
      { running, inside, calm }: { running: boolean; inside: boolean; calm: boolean },
    ) {
      if (running) age += dt;
      const changed = age > LASTS;
      if (changed) change((index + 1) % LOOKS.length);
      apply(1 - Math.exp(-dt * (calm ? 60 : 1.6)));
      if (night !== glow > 0.5) onNight((night = glow > 0.5));

      sun.position.set(car.x + from.x, car.y + from.y, car.z + from.z);
      sun.target.position.set(car.x, car.y, car.z);
      ball.position
        .copy(from)
        .setY(from.y * 0.62)
        .normalize()
        .multiplyScalar(360)
        .add(camera.position);
      ball.rotation.set(0.4, time * 0.1, 0.3);
      ball.visible = wet < 0.6;
      stars.position.copy(camera.position);
      stars.material.opacity = glow;
      stars.visible = glow > 0.02;

      pools.material.opacity = glow * 0.34;
      beams.material.opacity = Math.max(glow, wet * 0.5) * 0.3;
      pools.visible = glow > 0.02;
      beams.visible = beams.material.opacity > 0.02;
      const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
      head.intensity = Math.max(glow, inside ? 1 : 0) * 130;
      head.position.set(car.x + sin * 1.5, car.y + 1.6, car.z + cos * 1.5);
      head.target.position.set(car.x + sin * 16, car.y, car.z + cos * 16);

      const pouring = wet > 0.05 && !inside && !calm;
      rain.forEach((lines, i) => {
        lines.visible = pouring;
        lines.material.opacity = wet * 0.7;
        const drop = (time * 42) % RAIN_BOX;
        lines.position.set(
          Math.round(camera.position.x / 8) * 8 - RAIN_BOX / 2,
          camera.position.y - RAIN_BOX * 0.55 - drop + i * RAIN_BOX,
          Math.round(camera.position.z / 8) * 8 - RAIN_BOX / 2,
        );
      });
      return changed;
    },
  };
}
