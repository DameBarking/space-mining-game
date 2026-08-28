let _blocksCache = null;

const loadBlockCatalogue = async () => {
    if (_blocksCache) return _blocksCache;
    try {
        const res = await fetch("/api/blocks", { headers: authHeaders() });
        if (!res.ok) throw new Error();
        _blocksCache = await res.json();
    } catch {
        _blocksCache = [];
    }
    return _blocksCache;
};

const blocksForMapLevel = (allBlocks, blockLevel) =>
    allBlocks
        .filter((b) => (b.level ?? 1) <= (blockLevel ?? 1))
        .sort((a, b) => (a.level ?? 1) - (b.level ?? 1));

const blocksForToolPower = (allBlocks, power) =>
    allBlocks
        .filter((b) => (b.requiredPower ?? 1) <= (power ?? 1))
        .sort((a, b) => (a.level ?? 1) - (b.level ?? 1));

const minableBlocksLabel = (power) => {
    const minable = blocksForToolPower(allBlocks, power);
    if (!minable.length) return "NONE";
    return minable
        .map((b) => (b.mineralType || "?").toUpperCase())
        .join(", ");
};

const oreIconUrl = (mineralType, mapName) =>
    (mineralType || "").toLowerCase() === "stone"
        ? `images/maps/${slugify(mapName)}/stone.png`
        : `images/minerals/${(mineralType || "ore").toLowerCase()}.png`;

const handleOreIconError = (imgEl) => {
    const placeholder = document.createElement("div");
    placeholder.className = "ore-icon-placeholder";
    placeholder.textContent = (imgEl.dataset.oreName || "?").charAt(0);
    imgEl.replaceWith(placeholder);
};