# Abdullah.exe: handover

For the next Claude session. The user starts it with **"continue read the handover"**: read this
file, check `git status` and `git log --oneline -5`, say in 2 or 3 lines where things stand, then
read **Current state** at the end. Every milestone below is done. For new work, make a new plan and ask before pushing.

## Agreed choices

- **Main page:** headline, short about, 6 projects, skills highlights, short timeline, certificates, contact.
- **The 6:** JackarooArena, QRscape, DocSanitize, Typencut, HomingPigeon, Face-Tracking Laser.
- **New on Works:** JackarooArena, QRscape, Imbalance, ration, and SkillBridge (the user managed it, see the end of this file).
- **3D:** big moments only (headline and game). Elsewhere thick blocks that tilt and press.
- **Headline:** FULL STACK DEVELOPER in 3D letters that lean from the mouse, can be thrown, then snap back.
- **Cursor:** a hard-edged block that stretches with speed, snaps to buttons, and shows OPEN or DRAG.
- **Game:** drive a blocky car in a small brutalist city. Buildings are projects, landmarks are pages.
  Found by clicking an odd block on the main page a few times, or typing a secret word. Touch works too.
- **Sound:** off until switched on, remembered. **Text:** tighten it, keep the voice and facts.
- **References:** uixmat.dev (controls lean away from the mouse), programatorio.com (GSAP, Lenis, WebGL
  headline), alessiobiscotto.com (sail to project islands). Research more on Awwwards in M4.
- New CV comes after the site is done.

## Milestones

| #   | Milestone                                                      | Size | Status                 |
| --- | -------------------------------------------------------------- | ---- | ---------------------- |
| M1  | Contact form really sends                                      | S    | Done, delivery is slow |
| M2  | Vite and TypeScript base, same look                            | M    | Done                   |
| M3  | All projects in one list, plus the new ones                    | M    | Done                   |
| M4  | Design base: 3D blocks, light and dark                         | M    | Done                   |
| M5  | Cursor, leaning buttons, smooth scroll, loading screen         | M    | Done                   |
| M6  | Smashable 3D headline. **Stop for review**                     | M    | Done                   |
| M7  | Main page shortened                                            | M    | Done                   |
| M8  | Works page                                                     | M    | Done                   |
| M9  | About, Skills and Logs                                         | M    | Done                   |
| M10 | Sound switch and 404 page. **Stop for review**                 | S    | Done                   |
| M11 | Game: city, car, controls                                      | M    | Done                   |
| M12 | Game: buildings, landmarks, clue. **Stop for review**          | M    | Done                   |
| M13 | Device checks, speed, accessibility, icon, share image, README | M    | Done                   |

## City overhaul (approved, push each milestone to `main`)

The whole site is a city for little people. Text stays real HTML, everything pauses off screen, and "reduce motion" gets a still version.

| #   | Milestone                                                       | Size | Status |
| --- | --------------------------------------------------------------- | ---- | ------ |
| C1  | Space bug in the game, "Wi-Fi", smaller pictures and icons      | M    | Done   |
| C2  | Little people who walk, climb, work, sleep and can be picked up | M    | Done   |
| C3  | The Climb and the contact form animation                        | M    | Done   |
| C4  | Skills tree                                                     | M    | Done   |
| C5  | Work page as a street of buildings                              | M    | Done   |
| C6  | About page                                                      | M    | Done   |
| C7  | Logs page                                                       | S    | Done   |
| C8  | Game: buildings shaped by the type and size of the project      | M    | Done   |
| C9  | Game: every building has its own personality                    | M    | Done   |
| C10 | Phone, tablet and laptop checks, speed, polish                  | S    | Done   |

- **People:** `src/lib/folk.ts` has the rules (tested), `src/ui/folk.ts` draws them, `src/ui/folk-lines.ts` has who they are and what they say.
  They live on every `.tilt`, `.step` and `[data-home]` element. Add `data-home` to give a new block people.
- **Icons:** write `ri-name` and the build adds only that icon (`icons()` in `vite.config.ts`). The icon font is gone.
- **Pictures:** WebP, at most 1000 px wide.
- **Skill tree:** skills live in `src/data/skills.ts`. The build writes them as a list on the page, and `src/ui/skill-tree.ts` draws the tree from
  that list. `src/lib/tree.ts` packs the bubbles (its test fails when two of them overlap).
