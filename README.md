# Herdr neon-dashboard

A custom layout for the [Herdr](https://herdr.dev) desktop app: a restrained cyberpunk workspace with a near-black blue canvas, cyan stage navigation, a pixel-art header and a live map of what your agents are doing.

![Neon Dashboard](neon-dashboard/layouts/neon-dashboard.svg)

The image is an illustrative SVG matching the default composition, not a captured live session.

## What it is made of

```
neon-dashboard/
  layouts/   neon-dashboard.json, the window
  mods/      neon-brand (pixel header) and neon-node-map (the live map)
  themes/    neon-circuit
  RECIPE.md  the full design brief: regions, behaviour, build and the traps
```

- **`neon-brand`** draws the `DestorDev` header as a deterministic mixed-case 4x7 rectangle bitmap in `#f9f803c0`, so it needs no installed font. It keeps picker search, the width-derived sidebar resize and the mouse-down propagation guards of the mod it replaces.
- **`neon-node-map`** is the live map: spaces, tabs and agents as three lanes of cards. Each lane remembers its actual active key separately from the keyboard candidate, so an external Herdr selection change is followed instead of fought. Lane arrows are circular item navigation with a real `position/total` counter, and PageUp/PageDown moves the internal 12-card window.
- **Flow highlights** are gated on real agent records, never on aggregate space or tab status, and use bounded native motion that only runs while it is drawn.

## Install

Herdr treats `~/.config/herdr-app/AGENTS.md` as its contract: it redraws itself from those files while running, so copying a layout or a mod applies it live.

```sh
cp neon-dashboard/layouts/neon-dashboard.json  ~/.config/herdr-app/layouts/
cp -r neon-dashboard/mods/neon-brand           ~/.config/herdr-app/mods/
cp -r neon-dashboard/mods/neon-node-map        ~/.config/herdr-app/mods/
cp neon-dashboard/themes/neon-circuit.json     ~/.config/herdr-app/themes/
```

Then check both mods and switch:

```sh
herdr-app check ~/.config/herdr-app/mods/neon-brand
herdr-app check ~/.config/herdr-app/mods/neon-node-map
herdr-app do layout.switch --name neon-dashboard
```

The shipped `main` layout is untouched: `ctrl-shift-l` cycles, and deleting these files removes the layout.

## Notes that cost build iterations

- Keep the shipped coupling IDs (`sidebar`, `tabs`, `main`, `panel`, `panel-body`, `files`, `changes`). Renaming them breaks the mods this layout reuses.
- The header mod must keep the picker search, the width-derived sidebar resize behaviour, macOS spacing and the mouse-down propagation guards.
- Native `.loop` runs only while its element is drawn, which is what makes the flow highlights free when the window is idle.
- Editing a mod's `main.js` hot-reloads the render but does not re-run `init`, so one-time work must also start lazily from `render`.
- On Windows the system draws no window buttons; the header here draws minimize, maximize and close itself, so `titlebar: "none"` is safe in this layout — do not copy that field into a layout whose bar does not.

## Design brief

`neon-dashboard/RECIPE.md` is the brief this was built from and is kept up to date: what you see, how it behaves, what it is built from, and what tripped the build up.
