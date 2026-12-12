(() => {
    const hosts = Array.from(document.querySelectorAll('[data-ambient-helix]'));
    if (!hosts.length) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const instances = hosts.map((host) => {
        const canvas = host.querySelector('canvas');
        const context = canvas?.getContext('2d', { alpha: true });
        if (!canvas || !context) {
            console.error('Ambient helix could not create its canvas context.');
            return null;
        }

        const accent = getComputedStyle(host).getPropertyValue('--accent').trim() || '#52d8bf';
        const state = {
            host,
            canvas,
            context,
            accent,
            frame: 0,
            visible: false,
            active: false,
            width: 0,
            height: 0,
            pixelRatio: 1,
            motionAllowed: !reducedMotion.matches,
        };

        const render = (time) => {
            const { context: ctx, width, height, pixelRatio } = state;
            if (!width || !height) return;
            ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
            ctx.clearRect(0, 0, width, height);

            const axisAngle = Math.PI * 0.75; // Upper-right toward lower-left.
            const axisX = Math.cos(axisAngle);
            const axisY = Math.sin(axisAngle);
            const normalX = -axisY;
            const normalY = axisX;
            const span = Math.min(
                Math.hypot(width, height) * 0.88,
                (width / Math.abs(axisX)) * 0.88,
                (height / Math.abs(axisY)) * 0.88
            );
            const radius = Math.min(width, height) * 0.145;
            const centerX = width * 0.52;
            const centerY = height * 0.51;
            const bars = width < 420 ? 30 : 42;
            const phase = reducedMotion.matches ? 0 : time * 0.00012;
            const barLength = Math.max(26, Math.min(width, height) * 0.155);
            const barHeight = Math.max(5, Math.min(width, height) * 0.018);

            for (let index = 0; index < bars; index++) {
                const progress = index / (bars - 1);
                const angle = progress * Math.PI * 4.3 + phase;
                const along = (progress - 0.5) * span;
                const orbit = Math.cos(angle) * radius;
                const depth = (Math.sin(angle) + 1) * 0.5;
                const x = centerX + axisX * along + normalX * orbit;
                const y = centerY + axisY * along + normalY * orbit;
                const scale = 0.74 + depth * 0.26;
                const alpha = 0.44 + depth * 0.56;

                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(axisAngle + Math.sin(angle) * 0.32);
                ctx.scale(scale, scale);
                ctx.globalAlpha = alpha;
                ctx.shadowColor = depth > 0.52 ? accent : 'rgba(210, 242, 238, .6)';
                ctx.shadowBlur = 12 + depth * 18;

                const metal = ctx.createLinearGradient(0, -barHeight, 0, barHeight);
                metal.addColorStop(0, '#ffffff');
                metal.addColorStop(0.13, '#b7ded8');
                metal.addColorStop(0.34, '#f0fffc');
                metal.addColorStop(0.55, '#244247');
                metal.addColorStop(0.78, accent);
                metal.addColorStop(1, '#365d5b');

                ctx.fillStyle = metal;
                ctx.beginPath();
                ctx.roundRect(-barLength / 2, -barHeight / 2, barLength, barHeight, barHeight / 2);
                ctx.fill();

                ctx.shadowBlur = 0;
                ctx.strokeStyle = 'rgba(248, 255, 254, .82)';
                ctx.lineWidth = 0.7;
                ctx.beginPath();
                ctx.moveTo(-barLength * 0.42, -barHeight * 0.18);
                ctx.lineTo(barLength * 0.42, -barHeight * 0.18);
                ctx.stroke();
                ctx.restore();
            }

            if (state.active && !reducedMotion.matches) {
                state.frame = window.requestAnimationFrame(render);
            }
        };

        const resize = () => {
            const bounds = host.getBoundingClientRect();
            state.width = bounds.width;
            state.height = bounds.height;
            state.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.max(1, Math.round(state.width * state.pixelRatio));
            canvas.height = Math.max(1, Math.round(state.height * state.pixelRatio));
            if (state.active) {
                window.cancelAnimationFrame(state.frame);
                render(performance.now());
            }
        };

        const sync = () => {
            const page = host.closest('[data-page-view]');
            const pageIsActive = !page || page.classList.contains('is-active') || !document.documentElement.classList.contains('page-router-ready');
            const shouldRun = state.visible && pageIsActive && !document.hidden;
            const motionAllowed = !reducedMotion.matches;
            if (shouldRun === state.active && motionAllowed === state.motionAllowed) return;
            state.active = shouldRun;
            state.motionAllowed = motionAllowed;
            window.cancelAnimationFrame(state.frame);
            state.frame = 0;
            if (state.active) render(performance.now());
        };

        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
        resize();

        return { state, sync };
    }).filter(Boolean);

    const intersectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            const instance = instances.find(({ state }) => state.host === entry.target);
            if (!instance) return;
            instance.state.visible = entry.isIntersecting;
            instance.sync();
        });
    }, { rootMargin: '80px' });

    instances.forEach(({ state }) => intersectionObserver.observe(state.host));

    const syncAll = () => instances.forEach(({ sync }) => sync());
    window.addEventListener('site:viewchange', syncAll);
    document.addEventListener('visibilitychange', syncAll);
    reducedMotion.addEventListener?.('change', syncAll);
})();