- **Works street:** `src/lib/building.ts` decides the shape (kind) and the floors (stack size) of a project, for the street and for the 3D game.
  `src/lib/render-street.ts` draws the fronts, `src/ui/street.ts` moves a card into the window and back. `work.html#dekor` opens that building.
- **Reading lift:** put `data-lift` on a block and a lift follows the reader (`src/ui/lift.ts`).
- **About:** the small scenes are inline SVG that CSS moves. `src/ui/about.ts` has stamps, belt, turret and terminal. Commands: `src/lib/shell.ts`.
- **Contact form:** the strip above the button only says DELIVERED when the message really arrived.
- **Phones:** `class="swipe"` turns a grid of cards into a row to swipe.

## Game overhaul (approved, push each milestone to `main`)

The user wants the hidden game to be 10 times more fun. Agreed: a cartoon 80s Group B rally car (only this one
car, no unlocks), a quiet rally engine, arcade handling, a very faint car radio, minigames are deliveries, stunts
and drifting, bowling, car football and smashing. No races. AI cars drive around. Buildings come alive when you are near, have
a big screen, and the 6 best can be driven into. The city gets traffic, people, day, night, rain, new areas and secrets.
Phones get lighter effects. The plain list of projects stays.

| #   | Milestone                                                                             | Size | Status                   |
| --- | ------------------------------------------------------------------------------------- | ---- | ------------------------ |
| G1  | Rally car, drift, flips, boost meter, camera, peeking block on the main page          | L    | Done                     |
| G2  | Engine, tyre and crash sounds, horn, faint radio with 3 stations. **Stop for review** | M    | Done                     |
| G3  | Beach, harbour, bridge, tunnel, gravel hill, stunt park, breakable street things      | L    | Done                     |
| G4  | AI traffic, people, cats, birds, day, sunset, night, rain                             | L    | Done                     |
| G5  | Buildings with their own look, big screens and showrooms. **Stop for review**         | L    | Done                     |
| G6  | Minigames with medals and saved scores                                                | L    | Done                     |
| G7  | Coins, UFO, secret doors, map, tutorial, device checks. **Stop for review**           | M    | Done                     |

- **Controls:** one button (Space) jumps, drifts when steering at speed, and flips in the air. Shift boosts, C changes the camera.
- **Sound:** `src/three/car-audio.ts` is the engine, tyres and wind (`LOUD` sets the volumes), `src/lib/gearbox.ts` the pretend gears,
  `src/three/radio.ts` plays the songs written in `src/lib/stations.ts`. H is the horn, M the radio.
- **World outside the city:** `src/data/world.ts` has the ground heights, surfaces, walls and ramps (no three.js, so tests can drive in it).
  `src/three/world-scene.ts` draws the ground, sea, loop, windmill and lighthouse. `src/three/street-models.ts` has the lamps, benches and so on.
- The hill road may only cross the tunnel where the tunnel has a roof, or cars fall in. `world.test.ts` drives every road.
- **City life:** `src/lib/traffic.ts` (cars on the grid), `src/lib/crowd.ts` (people and cats, who always jump away in time),
  `src/three/life-models.ts` (how they look, and the pigeons), `src/three/sky.ts` (day, sunset, night, rain, lights). T changes the sky.
  The dark theme starts at night. Phones get about half the cars, people and rain.
- Never read a page style inside the frame loop: it cut the frame rate by 40%.
- **Buildings:** `src/three/buildings.ts` has the roof pieces: six showrooms and one small piece for every other project.
  A new project without its own piece gets a plain spinning block. Featured projects (`hall: true`) can be driven through, front to back.
- **Secrets:** `src/data/secrets.ts` has the 24 coins and the painted tunnels, `src/three/secrets.ts` draws the coins and the UFO
  (only at night, over the farm). Coins are saved by their place in the list under `city-coins`, so only add new ones at the end.
  Every place, medal and coin together make 100%, which turns the car gold. P opens the map. First-visit tips: `city-tips`.
- **Building shapes:** `dress()` in `src/three/city-scene.ts` makes shops, server towers, workshops, phones and arcades. `measure()` in `src/data/city.ts`
  sets the size. `makeExtras` in `src/three/buildings.ts` has the moving parts (gears, smoke, joysticks).
