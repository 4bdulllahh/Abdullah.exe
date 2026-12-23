# Abdullah.exe: notes for Claude

My portfolio at https://www.abdullahexe.online. A neo-brutalist site being rebuilt to be 3D, reactive
and fun, with a hidden driving game.

**At the start of each session, read every file in `global/` from my preferences repo:
https://github.com/4bdulllahh/coding-preferences.** Those are my rules for all projects.

**Read [handover.md](handover.md) before changing anything.**

## Project choices

| Choice    | This project                                                                 |
| --------- | ---------------------------------------------------------------------------- |
| Stack     | Vite, TypeScript, Tailwind 4, three.js for 3D. Real HTML pages, no framework |
| Data      | None. The contact form goes to Web3Forms, then my inbox                      |
| Languages | English only                                                                 |
| Themes    | Light (cream) by default, plus dark with neon blocks, with a switch          |
| Design    | Keep the brutalist look: hard shadows, thick black borders, neon blocks      |
| Shipping  | Vercel deploys every push to `main`. I approved pushing after each milestone |
| Version   | In `Abdullah.exe/package.json`                                               |
| Skills    | ponytail, i-have-adhd, ration, taste-skill, impeccable, web-asset-generator  |

## Rules that are easy to break

- **This site has a custom cursor on purpose.** It overrides my global rule. Not on touch screens.
- The Vercel root is the inner `Abdullah.exe/` folder. Keep `package.json` and `vercel.json` there.
- Keep page addresses (`/work.html` and so on) and `/Assets/Resume/Abdullah_Kamran_CV.pdf`.
- No inline scripts: the Content Security Policy in `vercel.json` blocks them.
- Robloxtrade is not my project. JackarooArena's code is private: link only to the live site.
- Respect "reduce motion", and check 390, 820 and 1440 px wide before pushing.

## Everyday commands (in `Abdullah.exe/`)

```
npm install
npm run dev
npm run check
```
