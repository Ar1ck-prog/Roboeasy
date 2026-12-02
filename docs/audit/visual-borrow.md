# Visual borrow: ideas from five reference sites

Branch `feature/visual-borrow`. The goal: take the best visual tricks and features of five reference sites that RoboEasy does not have yet, and build them again in the «Конструктор» design system. No code, texts, images, models, fonts, logos or brand colours were copied; every idea is rebuilt on our tokens and `components/ui`.

All five sites were opened in a real browser (the built-in browser of the Claude desktop app, then Playwright with the installed Chrome for screenshots: `npx tsx scripts/audit/visual-borrow-shots.mts refs`). BenchTwin opened this time (it answered with an error earlier). Screenshots are in `docs/audit/visual-borrow/references/` and are **not committed** (local only, see `.gitignore`).

## Inventory: idea → do we have it → decision

| Idea                                                                        | Site                               | Have it?      | Where we have it                                       | Decision                | Why                                                                                                   |
| --------------------------------------------------------------------------- | ---------------------------------- | ------------- | ------------------------------------------------------ | ----------------------- | ----------------------------------------------------------------------------------------------------- |
| 3D board from code, rotate, pinch/Ctrl-wheel zoom                           | Robotics Lab                       | yes           | `board-explorer.tsx`, `three/boards.ts`                | keep                    | already done the same way                                                                             |
| Views 3/4, top, front                                                       | Robotics Lab                       | yes           | `board-explorer.tsx` (`iso`/`top`/`front`)             | improve                 | add **bottom** view and **flip the board**                                                            |
| Take apart (parts rise)                                                     | Robotics Lab                       | yes           | `board-explorer.tsx` «Разобрать»                       | keep                    | the tray layout is used by the new assembly mode instead                                              |
| Callouts and pills                                                          | Robotics Lab, Learn ESP32          | yes           | `board-explorer.tsx`                                   | keep                    |                                                                                                       |
| Quiz «Find the part», first-try score                                       | Robotics Lab                       | yes           | `board-explorer.tsx`                                   | improve                 | add **hint** and **skip** (no points for them), same rules as assembly                                |
| **Assemble the board**: parts on a tray, drop each on its footprint, solder | Robotics Lab                       | no            | —                                                      | add                     | new mode on the board page, logic in `lib/electronics/assembly.ts`                                    |
| Numbered sections 01–04, sticky anchor nav, skip-link, «back to top»        | Robotics Lab                       | no            | —                                                      | add                     | board page: numbered sections, sticky nav with the current section                                    |
| Compare table of boards; click a row → board on the bench                   | Robotics Lab                       | no            | —                                                      | add                     | only our two boards (Uno, ESP32), numbers from the specs tab                                          |
| 3.3 V vs 5 V warning                                                        | Robotics Lab                       | partly        | ESP32 lead text, `pin_overvoltage` fault while running | add                     | a plain-words callout next to the comparison                                                          |
| The bench checks connections before power-up                                | Robotics Lab, BenchTwin («checks») | partly        | `sim.ts` reports faults **while running**              | improve                 | «Check before power-up» panel in the lab: static checks + a short dry run of the existing fault rules |
| Loading states «Building the board…»                                        | Robotics Lab, Learn ESP32          | partly        | a text pill in `board-explorer.tsx`                    | improve                 | `Skeleton` in our colours                                                                             |
| Lesson list with progress counter (0/20)                                    | Learn ESP32/Arduino                | partly        | mission pills in the lab, «Done» in the hub            | improve                 | numbered lesson rail with N/12 in the lab and on the board page                                       |
| Lesson tabs Overview / Pinout / Example / Parameters                        | Learn ESP32/Arduino                | partly        | mission card: story, goals, hint, «Show solution»      | improve                 | tabs in the mission card; Example merges «Show solution»                                              |
| Pins of the lesson highlighted on the board                                 | Learn ESP32/Arduino                | no            | —                                                      | add                     | rings on the 2D and 3D bench for the pins the mission uses                                            |
| «Try it yourself»: code + serial monitor with status                        | Learn ESP32/Arduino                | yes           | lab: editor, serial monitor, status chip               | keep                    |                                                                                                       |
| Keyboard scene control (WASD, Q/E, wheel) + hint line                       | Learn ESP32/Arduino                | no            | only R/Delete in the lab                               | add                     | WASD/Q/E/+/− when the scene has focus, hint line under the scene                                      |
| Help: controls and hotkeys                                                  | Learn ESP32/Arduino, Constructa    | no            | —                                                      | add                     | «Keyboard shortcuts» dialog (button and `?`)                                                          |
| Undo / Redo (Ctrl+Z / Ctrl+Y)                                               | Constructa                         | no            | —                                                      | add                     | lab history in `lib/electronics/history.ts`, depth 100                                                |
| Mini schematic inset next to the 3D scene                                   | Learn ESP32/Arduino                | partly        | the lab has a full 2D schematic view                   | keep                    | the 2D view already covers it                                                                         |
| Settings (quality, labels, sound)                                           | Learn ESP32/Arduino                | partly        | sound toggle in the lab                                | refuse for now (P2)     | see «Not taken»                                                                                       |
| Blueprint / schematic look of the scene                                     | Learn ESP32/Arduino                | no            | —                                                      | refuse for now (P2)     | see «Not taken»                                                                                       |
| Component catalogue                                                         | Learn ESP32/Arduino                | partly        | parts box in the lab with drawings                     | keep                    |                                                                                                       |
| ESP32 lessons: Wi-Fi, Bluetooth, ESP-NOW, touch                             | Learn ESP32                        | no            | —                                                      | refuse (P3)             | the interpreter has no radio; see plan below                                                          |
| Hero with an interactive 3D model and presets                               | Constructa                         | no (SVG hero) | `landing/hero-scene.tsx`                               | refuse for now (P2 «J») | would add three.js weight near the first screen                                                       |
| Cards whose mini animation replays on hover                                 | Constructa                         | no            | `#how` cards are static                                | refuse for now (P2 «I») | time went to P1; see plan                                                                             |
| Earth / Moon / Mars / zero-G                                                | Constructa                         | no            | —                                                      | refuse (P3 «L»)         | needs the SPIKE simulator core                                                                        |
| Cost comparison «starter kit vs 0 in the browser»                           | Constructa                         | no            | —                                                      | refuse (P3 «M»)         | no verified prices                                                                                    |
| Blocks ⇄ C++                                                                | Constructa                         | partly        | Blockly for SPIKE/WeDo lessons, not for Arduino        | refuse for now (P2 «K») | large; plan below                                                                                     |
| Gallery of community builds, «Notify me», FAQ, final CTA                    | Constructa                         | partly        | FAQ and CTA on the landing                             | keep                    |                                                                                                       |
| Start from a ready project (Traffic light, Night light…)                    | BenchTwin                          | yes           | the 12 missions with «Build it for me»                 | keep                    |                                                                                                       |
| Multimeter / probe                                                          | BenchTwin                          | partly        | hover shows the voltage of a pin while running         | keep                    |                                                                                                       |
| Mistakes cost nothing, checks explain                                       | BenchTwin                          | yes           | «Как в жизни» faults                                   | improve                 | via the pre-power check                                                                               |
| Teacher class page                                                          | BenchTwin                          | yes           | teacher dashboard (`/teacher`)                         | keep                    |                                                                                                       |
| KiCad/STL export                                                            | BenchTwin                          | no            | —                                                      | refuse                  | out of scope for a school lab                                                                         |