- **Greetings:** `src/data/personality.ts` has the style and the words of every building, `STYLES` in `src/three/buildings.ts` the moves.
  A new project needs a line there (the test fails without one). A click or tap on a close building opens its card.
- **Round corners:** the ground is made of 3 m squares, so `BENDS` in `src/data/world.ts` lays round pieces on top.
- **Football:** the first goal ends the match, and the score is the seconds left. `stepRival` in `src/lib/games.ts` is the brain of the
  blue cars. A test bot won about two of three matches, so change `RIVAL_SPEED` in small steps.
- **Pitch entrance:** `GATE` in `src/data/world.ts` is a wall that `moveGate` lifts for a match. Without a match the ball is free to play with.
- **After a game** the car goes back to the sign (`backAt` in `src/lib/games.ts`).
- **Flickering walls:** `city-scene.test.ts` fails when two blocks of different colours share a surface. Make one a little bigger or smaller.
- **Views:** C also has a driver view (`src/three/cockpit.ts`, dials are drawn on two small canvases). Right click and drag, or a second finger, looks around. K lists all controls.
- **Sound:** the game runs at a lower volume than the site on purpose (`VOLUME` in `src/ui/sound.ts`). It should feel calm.
- **Minigames:** `src/lib/games.ts` has the rules, times and medals, `src/three/minigames.ts` runs and draws them. Best scores are saved
  in the browser under `city-games`. Combos also count while driving around freely. G opens the menu.
- `npx vite build --mode test-drive` adds `window.__car(x, y, z, heading)` to jump anywhere. The normal build leaves it out.
- `src/three/kit.ts` merges many coloured blocks into one model with a black edge. Use it for cars, people and buildings.
- `src/three/rally-car.ts` is the car, `src/three/effects.ts` is smoke, sparks, flames, confetti and tyre marks.

## Current state

- **Version 2.1.0** is live, tagged and released (24 December 2026). It has the game overhaul (G1 to G7) and the city overhaul (C1 to C10).
- **Next:** nothing is planned. Wait for the user's feedback. Still open: how it runs on a real phone, real Safari and real Firefox,
  if the rain is calm enough, and if football is too easy or too hard.
- **Browser tests** are not in the repo. They are in `%TEMP%\pw` on the user's PC (`gate.sh` runs several, `k1` to `k9` cover the city overhaul)
  and may be gone after a clean-up. `clue` and `k1` depend on timing, so run them alone. Save screenshots there, never in the repo.
- **Checking phones:** compare the page width with the screen width you asked for. A phone browser widens the page by itself, so
  "nothing scrolls sideways" can pass while something sticks out.
- **New CV:** the user may send one: replace `public/Assets/Resume/Abdullah_Kamran_CV.pdf` and keep its name.
- **Main address:** `https://www.abdullahexe.online`. The one without `www` redirects to it.
- **Head tags** (icons and share image) are in `src/partials/head.html`. `public/share.jpg` is a 1200 by 630
  screenshot of the headline.
- **Game:** `city.html`, opened by clicking the blue block on the main page 4 times or typing `drive` on any page.
  `src/lib/car.ts` is the physics (tested), `src/data/city.ts` places every project from `projects.ts` by itself
  (tested), `src/three/city-scene.ts` draws the city, `src/three/city.ts` is the game loop and controls.
- **SkillBridge:** the user was project manager and external relations manager. A teammate wrote the code.
- **Sound:** `src/ui/sound.ts` makes every sound in code, off by default. Reuse `play()` in the game.
- **404 page:** reuses the 3D headline through `#hero`, `#headline` and an `h1`.
- **Where things are:** `src/lib/letters.ts` (letter physics, tested), `src/three/headline.ts` (3D scene, loaded
  only on the main page), `src/lib/render-projects.ts` (project cards), block and theme styles at the top of `src/style.css`.
- The 3D font is `src/assets/space-grotesk-bold.json` (A to Z, 0 to 9 and `.-&?!/_`). Reuse it for signs in the game.
- **Contact form:** Web3Forms (since 2.0.1, FormSubmit was too slow). The access key in `index.html` is public by
  design. A failed send offers a button that opens the visitor's own email app. Ask before sending real tests.
- **CV:** `public/Assets/Resume/Abdullah_Kamran_CV.pdf` is a copy of the Full Stack CV in the user's own CV folder.
