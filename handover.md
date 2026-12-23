# Abdullah.exe: handover

For the next Claude session. The user starts it with **"continue read the handover"**: read this
file, check `git status` and `git log --oneline -5`, say in 2 or 3 lines where things stand, then
carry on with the next milestone. The plan below is approved, including pushing to `main` after each one.

## Agreed choices

- **Main page:** headline, short about, 6 projects, skills highlights, short timeline, certificates, contact.
- **The 6:** JackarooArena, QRscape, DocSanitize, Typencut, HomingPigeon, Face-Tracking Laser.
- **New on Works:** JackarooArena, QRscape, Imbalance, ration. SkillBridge is left out: it is a fork and
  every commit is by abubakarzahid01. Add it only if the user says which part they made.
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

| # | Milestone | Size | Status |
| --- | --- | --- | --- |
| M1 | Contact form really sends | S | Done, delivery is slow |
| M2 | Vite and TypeScript base, same look | M | Done |
| M3 | All projects in one list, plus the new ones | M | Done |
| M4 | Design base: 3D blocks, light and dark | M | Done |
| M5 | Cursor, leaning buttons, smooth scroll, loading screen | M | Done |
| M6 | Smashable 3D headline. **Stop for review** | M | Done |
| M7 | Main page shortened | M | Done |
| M8 | Works page | M | Done |
| M9 | About, Skills and Logs | M | Done |
| M10 | Sound switch and 404 page. **Stop for review** | S | Done |
| M11 | Game: city, car, controls | M | Done |
| M12 | Game: buildings, landmarks, clue. **Stop for review** | M | Done |
| M13 | Device checks, speed, accessibility, icon, share image, README | M | Done |

## Current state

- **Next:** nothing planned. The site is version 2.0.0. The user still has to test on real phones and Safari,
  and may send a new CV: replace `public/Assets/Resume/Abdullah_Kamran_CV.pdf` and keep its name.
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
- **Contact form:** FormSubmit works (the user got the test message on 2026-12-23) but it is slow and often times
  out: that message took 27 minutes. A failed send offers a button that opens the visitor's own email app. Moving to
  Web3Forms is still a good idea and needs an access key from the user: post to `https://api.web3forms.com/submit`
  with `access_key` and `botcheck`, update the CSP in `vercel.json`, then ask before sending one real test.
