# Planet sprites

Drop planet PNGs in here to have them drift and slowly rotate across the
background on every page (see `js/background.js`).

## Naming

Name files `planet-01.png`, `planet-02.png`, `planet-03.png`, ... in order.
Up to 8 slots are checked by default (`planet-01.png` through
`planet-06.png`). If you have more than 6, bump `PLANET_SLOTS` at the top of
`js/background.js`.

Any slot you don't fill in is just skipped — nothing breaks if you only add
one or two, and the background looks fine (just stars + meteors) if the
folder is empty.

## Sizing

Any dimensions work. Each sprite is scaled down to a random target diameter
(roughly 6-15% of the smaller screen dimension) while keeping its original
aspect ratio, so a 64×64 pixel-art planet and a 512×512 render both work
fine. Transparent backgrounds (PNG with alpha) look best since the sprite
is drawn directly over the star field.

## How many show at once

Up to 3 planets are picked at random from whatever sprites load
successfully (`MAX_PLANETS_VISIBLE` in `js/background.js`). Each page load
re-picks a random subset if you have more than 3 sprites, so different
pages (or reloads) can show different planets.