## Not taken, and why

- **P2 G (Blueprint scene), H (scene settings), I (hover cards), J (3D teaser on the landing), K (Blocks → C++ in the lab)** and **P3 L, M, N** were not done: the brief says to finish and verify all of P1 first, and «fewer, but perfect». P1 was large (six features across the board page and the lab). Plans for the next steps are in the final report.
- **Prices of boards and kits** (Robotics Lab, Constructa): we do not publish prices we cannot verify.
- **Boards we do not have** (Nano, Mega, Pico, …): the comparison lists only Uno and ESP32, the boards that exist in our lab and 3D pages.

## Skills and tools

| Skill / tool | Source | Stars / status | Why | Where used |
|---|---|---|---|---|
| `code-review` | built into Claude Code | official | review of the branch diff | final review (6 minor findings, all fixed) |
| `run` / built-in browser pane | built into the Claude desktop app | official | open the reference sites and our pages | phase 2, visual checks |
| `@playwright/test` + `@axe-core/playwright` | already in `devDependencies` (Microsoft, Deque) | official | screenshots, e2e, accessibility scan | `scripts/audit/visual-borrow-shots.mts`, `tests/e2e/electronics.spec.ts`, axe runs |
| `frontend-design` plugin | `anthropics/claude-plugins-official` | official | design quality checklist | offered for install (needs the user's click); the work followed `docs/design-system.md` instead |

Nothing was downloaded or installed into the project; no third-party skills.

## What was built (P1, all six items)

| Item | Where |
|---|---|
| A. Numbered sections, sticky anchor row, skip link, back to top | `components/electronics/page-sections.tsx`, `board-page.tsx` |
| B. Bottom view, flip over, «Assemble the board», Skeleton loading | `board-explorer.tsx`, `lib/electronics/assembly.ts` |
| C. Comparison of boards, 3.3 V / 5 V note, cards on phones | `board-compare.tsx`, `lib/electronics/board-facts.ts` |
| D. Check before power-up, highlight on the 2D and 3D bench | `lib/electronics/precheck.ts`, `lab.tsx` |
| E. Lesson rail with N/12, mission tabs, pins ringed on the bench | `lesson-rail.tsx`, `lab.tsx`, `bench.tsx`, `bench3d.tsx`, `missions.ts` |
| F. Keyboard scene control, shortcuts dialog, undo / redo | `lib/electronics/scene-keys.ts`, `shortcuts-dialog.tsx`, `lib/electronics/history.ts` |

Also: the quiz got a hint and a skip; a bug where deleting a part on the ESP32 bench switched it to the Uno was fixed (`removeFromDoc`).

## Checks

- Unit tests: new `electronics-assembly`, `electronics-history`, `electronics-board-facts`, `electronics-scene-keys`, `i18n-parity`; extended `electronics-circuit` (every check fires on its circuit, all 12 reference circuits pass clean) and `electronics-missions` (pins and texts in three languages).
- E2E: two new scenarios in `tests/e2e/electronics.spec.ts`; the two existing lab scenarios now use the Example tab.
- Full run: `npm run typecheck` clean; `npm test` 2065 passed, 1 skipped (it was 1 failing at the start, the `traffic` starter timeout); `npm run build` passes.
- `npm run e2e` (144 tests, desktop + tablet): every electronics, phone-layout and header-fit test passes on both profiles. Failing, and not caused by this branch:
  - `sign-in-new-device` (2) and `two-devices` (1): no `.env.local` here, so `NEXT_PUBLIC_SUPABASE_URL` is unset and the sign-in form never appears;
  - `video-debug` (2): Playwright's ffmpeg is not installed on this machine;
  - `fll-python` dictation (1): fails the same way on the base commit `9daa922`.
- Axe (serious / critical) on the board page (explore, quiz, assembly), the lab (pins tab, check, example, shortcuts), light and dark, and `kk` at 375 px: nothing in the new UI. One remaining finding is site-wide and outside this work: the mentor chat button's `aria-label` does not contain its visible text.
- WebGL: in and out of the board page five times: no «Too many active WebGL contexts», no canvases left behind.
- No horizontal scroll at 375 / 768 / 1440 px on the board pages and the lab (one at 768 px was found and fixed).
- First-load JS (gzip, measured from the prerendered HTML of `next build`): `/ru` 266.4 → 266.4 KB (0 %); `/ru/electronics` 303.2 → 303.6; board pages 304.2 → 331.1 (+8.8 %); lab 333.9 → 354.1 (+6 %). three.js stays a dynamic import.

## Decisions taken without asking

- Branch from `optimization` (not `main`): the 3D files had just been optimised there and would conflict otherwise. A PR to `main` will include those commits too.
- The site already has a skip link «to content» as the first Tab stop; the page's own «To the lessons» is the first stop inside the main content.
- The comparison lists only the Uno and the ESP32 (the boards we have), no prices.
- The ESP32 board page shows the lessons with a note: the missions run on the Uno for now.
- Pins of a mission ring on the bench only while its «Pinout» tab is open.
- The check before power-up never blocks the run, and the dry run is limited to 1 s of board time and 2 ms of real time per step.
- The pre-existing `traffic` starter test (5 s timeout, 6–8 s on a busy machine) got an explicit 30 s timeout; the assertion is unchanged.
- Lesson links on the board page do not prefetch (12 links to one page): in dev they queued ahead of the real navigation.
- Prettier: new files are formatted; files that were not Prettier-clean before (`missions.ts`, `lab.tsx`, `bench*.tsx`, the dictionary) were not reformatted, to keep the diff readable.

## For a human to check

- Kazakh texts (all new keys in `lib/i18n/electronics.ts`: `page`, `assembly`, `compare`, `precheck`, `keys`, `lessons`, the `overview` / `pins` of each mission).
- The comparison numbers against the datasheets (they match the «Specifications» tab, which is the source).
- Assembly on a real tablet: dragging small parts (LEDs) with a finger, and the 24 px numbered places close together on the Uno.
- 3D performance on a weak phone with the tray of 15 parts.

## Next steps (P2 / P3 not done)

- I (hover-replay cards on the landing): reuse the `#how` illustrations, CSS keyframes on `transform`/`opacity` restarted by toggling a class on `pointerenter`/`focus`, a static last frame under `prefers-reduced-motion`. No JS weight on the first screen.
- G (Blueprint) and H (scene settings): a `theme` switch for `buildWorkbench` (grid mat in `--ink-*` / `--sky-*`) and a settings popover stored as `roboeasy:scene:v1`.
- J (3D teaser): `next/dynamic` + IntersectionObserver around `BoardExplorer`'s stage with a poster image; must stay below the fold.
- K (Blocks → C++): a Blockly toolbox for the subset of `lib/electronics/lang.ts`, generated code parsed by our interpreter in tests.
- N (ESP32 Wi-Fi / touch lessons): the interpreter has no radio; touch pins could be simulated as a capacitance prop on a part. Needs a design pass first.
