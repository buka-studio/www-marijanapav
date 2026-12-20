# Radix and vaul to ui-sdk

Measured on 2026-12-20. "Before" is commit `06d6e26` (Radix + vaul, packages already updated). "After" is this branch. Both are production builds, measured back to back on the same machine.

## In short

Not worse where it counts, and not better either. Each ui-sdk component is larger than its Radix version when bundled alone, but the pages ship about the same JavaScript, because the sketchbook already brought the ui-sdk core and Radix, vaul and their helpers are gone. Speed is the same to the user. Two things cost more: the drawer opening, and the new tree.

| Question                                                        | Answer                                                                                                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| JavaScript a page downloads, migration alone                    | 7 to 11 kB less on every route (gzip). Stamps on a phone: 3 kB more                                                                    |
| Same, with the code card moved to the ui-sdk tree               | The tree is a 12 kB chunk (gzip) for the home page, so every route ends 1 to 5 kB above the old build, stamps on a phone 15 kB         |
| All client JavaScript the build emits                           | 24 kB more (gzip), 988 against 964 kB. 11 kB of that is the migration, 13 kB the tree                                                  |
| Each popup measured alone                                       | 2 to 3.5 times larger than its Radix version                                                                                           |
| Polymorphic components (`Button`, `Tag`, `TextLink`, `LinkBox`) | About 40% smaller, same speed                                                                                                          |
| Popup open speed                                                | Same, within 2 ms                                                                                                                      |
| Popup close                                                     | 15 to 30 ms sooner. The drawer 80 ms sooner: a spring now, a fixed 500 ms curve before                                                 |
| Slower                                                          | Drawer open uses about twice the CPU (28 against 12 ms over the whole animation). Mounting many toggles or tooltips at once costs more |
| Genie dialog open                                               | Same in Chromium (29 ms), a little faster in WebKit (22 against 28 ms)                                                                 |

## Bundle size per component

Each component bundled alone with the library code it needs, minified. React, motion and Next are left out. Every ui-sdk row includes the shared ui-sdk core, so rows do not add up: "All together" is the real combined cost.

| Component                           | Before min | After min | Before gzip | After gzip | Before brotli | After brotli | Change (brotli) |
| ----------------------------------- | ---------: | --------: | ----------: | ---------: | ------------: | -----------: | --------------: |
| Button                              |        4.9 |       2.9 |        2.19 |       1.40 |          2.00 |         1.26 |           −0.74 |
| Tag                                 |        4.2 |       2.2 |        1.89 |       1.08 |          1.73 |         0.98 |           −0.75 |
| TextLink                            |        4.1 |       2.0 |        1.80 |       0.99 |          1.66 |         0.91 |           −0.75 |
| LinkBox                             |        4.5 |       2.4 |        1.93 |       1.09 |          1.76 |         0.99 |           −0.77 |
| Toggle                              |        9.6 |      41.5 |        3.82 |      16.63 |          3.46 |        15.21 |          +11.75 |
| Tooltip                             |       56.6 |     108.5 |       20.30 |      41.03 |         18.00 |        36.82 |          +18.82 |
| HoverCard                           |       52.1 |     102.6 |       18.51 |      38.90 |         16.63 |        34.99 |          +18.36 |
| Popover                             |       70.6 |     157.5 |       25.20 |      58.36 |         22.32 |        52.49 |          +30.17 |
| Dialog                              |       45.8 |     149.0 |       15.76 |      54.92 |         14.14 |        49.51 |          +35.37 |
| Drawer                              |       75.5 |     158.9 |       24.05 |      58.23 |         21.60 |        52.22 |          +30.62 |
| FlipCard                            |        7.4 |      11.2 |        3.24 |       4.81 |          2.94 |         4.36 |           +1.42 |
| GenieDialog                         |       60.5 |     165.1 |       21.00 |      60.67 |         18.89 |        54.59 |          +35.70 |
| Code card tree                      |        5.9 |      89.4 |        2.07 |      33.68 |          1.86 |        30.47 |          +28.61 |
| **All together** (without the tree) |  **147.8** | **235.9** |   **48.18** |  **84.31** |     **42.18** |    **74.28** |      **+32.10** |

All sizes in kB. `Toggle` is not used anywhere in the app today. FlipCard grew because it gained swipe and focus that follows the flip. The code card was hand-written before; on a page that already has ui-sdk its real added cost is the 12 kB gzip chunk below, not the 34 kB shown here. The theme switch and the color switch are native radio inputs and add nothing: ui-sdk's segmented control would have added 31 kB gzip to every page.

## What a page downloads

JavaScript fetched on load plus five seconds, production server, gzip on the wire, in kB. "Migration" is the Radix to ui-sdk change alone. "Now" adds the ui-sdk tree in the code card, which other routes also fetch when they prefetch the home page.

