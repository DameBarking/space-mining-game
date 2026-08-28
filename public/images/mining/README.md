# Mining progress overlay sprites

7 sprites showing mining progress, overlaid on the block currently being
held down / mined. Named by stage, 1 (just started) through 7 (about to
complete):

    images/mining/stage-1.png
    images/mining/stage-2.png
    ...
    images/mining/stage-7.png

See `miningStageUrl()` in js/map.js — progress is mapped to a stage via
`Math.ceil(progress * 7)`, clamped to [1, 7].
