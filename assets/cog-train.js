(() => {
    const TAU = Math.PI * 2;
    const N_MID = 16;
    const N_MIN = 9;
    const N_MAX = 44;
    const CREST = 0.22;
    const ROOT = 0.6;
    const DEDENDUM = 1.3;
    const ADD_MAX = 0.95;
    const V_REF = 18;
    const VEL_REF = 1200;
    const CRANK_BOOST = 8;
    const TAU_VEL = 0.05;
    const TAU_UP = 0.1;
    const TAU_DOWN = 0.45;
    const CLEAR_MIN = 2;
    const CLEAR_MOD = 0.18;
    const BEARINGS = 14;
    const LADDER = 6;
    const FAIL_LIMIT = 60;
    const MAX_COGS = 4000;
    const DENSITY = 80;
    const VARIATION = 23;
    const TOOTH_DEPTH = 100;
    const BASE_COLOR = '#EEFE00';
    const ACCENT_COLOR = '#00FFCF';
    const ACCENT_MIX = 52;
    const STROKE = 3;
    const HUB = 24;
    const SPOKES = 8;

    function mulberry32(seed) {
        return function () {
            seed |= 0;
            seed = (seed + 0x6d2b79f5) | 0;
            let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
            return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
        };
    }

    function buildTrain(width, height, size) {
        const random = mulberry32(1);
        const module = (2 * Math.max(8, size)) / N_MID;
        const addendum = (TOOTH_DEPTH / 100) * ADD_MAX * module;
        const gap = Math.max(CLEAR_MIN, CLEAR_MOD * module);
        const cogs = [];
        const pickTeeth = () => Math.min(
            N_MAX,
            Math.max(N_MIN, Math.round(N_MID * Math.pow(2, (VARIATION / 100) * (2 * random() - 1))))
        );
        const maxTeeth = Math.min(N_MAX, Math.round(N_MID * Math.pow(2, VARIATION / 100)));
        const cell = 2 * ((module * maxTeeth) / 2 + addendum) + gap;
        const grid = new Map();
        const cellKey = (x, y) => y * 100003 + x;
        let area = 0;

        const clearOf = (x, y, radius, skip) => {
            const tip = radius + addendum;
            const cellX = Math.floor(x / cell);
            const cellY = Math.floor(y / cell);
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const nearby = grid.get(cellKey(cellX + dx, cellY + dy));
                    if (!nearby) continue;
                    for (const index of nearby) {
                        if (index === skip) continue;
                        const cog = cogs[index];
                        const offsetX = x - cog.x;
                        const offsetY = y - cog.y;
                        const limit = tip + cog.rp + addendum + gap;
                        if (offsetX * offsetX + offsetY * offsetY < limit * limit) return false;
                    }
                }
            }
            return true;
        };

        const push = (cog) => {
            cogs.push(cog);
            const key = cellKey(Math.floor(cog.x / cell), Math.floor(cog.y / cell));
            const bucket = grid.get(key);
            if (bucket) bucket.push(cogs.length - 1);
            else grid.set(key, [cogs.length - 1]);
            const tip = cog.rp + addendum;
            const overlapX = Math.max(0, Math.min(width, cog.x + tip) - Math.max(0, cog.x - tip));
            const overlapY = Math.max(0, Math.min(height, cog.y + tip) - Math.max(0, cog.y - tip));
            area += Math.PI * tip * tip * ((overlapX * overlapY) / (4 * tip * tip));
        };

        const addRoot = () => {
            for (let attempt = 0; attempt < 300; attempt++) {
                const teeth = pickTeeth();
                const radius = (module * teeth) / 2;
                const x = random() * width;
                const y = random() * height;
                if (!clearOf(x, y, radius, -1)) continue;
                push({
                    x,
                    y,
                    rp: radius,
                    N: teeth,
                    theta: random() * TAU,
                    omega: (random() < 0.5 ? 1 : -1) * (V_REF / radius),
                    hash: random(),
                    parent: -1,
                });
                return true;
            }
            return false;
        };

        const tryPlace = () => {
            const parentIndex = Math.floor(random() * cogs.length);
            const parent = cogs[parentIndex];
            const startAngle = random() * TAU;
            let teeth = pickTeeth();
            for (let step = 0; step < LADDER; step++) {
                const radius = (module * teeth) / 2;
                const distance = parent.rp + radius;
                for (let bearing = 0; bearing < BEARINGS; bearing++) {
                    const angle = startAngle + (bearing / BEARINGS) * TAU;
                    const x = parent.x + Math.cos(angle) * distance;
                    const y = parent.y + Math.sin(angle) * distance;
                    if (x > 0 && x < width && y > 0 && y < height && clearOf(x, y, radius, parentIndex)) {
                        push({
                            x,
                            y,
                            rp: radius,
                            N: teeth,
                            theta: angle + Math.PI - (Math.PI - parent.N * (angle - parent.theta)) / teeth,
                            omega: -Math.sign(parent.omega) * (V_REF / radius),
                            hash: random(),
                            parent: parentIndex,
                        });
                        return true;
                    }
                }
                if (teeth === N_MIN) break;
                teeth = Math.max(N_MIN, Math.round(teeth * 0.7));
            }
            return false;
        };

        if (!addRoot()) return { cogs, addendum };
        let failures = 0;
        let guard = 0;
        while (area < (DENSITY / 100) * width * height && cogs.length < MAX_COGS && guard++ < 200000) {
            if (tryPlace()) {
                failures = 0;
            } else if (++failures > FAIL_LIMIT) {
                failures = 0;
                if (!addRoot()) break;
            }
        }
        return { cogs, addendum };
    }

    function radiusAt(angle, teeth, radius, addendum) {
        const toothPhase = ((angle * teeth) / TAU) % 1;
        const x = 2 * Math.min(toothPhase, 1 - toothPhase);
        const t = Math.max(0, Math.min(1, (x - CREST) / (ROOT - CREST)));
        const smooth = 1 - 2 * (t * t * (3 - 2 * t));
        const depth = smooth >= 0 ? 1 : DEDENDUM;
        return radius + addendum * depth * smooth;
    }

    function drawCog(context, cog, time, addendum) {
        const color = cog.hash < ACCENT_MIX / 100 ? ACCENT_COLOR : BASE_COLOR;
        const rotation = cog.theta + cog.omega * time;
        context.save();
        context.translate(cog.x, cog.y);
        context.rotate(rotation);
        context.strokeStyle = color;
        context.lineWidth = STROKE;
        context.lineJoin = 'round';
        context.shadowColor = color;
        context.shadowBlur = 4;

        const segments = cog.N * 8;
        context.beginPath();
        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * TAU;
            const radius = radiusAt(angle, cog.N, cog.rp, addendum);
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            if (i === 0) context.moveTo(x, y);
            else context.lineTo(x, y);
        }
        context.closePath();
        context.stroke();

        context.shadowBlur = 0;
        context.beginPath();
        context.arc(0, 0, (HUB / 100) * cog.rp, 0, TAU);
        context.stroke();
        const inner = (HUB / 100) * cog.rp;
        const outer = cog.rp - addendum * DEDENDUM;
        for (let spoke = 0; spoke < SPOKES; spoke++) {
            const angle = (spoke / SPOKES) * TAU;
            context.beginPath();
            context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
            context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
            context.stroke();
        }
        context.restore();
    }

    function init(host) {
        const canvas = host.querySelector('canvas');
        const context = canvas && canvas.getContext('2d');
        if (!context) {
            console.error('Cog Train: a 2D canvas context is unavailable.');
            return;
        }

        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let width = 0;
        let height = 0;
        let dpr = 1;
        let cogs = [];
        let addendum = 0;
        let clock = 0;
        let last = 0;
        let raf = 0;
        let rect = host.getBoundingClientRect();
        let pointerX = 0;
        let pointerY = 0;
        let pointerSeen = false;
        let previousX = NaN;
        let velocity = 0;
        let drive = 0;

        const readRect = () => {
            rect = host.getBoundingClientRect();
        };

        const render = () => {
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            context.clearRect(0, 0, width, height);
            for (const cog of cogs) drawCog(context, cog, clock, addendum);
        };

        const resize = () => {
            const nextWidth = Math.round(host.clientWidth);
            const nextHeight = Math.round(host.clientHeight);
            const nextDpr = Math.min(2, window.devicePixelRatio || 1);
            readRect();
            if (!nextWidth || !nextHeight) return;
            if (nextWidth === width && nextHeight === height && nextDpr === dpr) return;
            width = nextWidth;
            height = nextHeight;
            dpr = nextDpr;
            canvas.width = Math.max(1, Math.round(width * dpr));
            canvas.height = Math.max(1, Math.round(height * dpr));
            const size = Math.min(70, Math.max(34, Math.min(width, height) / 7));
            ({ cogs, addendum } = buildTrain(width, height, size));
            render();
        };

        const onPointerMove = (event) => {
            pointerX = event.clientX;
            pointerY = event.clientY;
            pointerSeen = true;
        };

        const frame = (now) => {
            raf = 0;
            if (!last) last = now;
            const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
            last = now;
            let target = 0;
            if (pointerSeen && dt > 0) {
                const localX = pointerX - rect.left;
                const localY = pointerY - rect.top;
                if (!Number.isNaN(previousX)) {
                    const rawVelocity = (localX - previousX) / dt;
                    velocity += (rawVelocity - velocity) * (1 - Math.exp(-dt / TAU_VEL));
                }
                previousX = localX;
                if (localX >= 0 && localX <= width && localY >= 0 && localY <= height) {
                    target = Math.max(-1, Math.min(1, velocity / VEL_REF));
                }
            }
            const tau = Math.abs(target) > Math.abs(drive) ? TAU_UP : TAU_DOWN;
            drive += (target - drive) * (1 - Math.exp(-dt / tau));
            const crank = (200 / 100) * CRANK_BOOST * drive;
            clock += dt * (100 / 50 + crank);
            render();
            raf = window.requestAnimationFrame(frame);
        };

        const start = () => {
            if (!reducedMotion && !raf && !document.hidden) {
                last = 0;
                previousX = NaN;
                raf = window.requestAnimationFrame(frame);
            }
        };

        const stop = () => {
            if (raf) window.cancelAnimationFrame(raf);
            raf = 0;
            last = 0;
        };

        const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
        const intersectionObserver = 'IntersectionObserver' in window
            ? new IntersectionObserver((entries) => {
                if (entries[0].isIntersecting) start();
                else stop();
            })
            : null;
        const onVisibilityChange = () => {
            if (document.hidden) stop();
            else start();
        };
        const cleanup = () => {
            stop();
            resizeObserver?.disconnect();
            intersectionObserver?.disconnect();
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('scroll', readRect, true);
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };

        resize();
        resizeObserver?.observe(host);
        intersectionObserver?.observe(host);
        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('scroll', readRect, { passive: true, capture: true });
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('pagehide', cleanup, { once: true });

        if (!intersectionObserver) start();
        if (reducedMotion) render();
    }

    document.querySelectorAll('[data-cog-train]').forEach(init);
})();