| Route             | Before | Migration |   Now | Now against before | Files before | Files now |
| ----------------- | -----: | --------: | ----: | -----------------: | -----------: | --------: |
| `/` desktop       |  627.7 |     620.7 | 632.8 |               +5.1 |           28 |        29 |
| `/` phone         |  626.7 |     619.7 | 631.9 |               +5.1 |           26 |        27 |
| `/work` desktop   |  656.8 |     649.1 | 661.3 |               +4.6 |           29 |        30 |
| `/work` phone     |  651.3 |     643.7 | 655.9 |               +4.6 |           28 |        29 |
| `/contact`        |  623.7 |     616.8 | 628.9 |               +5.1 |           24 |        25 |
| `/stamps` desktop |  738.0 |     727.2 | 739.4 |               +1.4 |           29 |        30 |
| `/stamps` phone   |  738.0 |     740.7 | 752.9 |              +14.9 |           29 |        32 |

| Whole build     | Before | Migration |    Now |
| --------------- | -----: | --------: | -----: |
| Client JS files |     56 |        63 |     63 |
| Raw kB          | 2835.6 |    2839.4 | 2875.0 |
| Gzip kB         |  964.2 |     975.0 |  988.1 |

## Speed per component

Chromium, no CPU throttling, medians. "Mount" renders N copies at once: the time React spends in one go, and all main-thread work caused by it. "Shown" and "hidden" run from the input event to the popup being visible or gone. CPU is all main-thread work during the open or close.

| Component      |   N | Mount ms before |    after | Mount CPU ms before |    after | Shown ms before | after | Hidden ms before | after | Open CPU ms before |    after | Close CPU ms before | after |
| -------------- | --: | --------------: | -------: | ------------------: | -------: | --------------: | ----: | ---------------: | ----: | -----------------: | -------: | ------------------: | ----: |
| Button         | 200 |             9.0 |      8.9 |                14.6 |     14.4 |                 |       |                  |       |                    |          |                     |       |
| Button as link | 200 |             9.4 |      9.0 |                16.1 |     15.0 |                 |       |                  |       |                    |          |                     |       |
| Tag            | 200 |             4.8 |      4.8 |                 7.5 |      7.6 |                 |       |                  |       |                    |          |                     |       |
| Tag as link    | 200 |             5.5 |      5.4 |                 9.5 |      9.0 |                 |       |                  |       |                    |          |                     |       |
| TextLink       | 200 |             3.5 |      3.8 |                 5.9 |      6.6 |                 |       |                  |       |                    |          |                     |       |
| LinkBox        | 200 |             6.7 |      6.2 |                10.8 |     10.5 |                 |       |                  |       |                    |          |                     |       |
| Toggle         | 200 |             7.7 | **13.2** |                10.4 | **17.2** |                 |       |                  |       |                2.7 |      2.9 |                     |       |
| Tooltip        | 100 |            12.7 | **16.4** |                15.3 | **25.0** |            10.0 |   7.8 |            207.7 | 175.7 |               13.0 |     11.5 |                14.8 |  13.7 |
| HoverCard      | 100 |             8.8 |      6.7 |                11.5 |     10.3 |             9.4 |   7.9 |            190.9 | 175.1 |               11.6 |     11.0 |                13.2 |  12.8 |
| Popover        | 100 |             9.2 |      9.0 |                11.7 |     11.4 |             7.2 |   6.6 |            174.9 | 157.7 |               11.3 |     10.4 |                14.2 |  13.0 |
| Dialog         | 100 |             7.7 |      9.7 |                10.5 |     14.5 |             8.2 |   8.5 |            227.1 | 210.6 |               20.4 |     21.6 |                19.9 |  19.0 |
| Drawer         |  20 |             3.2 |      4.3 |                 4.9 |      6.6 |             7.3 |   8.0 |            526.7 | 444.1 |               12.2 | **27.9** |                33.5 |  26.6 |
| FlipCard       |  20 |             5.9 |      6.1 |                11.7 |     12.0 |                 |       |                  |       |               36.5 |     37.2 |                     |       |

Bold marks the rows that got slower by more than noise. For Toggle and FlipCard "open CPU" is one press and one flip.

## Real pages

| Flow                                                          |  Before |   After |
| ------------------------------------------------------------- | ------: | ------: |
| Genie dialog, click to first warp frame, first open, Chromium | 53.6 ms | 46.9 ms |
| Same, later opens (median of 7)                               | 29.3 ms | 29.1 ms |
| Genie dialog, Escape to first warp frame, Chromium            | 11.4 ms |  8.7 ms |
| Genie dialog, first open, WebKit                              |  176 ms |  140 ms |
| Same, later opens, WebKit                                     |   28 ms |   22 ms |
| Genie dialog, Escape to first warp frame, WebKit              |   21 ms |   19 ms |
| Stamps drawer open on a phone, 50% of the way                 |   83 ms |   83 ms |
| Same, 90%                                                     |  183 ms |  200 ms |
| Same, 99%                                                     |  367 ms |  317 ms |
| Stamps "existing stamp" card, hover to shown                  |    6 ms |    8 ms |
| Same, pointer leaves to hidden                                |  449 ms |  446 ms |

## Gestures

Sixteen touch gestures on the stamps drawer were replayed on both builds. All end the same way.

