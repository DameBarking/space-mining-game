const updateClock = () => {
    const el = document.getElementById("status-time");
    if (!el) return;
    const now = new Date();
    el.textContent = now.toTimeString().slice(0, 8) + " SGT";
};
setInterval(updateClock, 1000);
updateClock();

const toggleNav = () => {
    document.getElementById("nav-toggle").classList.toggle("open");
    document.getElementById("nav-drawer").classList.toggle("open");
};

const formatDate = (isoString, fallback = "—") =>
    isoString ? new Date(isoString).toLocaleDateString() : fallback;