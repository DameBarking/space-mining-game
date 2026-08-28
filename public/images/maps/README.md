# Map sprites

Each map needs its own base "stone" sprite (the block used for the
mineralType "Stone", and as the base layer under every mineral overlay).

## Naming

Drop a PNG per map at:

    images/maps/<mapName>/stone.png

e.g. `images/maps/lunar/stone.png` for the "Lunar Surface" map. The
map's `name` field, slugified (lowercased, spaces/punctuation collapsed to
hyphens — same convention as item sprites), is what map.js uses to build
this path — see `stoneSpriteUrl()` and `slugify()` in js/map.js (the
latter now lives in js/common/api.js, shared with the item-sprite lookup).

There's no separate "locked" sprite to supply: unexposed blocks reuse the
same stone sprite with a CSS `brightness(0.4)` filter applied (see
`.block.is-locked` in css/map.css), so one sprite per map covers both
states.

Mined blocks intentionally have no sprite at all. See `.block.is-mined`.
