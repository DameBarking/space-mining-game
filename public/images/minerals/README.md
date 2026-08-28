# Mineral overlay sprites

Shared across every map (unlike the stone sprite, which is per-map).
Drop one PNG per mineral type named after `blocks.mineralType`, lowercased.
"Stone" itself doesn't belong here — it's never fetched through this path,
only through the per-map stone sprite (see ../maps/README.md):

    images/minerals/tin.png
    images/minerals/copper.png
    images/minerals/iron.png
    images/minerals/gold.png
    images/minerals/diamond.png

