import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
  type Material,
  type Scene,
} from 'three';
import { CITY, PLACES, placeNear, type CityProp, type Place } from '../data/city';
import { GATE, moveGate } from '../data/world';
import { hitProp, stepProps, type Car, type Prop } from '../lib/car';
import {
  ALLEY,
  GAMES,
  PITCH,
  atWall,
  backAt,
  bumpCars,
  comboTotal,
  countFallen,
  guideBall,
  makeBall,
  makeBowlingBall,
  makeCombo,
  makePins,
  makeRivals,
  medalFor,
  nextStop,
  readBest,
  stepCombo,
  stepRival,
  tripTime,
  whereIs,
  type Game,
  type GameId,
} from '../lib/games';
import { play } from '../ui/sound';
import { makeKit } from './kit';
import { carModel } from './life-models';

const WHITE = '#fffdf5';
const BLACK = '#121212';
const MEDAL_COLORS = { gold: '#fbff48', silver: '#d7dbe8', bronze: '#ff9f1c' };
const STORE = 'city-games';
const PUSH =
  'press cursor-hover border-2 border-line px-4 py-2 font-mono text-sm font-bold text-black shadow-hard-sm';

interface Stage {
  scene: Scene;
  outline: Material;
  find: <T extends HTMLElement>(id: string) => T;
  car: () => Car;
  /** Puts the car somewhere, standing still. */
  place: (x: number, z: number, heading: number) => void;
  /** Stands every loose thing in the city up again. */
  tidy: () => void;
  say: (text: string) => void;
  onMedal: () => void;
  burst: (x: number, y: number, z: number) => void;
}

/** A loose thing of a game, with its model. */
function actor(prop: Prop, model: Group) {
  const axis = new Vector3();
  return {
    prop,
    model,
    draw(dt: number) {
      model.position.set(prop.x, prop.y, prop.z);
      const speed = Math.hypot(prop.vx, prop.vz);
      if (prop.asleep || speed < 0.05) return;
      axis.set(prop.vz / speed, 0, -prop.vx / speed);
      model.rotateOnWorldAxis(axis, (speed * dt) / prop.radius);
    },
  };
}

/** A real football: twelve black pentagons and twenty white hexagons, with seams. */
function footballModel(outline: Material) {
  const SPLIT = 6; // A multiple of three, because the black corners are a third of each side.
  const R = 2.2;
  const base = new IcosahedronGeometry(1, 0).getAttribute('position');
  const shape = new IcosahedronGeometry(R, SPLIT - 1);
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const corner = (face: number, i: number) => new Vector3().fromBufferAttribute(base, face * 3 + i);
  const middle = new Vector3();
  const seams: Vector3[] = [];
  for (let face = 0; face < 20; face++) {
    const corners = [0, 1, 2].map((i) => corner(face, i));
    const inverse = new Matrix3().setFromMatrix4(
      new Matrix4().makeBasis(corners[0]!, corners[1]!, corners[2]!).invert(),
    );
    for (let i = 0; i < SPLIT * SPLIT; i++) {
      const first = (face * SPLIT * SPLIT + i) * 3;
      middle.set(0, 0, 0);
      for (let n = 0; n < 3; n++) middle.add(new Vector3().fromBufferAttribute(at, first + n));
      const share = middle.applyMatrix3(inverse);
      const black = Math.max(share.x, share.y, share.z) / (share.x + share.y + share.z) > 2 / 3;
      const { r, g, b } = new Color(black ? BLACK : WHITE);
      for (let n = 0; n < 3; n++) colors.set([r, g, b], (first + n) * 3);
    }
    for (let i = 0; i < 3; i++) {
      const [a, b] = [corners[i]!, corners[(i + 1) % 3]!];
      for (let n = 2; n < 4; n++) {
        for (const t of [n / 6, (n + 1) / 6])
          seams.push(
            a
              .clone()
              .lerp(b, t)
              .setLength(R * 1.012),
          );
      }
    }
  }
  shape.setAttribute('color', new BufferAttribute(colors, 3));
  const body = new Mesh(shape, new MeshLambertMaterial({ vertexColors: true }));
  body.castShadow = true;
  const hull = new Mesh(new IcosahedronGeometry(R + 0.12, SPLIT - 1), outline);
  const lines = new LineSegments(
    new BufferGeometry().setFromPoints(seams),
    new LineBasicMaterial({ color: BLACK }),
  );
  return new Group().add(body, hull, lines);
}

