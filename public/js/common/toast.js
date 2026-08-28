const createToast = (elementId, durationMs) => {
    let toastTimer = null;
    return (message, isError = false) => {
        const toast = document.getElementById(elementId);
        toast.textContent = message;
        toast.classList.toggle("error", isError);
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("show"), durationMs);
    };
};