| Gesture on the stamps drawer (phone)    | Before                   | After               |
| --------------------------------------- | ------------------------ | ------------------- |
| Slow drag down 100 px, release          | stays open               | stays open          |
| Slow drag down past 25% of the height   | closes                   | closes              |
| Quick flick down                        | closes                   | closes              |
| Short flick, slow drag at 0.3 px/ms     | stays open               | stays open          |
| Drag up                                 | does not move            | does not move       |
| Sideways drag, drag on the stamp canvas | sheet does not move      | sheet does not move |
| Tap above the sheet, Escape             | closes                   | closes              |
| Two quick flicks                        | closes                   | closes              |
| Sheet starts following the finger       | after 10 px, with a jump | after 8 px, no jump |

| Info drawer inside the stamps drawer              | Before                    | After        |
| ------------------------------------------------- | ------------------------- | ------------ |
| Escape once / twice                               | closes info / closes both | same         |
| Drag or flick down                                | closes                    | closes       |
| Tap outside                                       | ignored                   | ignored      |
| Scrolling the table inside it with a 200 px swipe | moved 42 px               | moves 185 px |

| New: swipe on the feedback postcard (touch and pen) | Result                  |
| --------------------------------------------------- | ----------------------- |
| Fast swipe left or right                            | flips in that direction |
| Slow drag 200 px                                    | flips                   |
| Slow drag 100 px, short flick                       | springs back            |
| Vertical swipe, swipe that starts in the text field | ignored                 |
| Swipe that starts on the Flip button                | flips, no click         |
| Touch the card mid-flip                             | catches it              |
| Mouse drag                                          | does nothing, as before |

Button flips, interrupted flips and three quick flips trace the same curve as before.

## Behaviour that is different

| Where                                                                            | Before                                                         | After                                                                                                                                 |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Scroll lock while a dialog or drawer is open                                     | `overflow: hidden` on `body`, `pointer-events: none` on `body` | `overflow: hidden` on `html`, rest of the page `inert`                                                                                |
| Popups in the DOM                                                                | portalled to `body`                                            | in place, shown in the browser top layer                                                                                              |
| Dialog content                                                                   | no `aria-modal`                                                | `aria-modal="true"`                                                                                                                   |
| Genie dialog, focus after a flip                                                 | lost to `body`, Tab stuck on Flip                              | moves to the Flip button of the side now showing, Tab cycles text field, Send, Flip                                                   |
| Genie dialog opened by touch                                                     | focus on the Flip button                                       | focus on the dialog, which draws no ring                                                                                              |
| Genie dialog, page becomes inert after open                                      | at once                                                        | about 50 ms later                                                                                                                     |
| Popover after an outside click                                                   | focus on `body`                                                | focus back on the trigger                                                                                                             |
| Popover, Tab at the last element                                                 | loops inside                                                   | leaves the popover                                                                                                                    |
| HoverCard                                                                        | opens on any focus                                             | opens on keyboard focus only. Escape moves focus to the trigger                                                                       |
| Tooltip trigger                                                                  | no `type`                                                      | `type="button"`                                                                                                                       |
| Dialog trigger                                                                   | `aria-expanded`                                                | none                                                                                                                                  |
| Info drawer, focus on open                                                       | trigger                                                        | the sheet                                                                                                                             |
| Code card                                                                        | links and chevron buttons, each a tab stop                     | one tree: a single tab stop, arrow keys move and expand, Enter opens the link, locked folders are reachable and announced as disabled |
| Theme switch, color switch                                                       | separate buttons                                               | radio groups: one tab stop each, arrow keys change the choice                                                                         |
| Stamps: mouse-selected stamp, pointer on the "existing stamp" link, press Escape | stamp is deselected, focus on the stamp                        | stamp is deselected, focus on the site name link in the header                                                                        |

The last row is the one known regression. ui-sdk repairs focus when an open card disappears and picks the nearest focusable element. The fix belongs in how the stamp hands focus back when it is deselected, which is outside this migration.

Playwright WebKit gives the same list for the genie dialog, the wrappers and the stamps hover card. One extra there: a click on a hover card trigger used to close the card in WebKit and now leaves it open, as it always did in Chromium. On stamps the click still closes it in both.

Seen on both builds, so not from this change: in WebKit the postcard's computed opacity reads 1 for a single sample about 275 ms into a close, roughly once in every three or four closes.

## Not tested

- Real Safari. WebKit was Playwright's build.
- Drawer drags and postcard swipes in WebKit. They were driven through Chromium touch emulation only.
- Mouse drag on the drawer, the popover on a touch device at desktop width, keyboard Tab onto the hover card.
- The `Toggle`, `CardEffects` and `Gallery` code paths, which nothing renders.

## How it was measured

| What            | How                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bundle size     | esbuild, each wrapper as its own entry, minified, ES2022; gzip level 9 and brotli of the output                                                        |
| Page downloads  | Chromium DevTools network events for scripts, both builds served with `next start`                                                                     |
| Component speed | a scratch-only `/bench` route in each build; `Performance.getMetrics` deltas; 9 mounts and 14 open/close cycles per component, first 2 dropped, median |
| Real pages      | `performance.mark` calls added to scratch copies of both builds; pointer, touch and key input sent through Playwright and DevTools                     |