/** Deliveries, stunts, bowling, football and smashing. One runs at a time. */
export function makeGames({ scene, outline, find, car, place, tidy, say, burst, onMedal }: Stage) {
  let best: Partial<Record<GameId, number>> = {};
  try {
    best = readBest(localStorage.getItem(STORE));
  } catch {
    // Storage is blocked. Scores last until the page closes.
  }
  let bestCombo = 0;
  const combo = makeCombo();
  let playing: Game | undefined;
  let time = 0;
  let score = 0;

  // ---- Models ---------------------------------------------------------------------------------
  const kit = (build: (k: ReturnType<typeof makeKit>) => void) => {
    const k = makeKit(0.1);
    build(k);
    return k.build(outline);
  };
  const football = actor(makeBall(PITCH.x, PITCH.z), footballModel(outline));
  const ball = actor(
    makeBowlingBall(),
    kit(({ add }) => {
      add(new IcosahedronGeometry(1.6, 1), '#ff70a6', [0, 0, 0]);
      for (const x of [-0.4, 0.4]) add(new BoxGeometry(0.4, 0.4, 0.4), BLACK, [x, 1.4, 0], undefined, false);
    }),
  );
  const pins = makePins().map((pin) =>
    actor(
      pin,
      kit(({ add }) => {
        add(new CylinderGeometry(0.4, 0.62, 1.7, 8), WHITE, [0, 0.05, 0]);
        add(new CylinderGeometry(0.44, 0.44, 0.25, 8), '#ff2a2a', [0, 0.75, 0], undefined, false);
        add(new IcosahedronGeometry(0.5, 0), WHITE, [0, 1.3, 0]);
      }),
    ),
  );
  const rivals = makeRivals().map((rival, i) => ({ rival, model: carModel(outline, i ? 2 : 0, '#3b82f6') }));
  scene.add(football.model, ball.model, ...pins.map((p) => p.model), ...rivals.map((r) => r.model));

  // The entrance of the pitch: a football on the arch, and a gate that comes up for a match.
  const trophy = footballModel(outline);
  trophy.position.set(GATE.x, 14, GATE.z);
  trophy.scale.setScalar(1.3);
  const gate = kit(({ box }) => {
    for (let i = 0; i < 6; i++) box(1.98, 3.4, 0.6, i % 2 ? WHITE : '#ff70a6', [i * 2 - 5, 1.7, 0]);
  });
  gate.position.set(GATE.x, -4, GATE.z);
  scene.add(trophy, gate);

  const parcel = kit(({ box }) => {
    box(1.5, 0.9, 1.1, '#c98f55', [0, 0, 0]);
    box(0.25, 0.94, 1.14, '#ff2a2a', [0, 0, 0], undefined, false);
  });
  const arrow = kit(({ add, box }) => {
    add(new ConeGeometry(0.9, 1.5, 4), '#fbff48', [0, 0, 0.9], [Math.PI / 2, Math.PI / 4, 0]);
    box(0.6, 0.5, 1.4, '#fbff48', [0, 0, -0.5]);
  });
  const beacon = new Mesh(
    new CylinderGeometry(5, 5, 60, 8, 1, true).translate(0, 30, 0),
    new MeshBasicMaterial({
      color: '#33ff57',
      transparent: true,
      opacity: 0.35,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(parcel, arrow, beacon);
  parcel.visible = arrow.visible = beacon.visible = false;

  /** A turning sign for every game, where you can start it by driving up. */
  const signs = GAMES.map((game) => {
    const model = kit(({ box, add }) => {
      add(new CylinderGeometry(1.7, 1.7, 0.3, 8), BLACK, [0, -2.6, 0]);
      box(1.9, 1.9, 1.9, game.color, [0, 0, 0]);
      for (const turn of [0, Math.PI / 2]) box(0.5, 1.1, 2, BLACK, [0, 0.2, 0], [0, turn, 0], false);
      box(0.5, 0.35, 2, BLACK, [0, -0.65, 0], undefined, false);
      box(2, 0.35, 0.5, BLACK, [0, -0.65, 0], undefined, false);
    });
    const { x, z } = game.sign ?? game.start;
    // A thin light, so the sign can be found from far away.
    const light = new Mesh(
      new CylinderGeometry(0.5, 0.5, 40, 8, 1, true).translate(0, 22, 0),
      new MeshBasicMaterial({ color: game.color, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    model.add(light);
    model.position.set(x, 3, z);
    scene.add(model);
    return { game, model, x, z };
  });

  // ---- Score board, menu and result ---------------------------------------------------------------
  const board = find('score');
  const menu = find<HTMLDialogElement>('games');
  const result = find<HTMLDialogElement>('result');

  function showMenu() {
    find('game-list').replaceChildren(
      ...GAMES.map((game) => {
        const item = document.createElement('li');
        item.className = 'flex flex-col gap-2 border-4 border-line bg-surface p-4 shadow-hard-sm';
        const title = document.createElement('h3');
        title.className = 'text-2xl leading-none font-black uppercase';
        title.textContent = game.name;
        const how = document.createElement('p');
        how.className = 'font-mono text-sm';
        how.textContent = game.how;
        const top = best[game.id];
        const medal = top ? medalFor(game, top) : undefined;
        const line = document.createElement('p');
        line.className = 'mt-auto font-mono text-sm font-bold';
        line.textContent = top ? `Best: ${top} ${game.unit}${medal ? `, ${medal}` : ''}` : 'Not played yet';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = PUSH;
        button.style.background = game.color;
        button.textContent = `PLAY ${game.name.toUpperCase()}`;
        button.addEventListener('click', () => {
          menu.close();
          start(game);
        });
        item.append(title, how, line, button);
        return item;
      }),
    );
    menu.showModal();
  }
  find('close-games').addEventListener('click', () => menu.close());
  find('quit').addEventListener('click', () => {
    const game = playing;
    stop();
    if (game) goBack(game);
    say('GAME STOPPED');
    find('canvas').focus();
  });
  find('again').addEventListener('click', () => {
    const again = GAMES.find((g) => g.id === result.dataset.game);
    result.close();
    if (again) start(again);
  });
  find('close-result').addEventListener('click', () => result.close());
  for (const dialog of [menu, result]) dialog.addEventListener('close', () => find('canvas').focus());

  // ---- Each game --------------------------------------------------------------------------------
  let target: Place | undefined;
  let bounce = 0;
  /** Seconds until the whistle. The rivals wait for it. */
  let whistle = 0;
  /** Seconds the ball has been stuck at a wall. */
  let jammed = 0;
  const smashed = new Set<Prop>();
  const bowling = { ball: 0, thrown: 0 };

  function nextLetter() {
    const from = target ?? car();
    const first = !target;
    target = nextStop(PLACES, from, score, Math.random());
    // The clock starts with enough time for the first trip.
    if (!first) time += tripTime(from, target, score);
    say(target.name.toUpperCase());
  }
  function freshBall() {
    // Never quite in the middle, so every throw needs some aiming.
    Object.assign(ball.prop, makeBowlingBall());
    ball.prop.x += (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5);
    const fresh = makePins();
    pins.forEach(({ prop, model }, i) => {
      Object.assign(prop, fresh[i]);
      model.rotation.set(0, 0, 0);
    });
    bowling.thrown = 0;
  }
  function kickOff() {
    Object.assign(football.prop, makeBall(PITCH.x, PITCH.z));
    makeRivals().forEach((fresh, i) => {
      // A little different every time, or every kick-off would play out the same.
      fresh.car.z += (Math.random() - 0.5) * 10;
      Object.assign(rivals[i]!.rival, fresh);
    });
    const { x, z, heading } = GAMES.find((g) => g.id === 'football')!.start;
    place(x, z, heading);
    bounce = 0;
    whistle = 1.4;
    moveGate(true);
  }

  function start(game: Game) {
    stop();
    playing = game;
    time = game.seconds;
    score = 0;
    Object.assign(combo, makeCombo());
    place(game.start.x, game.start.z, game.start.heading);
    if (game.id === 'delivery') {
      target = undefined;
      nextLetter();
    }
    if (game.id === 'smash') {
      tidy();
      smashed.clear();
    }
    if (game.id === 'bowling') {
      bowling.ball = 1;
      freshBall();
    }
    if (game.id === 'football') kickOff();
    board.hidden = false;
    board.style.setProperty('--accent', game.color);
    find('game-name').textContent = game.name;
    if (game.id !== 'delivery') say(game.id === 'football' ? 'FIRST GOAL WINS' : 'GO!');
    play('found');
  }

  function goBack(game: Game) {
    const { x, z, heading } = backAt(game);
    place(x, z, heading);
  }

  function stop() {
    if (playing?.id === 'football') Object.assign(football.prop, makeBall(PITCH.x, PITCH.z));
    moveGate(false);
    playing = undefined;
    target = undefined;
    board.hidden = true;
    parcel.visible = arrow.visible = beacon.visible = false;
  }

  function finish() {
    const game = playing!;
    if (game.id === 'stunt') score += comboTotal(combo);
    const final = Math.round(score);
    const before = best[game.id] ?? 0;
    const medal = medalFor(game, final);
    stop();
    goBack(game);
    if (final > before) {
      best[game.id] = final;
      try {
        localStorage.setItem(STORE, JSON.stringify(best));
      } catch (error) {
        console.warn('Your score could not be saved:', error);
      }
    }
    result.dataset.game = game.id;
    find('medal').style.background = medal ? MEDAL_COLORS[medal] : '#8b879b';
    find('medal').textContent = medal ? medal.toUpperCase() : 'NO MEDAL';
    find('result-score').textContent =
      game.id === 'football' && !final ? (time > 0 ? 'They scored' : 'No goals') : `${final} ${game.unit}`;
    const [bronze, silver, gold] = game.medals;
    find('result-text').textContent =
      final > before && before
        ? `New record. It was ${before}.`
        : game.id === 'football'
          ? 'Every win gets bronze. Win faster for silver and gold.'
          : `Bronze ${bronze}, silver ${silver}, gold ${gold}.`;
    if (medal) {
      burst(car().x, 6, car().z);
      onMedal();
    }
    play(medal ? 'found' : 'land');
    result.showModal();
  }

  /** The things that move with the physics, 120 times a second. */
  function step(dt: number, me: Car) {
    const nearPitch = Math.hypot(me.x - PITCH.x, me.z - PITCH.z) < 60;
    // Without a match the ball is there to play with.
    if (playing?.id === 'football' || (!playing && nearPitch)) {
      stepProps(
        [football.prop],
        me,
        CITY,
        dt,
        (_, hard) => hard > 4 && play('ball', 0, Math.min(1, hard / 30)),
      );
      for (const { rival } of rivals) {
        if (!playing || bounce || whistle > 0) continue;
        stepRival(rival, football.prop, CITY, dt);
        hitProp(football.prop, rival.car, (_, hard) => hard > 4 && play('ball', 0, 0.4));
        if (bumpCars(me, rival.car) > 6) play('crash', 0, 0.3);
      }
      if (playing) bumpCars(rivals[0]!.rival.car, rivals[1]!.rival.car);
      guideBall(football.prop, dt);
      const where = playing ? undefined : whereIs(football.prop);
      if (where) {
        if (where !== 'out') say('GOAL!');
        Object.assign(football.prop, makeBall(PITCH.x, PITCH.z));
      }
    }
    if (playing?.id === 'bowling') {
      stepProps([ball.prop, ...pins.map((p) => p.prop)], me, CITY, dt, (prop, hard) => {
        if (hard > 2) play(prop === ball.prop ? 'ball' : 'pin', 0, Math.min(1, hard / 16));
      });
      ball.prop.vy = Math.min(ball.prop.vy, 0);
      // The car stays behind the line.
      if (me.z > ALLEY.line - 2 && Math.abs(me.x - ALLEY.x) < ALLEY.w + 1) {
        me.z = ALLEY.line - 2;
        me.vz = Math.min(0, me.vz);
      }
    }
  }

  function runDelivery(me: Car, dt: number, now: number) {
    if (placeNear(me.x, me.z) === target && target) {
      score++;
      burst(target.x, target.height, target.z);
      play('found');
      nextLetter();
    }
    if (!target) return;
    parcel.visible = arrow.visible = beacon.visible = true;
    parcel.position.set(me.x, me.y + 2.7, me.z);
    parcel.rotation.y = me.heading;
    arrow.position.set(me.x, me.y + 5 + Math.sin(now * 5) * 0.2, me.z);
    const aim = Math.atan2(target.x - me.x, target.z - me.z) - arrow.rotation.y;
    arrow.rotation.y += Math.atan2(Math.sin(aim), Math.cos(aim)) * Math.min(1, dt * 9);
    beacon.position.set(target.x, 0, target.z);
  }
  function runBowling(dt: number) {
    if (!ball.prop.asleep || bowling.thrown) bowling.thrown += dt;
    const still = pins.every((p) => p.prop.asleep) && Math.hypot(ball.prop.vx, ball.prop.vz) < 0.4;
    if (bowling.thrown < 1.5 || !(still || bowling.thrown > 7)) return;
    const fallen = countFallen(pins.map((p) => p.prop));
    score += fallen;
    say(fallen === 10 ? 'STRIKE!' : `${fallen} PINS`);
    if (fallen === 10) burst(ALLEY.x, 4, ALLEY.pins);
    if (bowling.ball === 3) {
      finish();
      return;
    }
    bowling.ball++;
    freshBall();
    place(ALLEY.x, 152, 0);
  }
  function runFootball(dt: number) {
    if (bounce) {
      bounce -= dt;
      time += dt; // The clock stands still after a goal.
      if (bounce <= 0) finish();
      return;
    }
    if (whistle > 0) {
      whistle -= dt;
      time += dt;
      if (whistle <= 0) {
        say('GO!');
        play('horn');
      }
    }
    const where = whereIs(football.prop);
    jammed = atWall(football.prop) ? jammed + dt : 0;
    if (!where && jammed > 5) {
      jammed = 0;
      Object.assign(football.prop, makeBall(PITCH.x, PITCH.z));
      say('NEW BALL');
    }
    if (!where) return;
    if (where === 'out') {
      Object.assign(football.prop, makeBall(PITCH.x, PITCH.z));
      return;
    }
    if (where === 'mine') {
      score = Math.max(1, Math.ceil(time));
      burst(football.prop.x, 4, football.prop.z);
      play('found');
    } else play('land');
    say(where === 'mine' ? 'GOAL!' : 'THEY SCORED');
    bounce = 1.6;
  }

  return {
    showMenu,
    step,
    get active() {
      return playing !== undefined;
    },
    get open() {
      return menu.open || result.open;
    },
    /** Only for test builds. */
    get football() {
      return football.prop;
    },
    get ball() {
      return ball.prop;
    },
    get target() {
      return target;
    },
    /** Games with at least bronze. */
    get medals() {
      return GAMES.filter((g) => medalFor(g, best[g.id] ?? 0)).length;
    },
    stop,
    /** A loose thing in the city was hit. */
    smashed(prop: CityProp) {
      if (playing?.id !== 'smash' || smashed.has(prop)) return;
      smashed.add(prop);
      score = smashed.size;
    },
    /** The sign the car stands at. */
    signNear(x: number, z: number) {
      return playing ? undefined : signs.find((s) => Math.hypot(s.x - x, s.z - z) < 6)?.game;
    },
    start,
    update(dt: number, now: number, moves: { trick?: string | undefined; crashed: boolean }) {
      const me = car();
      const speed = Math.hypot(me.vx, me.vz);
      const air = me.grounded || me.loop ? 0 : me.air;
      const banked = stepCombo(combo, { drifting: me.drifting && me.grounded, speed, air, ...moves }, dt);
      if (banked) {
        if (playing?.id === 'stunt') score += banked;
        else if (banked > bestCombo && banked > 1500) {
          bestCombo = banked;
          say(`BEST COMBO ${banked}`);
        }
      }
      const show = comboTotal(combo) > 250;
      find('combo').hidden = !show;
      if (show) find('combo').textContent = `${combo.tricks.join(' + ')}  ${comboTotal(combo)}`;

      for (const { model, x, z } of signs) {
        model.visible = !playing && Math.hypot(x - me.x, z - me.z) < 150;
        model.rotation.y = now * 1.2;
        model.position.y = 3 + Math.sin(now * 2 + x) * 0.3;
      }
      const shut = GATE.top > 0 ? 0 : -4;
      gate.position.y += (shut - gate.position.y) * Math.min(1, dt * 6);
      football.draw(dt);
      ball.draw(dt);
      for (const pin of pins) pin.draw(dt);
      for (const { rival, model } of rivals) {
        model.visible = playing?.id === 'football';
        model.position.set(rival.car.x, rival.car.y, rival.car.z);
        model.rotation.y = rival.car.heading;
      }
      if (!playing) return;

      const { id } = playing;
      if (id === 'delivery') runDelivery(me, dt, now);
      if (id === 'bowling') runBowling(dt);
      if (id === 'football') runFootball(dt);
      // The last ball ends the game.
      if (!playing) return;
      if (playing.seconds) time -= dt;
      const clock = playing.seconds ? `${Math.max(0, Math.ceil(time))} s` : `${bowling.ball} / 3`;
      find('clock').textContent = clock;
      find('points').textContent =
        playing.id === 'football' ? 'First goal wins' : `${Math.round(score)} ${playing.unit}`;
      board.classList.toggle('is-late', playing.seconds > 0 && time < 10);
      if (playing.seconds && time <= 0) finish();
    },
  };
}
