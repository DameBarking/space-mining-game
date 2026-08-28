(() => {
    const canvas = document.getElementById("stars");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let width = 0;
    let height = 0;
    let stars = [];
    let planets = [];
    let meteors = [];

    const buildStars = () => {
        stars = Array.from({ length: 130 }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            size: Math.random() < 0.08 ? 2 : 1,
            brightness: 0.3 + Math.random() * 0.7,
            twinkleSpeed: 0.005 + Math.random() * 0.015,
            twinkleOffset: Math.random() * Math.PI * 2,
            speed: 0.05 + Math.random() * 0.1,
        }));
    };

    const drawStars = (t) => {
        for (const s of stars) {
            const tw =
                0.4 +
                0.6 * Math.abs(Math.sin(t * s.twinkleSpeed + s.twinkleOffset));
            ctx.fillStyle = `rgba(200,220,255,${tw * s.brightness})`;
            ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
            s.y += s.speed;
            if (s.y > height) {
                s.y = 0;
                s.x = Math.random() * width;
            }
        }
    };

    const PLANET_SLOTS = 6;
    const PLANET_DIR = "images/planets/";
    const MAX_PLANETS_VISIBLE = 3;

    const loadPlanetSprites = () => {
        if (PLANET_SLOTS === 0) return Promise.resolve([]);
        const loaded = [];
        let pending = PLANET_SLOTS;
        return new Promise((resolve) => {
            for (let i = 1; i <= PLANET_SLOTS; i++) {
                const img = new Image();
                const name = `planet-${String(i).padStart(2, "0")}.png`;
                img.onload = () => {
                    loaded.push(img);
                    if (--pending === 0) resolve(loaded);
                };
                img.onerror = () => {
                    if (--pending === 0) resolve(loaded);
                };
                img.src = PLANET_DIR + name;
            }
        });
    };

    const spawnPlanet = (sprite) => {
        const targetDiameter =
            Math.min(width, height) * (0.06 + Math.random() * 0.09);
        const aspect = sprite.naturalHeight / sprite.naturalWidth || 1;
        return {
            sprite,
            w: targetDiameter,
            h: targetDiameter * aspect,
            x: Math.random() * width,
            y: Math.random() * height * 0.8 + height * 0.05,
            driftX: (Math.random() < 0.5 ? -1 : 1) * (0.008 + Math.random() * 0.02),
            driftY: (Math.random() < 0.5 ? -1 : 1) * (0.003 + Math.random() * 0.006),
            opacity: 0.55 + Math.random() * 0.35,
        };
    };

    const drawPlanets = () => {
        for (const p of planets) {
            p.x += p.driftX;
            p.y += p.driftY;

            const margin = Math.max(p.w, p.h);
            if (p.x < -margin) p.x = width + margin;
            if (p.x > width + margin) p.x = -margin;
            if (p.y < -margin) p.y = height + margin;
            if (p.y > height + margin) p.y = -margin;

            ctx.save();
            ctx.globalAlpha = p.opacity;
            ctx.drawImage(
                p.sprite,
                p.x - p.w / 2,
                p.y - p.h / 2,
                p.w,
                p.h,
            );
            ctx.restore();
        }
    };

    let nextShowerAt = 0;
    let showerQueue = [];

    const scheduleNextShower = (t) => {
        nextShowerAt = t + 260 + Math.random() * 420;
    };

    const maybeStartShower = (t) => {
        if (t < nextShowerAt) return;
        const count = 3 + Math.floor(Math.random() * 5);
        showerQueue = Array.from(
            { length: count },
            (_, i) => t + i * (6 + Math.random() * 10),
        );
        scheduleNextShower(t + 300);
    };

    const spawnMeteor = () => {
        const fromLeft = Math.random() < 0.5;
        const startX = fromLeft
            ? Math.random() * width * 0.4
            : width * 0.6 + Math.random() * width * 0.4;
        const angle = Math.PI / 4 + (Math.random() * 0.3 - 0.15);
        const dir = fromLeft ? 1 : -1;
        const speed = 6 + Math.random() * 5;
        meteors.push({
            x: startX,
            y: -20 - Math.random() * 60,
            vx: Math.cos(angle) * speed * dir,
            vy: Math.sin(angle) * speed,
            len: 60 + Math.random() * 60,
        });
    };

    const drawMeteors = (t) => {
        maybeStartShower(t);
        while (showerQueue.length && t >= showerQueue[0]) {
            showerQueue.shift();
            spawnMeteor();
        }

        meteors = meteors.filter(
            (m) => m.x > -100 && m.x < width + 100 && m.y < height + 100,
        );

        for (const m of meteors) {
            const mag = Math.hypot(m.vx, m.vy) || 1;
            const tailX = m.x - (m.vx / mag) * m.len;
            const tailY = m.y - (m.vy / mag) * m.len;

            const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
            grad.addColorStop(0, "rgba(255,255,255,0.95)");
            grad.addColorStop(0.4, "rgba(200,220,255,0.5)");
            grad.addColorStop(1, "rgba(200,220,255,0)");
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            ctx.fillStyle = "rgba(255,255,255,0.95)";
            ctx.beginPath();
            ctx.arc(m.x, m.y, 1.6, 0, Math.PI * 2);
            ctx.fill();

            m.x += m.vx;
            m.y += m.vy;
        }
    };

    const resize = () => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
        buildStars();
    };
    window.addEventListener("resize", resize);
    resize();

    let t = 0;
    const tick = () => {
        ctx.clearRect(0, 0, width, height);
        t += 1;
        drawPlanets();
        drawStars(t);
        drawMeteors(t);
        requestAnimationFrame(tick);
    };

    loadPlanetSprites().then((sprites) => {
        if (sprites.length) {
            const count = Math.min(MAX_PLANETS_VISIBLE, sprites.length);
            const pool = [...sprites];
            for (let i = 0; i < count; i++) {
                const idx = Math.floor(Math.random() * pool.length);
                planets.push(spawnPlanet(pool.splice(idx, 1)[0]));
            }
        }
        scheduleNextShower(0);
        tick();
    });
})();