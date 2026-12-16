---
name: add-sketchbook-spread
description: Add a new spread to the sketchbook, or replace an existing one, from an artwork image that has a black frame drawn around the spread. Use when the user attaches a spread image (a Procreate export) and asks to add it, place it last, or redo a spread.
---

# Add a sketchbook spread

The user gives one PNG per spread: a transparent export with a hand-drawn black rectangle around the drawing. Each one becomes two pages, cropped **inside** the frame and split down the middle. The attachment's path is in the message (`[Attached image "…" is saved at: …]`).

Run everything from the repo root. The script uses the repo's own `sharp`, so it needs `pnpm install` to have run and nothing else.

## 1. Read the current state

Things move between sessions, so read before assuming:

- `src/app/(main)/components/SketchbookCard/pages.ts` holds the spread list (`sketchSpreads`), in book order.
- `public/home/sketchbook/` holds the pages as `sketch_<N>_left.webp` and `sketch_<N>_right.webp`.

For a **new** spread, `N` is the highest number there plus one. For a **replacement**, find the spread it redraws by comparing the image with the alt texts and existing pages, and keep that spread's number.

## 2. Crop and split, previews only

```sh
node .claude/skills/add-sketchbook-spread/spread.mjs "<attachment.png>" --out /tmp/sketch-spread-<N>
```

It finds the frame, crops a few pixels inside its innermost point and writes three previews. Read all three:

- `frame.png`: the source with the crop box in pink. The box must sit just inside the frame on all four sides.
- `edges.png`: the four crop edges (top, bottom, left, right), magnified, on green. No dark line may run along a strip. Marks crossing a strip are the drawing running to the edge, which is fine.
- `spread.png`: the two pages side by side on paper colour.

Exports so far are 2000×1418 and the box comes out at `197,139,1809,1267`, giving two pages of 806×1128. If the box is clearly off, or the script says it found no frame, pick the box from the image and pass `--box L,T,R,B`.

## 3. Write the pages

Same command with `--write <N>`:

```sh
node .claude/skills/add-sketchbook-spread/spread.mjs "<attachment.png>" --out /tmp/sketch-spread-<N> --write <N>
```

The encoding (quality 82, effort 6, alpha quality 62) matches the existing pages. Leave it: lossless transparency made the files two to three times larger.

## 4. List the spread

A replacement needs no code change unless what's drawn has changed.

For a new spread, in `pages.ts`:

- Add two imports after the last pair, named for what is on each page (`daisyPiggyBank`, `piggyBanks`).
- Add `{ left, right, alt }` at the end of `sketchSpreads`, unless the user names another place.
- `alt` is one sentence for the whole spread. Quote any lettering in curly quotes: `lettered “stuff in the kitchen”`.

Leave the blank spreads, the bookmark and the order alone unless asked. Check how `defaultBookmark` is worked out; if it counts from the end of the sketches, a new spread moves it, so say so.

## 5. Check

```sh
pnpm prettier --check "src/app/(main)/components/SketchbookCard/pages.ts"
pnpm typecheck
```

## 6. Report

- Embed `spread.png`.
- Give the two file names and sizes, and the page size.
- Quote the alt text so the user can change it.
- Say what was not checked, such as not having opened the book in a browser.

Don't commit unless asked. When asked, branch from the latest `origin/main` as `sketchbook/<subject>`, stage only `pages.ts` and the two page files (the working tree may hold unrelated changes), and write the message in the repo's style: `sketchbook: a piggy bank spread`.
