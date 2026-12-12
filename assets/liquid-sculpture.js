(() => {
    const root = document.querySelector('[data-liquid-sculpture]');
    const canvas = root?.querySelector('canvas');
    const hero = root?.closest('.hero');
    if (!root || !canvas || !hero) return;

    const context = canvas.getContext('2d', { alpha: true });
    if (!context) {
        console.error('Liquid sculpture could not start because 2D canvas is unavailable.');
        return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: 0, y: 0, speed: 0, active: false, lastX: 0, lastY: 0, lastTime: 0 };
    let particles = [];
    let pathSegments = 0;
    let tubeSegments = 0;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let frameId = 0;
    let visible = true;
    let lastFrame = 0;
    let elapsed = 0;

    const normalize = (x, y, z) => {
        const length = Math.hypot(x, y, z) || 1;
        return [x / length, y / length, z / length];
    };

    const resize = () => {
        const bounds = root.getBoundingClientRect();
        width = bounds.width;
        height = bounds.height;
        pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.max(1, Math.round(width * pixelRatio));
        canvas.height = Math.max(1, Math.round(height * pixelRatio));
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        const mobile = width < 680;
        pathSegments = mobile ? 90 : 144;
        tubeSegments = mobile ? 8 : 12;
        particles = [];

        for (let pathIndex = 0; pathIndex < pathSegments; pathIndex += 1) {
            const t = (pathIndex / pathSegments) * Math.PI * 2;
            const centerX = (Math.sin(t) + 2 * Math.sin(2 * t)) / 3;
            const centerY = (Math.cos(t) - 2 * Math.cos(2 * t)) / 3;
            const centerZ = -Math.sin(3 * t) / 3;
            const tangent = normalize(
                (Math.cos(t) + 4 * Math.cos(2 * t)) / 3,
                (-Math.sin(t) + 4 * Math.sin(2 * t)) / 3,
                -Math.cos(3 * t)
            );
            let normal = normalize(-tangent[1], tangent[0], 0);
            if (Math.hypot(tangent[0], tangent[1]) < 0.001) normal = [1, 0, 0];
            const binormal = normalize(
                tangent[1] * normal[2] - tangent[2] * normal[1],
                tangent[2] * normal[0] - tangent[0] * normal[2],
                tangent[0] * normal[1] - tangent[1] * normal[0]
            );

            for (let tubeIndex = 0; tubeIndex < tubeSegments; tubeIndex += 1) {
                const angle = (tubeIndex / tubeSegments) * Math.PI * 2;
                const tubeRadius = 0.08 + 0.045 * (0.5 + 0.5 * Math.sin(t * 2 + angle * 3));
                const aroundNormal = Math.cos(angle) * tubeRadius;
                const aroundBinormal = Math.sin(angle) * tubeRadius;
                particles.push({
                    x: centerX + normal[0] * aroundNormal + binormal[0] * aroundBinormal,
                    y: centerY + normal[1] * aroundNormal + binormal[1] * aroundBinormal,
                    z: centerZ + normal[2] * aroundNormal + binormal[2] * aroundBinormal,
                    pathIndex,
                    tubeIndex,
                    phase: Math.sin(pathIndex * 12.9898 + tubeIndex * 78.233) * 0.5 + 0.5,
                });
            }
        }

        if (reducedMotion) draw(0);
    };

    const draw = (time) => {
        if (!width || !height) return;
        context.clearRect(0, 0, width, height);

        const mobile = width < 680;
        const centerX = width * 0.5;
        const centerY = height * (mobile ? 0.36 : 0.38);
        const radius = Math.min(width * (mobile ? 0.5 : 0.47), height * (mobile ? 0.31 : 0.32));
        const rotation = time * 0.00016;
        const tilt = -0.37;

        const glow = context.createRadialGradient(centerX, centerY, radius * 0.12, centerX, centerY, radius * 1.18);
        glow.addColorStop(0, 'rgba(24, 178, 151, 0.13)');
        glow.addColorStop(0.58, 'rgba(14, 111, 97, 0.075)');
        glow.addColorStop(1, 'rgba(4, 36, 33, 0)');
        context.fillStyle = glow;
        context.beginPath();
        context.arc(centerX, centerY, radius * 1.18, 0, Math.PI * 2);
        context.fill();

        const projected = particles.map((particle) => {
            const rotatedX = particle.x * Math.cos(rotation) - particle.z * Math.sin(rotation);
            const rotatedZ = particle.x * Math.sin(rotation) + particle.z * Math.cos(rotation);
            const rotatedY = particle.y * Math.cos(tilt) - rotatedZ * Math.sin(tilt);
            const depth = particle.y * Math.sin(tilt) + rotatedZ * Math.cos(tilt);
            const breathing = 1 + 0.035 * Math.sin(particle.pathIndex * 0.08 + time * 0.00028);
            const perspective = 1 + depth * 0.17;
            let x = centerX + rotatedX * radius * breathing * perspective;
            let y = centerY + rotatedY * radius * breathing * perspective;

            if (pointer.active && !reducedMotion) {
                const dx = x - pointer.x;
                const dy = y - pointer.y;
                const distance = Math.hypot(dx, dy) || 1;
                const influence = Math.exp(-(distance * distance) / (radius * radius * 0.075));
                const flow = influence * (8 + pointer.speed * 22);
                x += (dx / distance - (dy / distance) * 0.46) * flow;
                y += (dy / distance + (dx / distance) * 0.46) * flow;
            }

            return { x, y, depth, phase: particle.phase, pathIndex: particle.pathIndex, tubeIndex: particle.tubeIndex };
        });

        context.save();
        context.globalCompositeOperation = 'lighter';
        context.lineWidth = 0.7;
        for (let tubeIndex = 0; tubeIndex < tubeSegments; tubeIndex += 1) {
            context.strokeStyle = tubeIndex % 3 === 0
                ? 'rgba(87, 222, 194, 0.13)'
                : 'rgba(52, 179, 157, 0.08)';
            context.beginPath();
            for (let pathIndex = 0; pathIndex < pathSegments; pathIndex += 1) {
                const point = projected[pathIndex * tubeSegments + tubeIndex];
                if (pathIndex === 0) context.moveTo(point.x, point.y);
                else context.lineTo(point.x, point.y);
            }
            context.closePath();
            context.stroke();
        }

        projected.sort((a, b) => a.depth - b.depth).forEach((point, index) => {
            const frontness = Math.max(0, point.depth);
            const alpha = 0.11 + frontness * 0.68;
            const size = 0.5 + frontness * 1.15 + point.phase * 0.35;
            context.fillStyle = `rgba(94, 232, 202, ${alpha})`;
            context.shadowColor = 'rgba(66, 218, 187, 0.68)';
            context.shadowBlur = frontness > 0.58 && index % 7 === 0 ? 8 : 0;
            context.beginPath();
            context.arc(point.x, point.y, size, 0, Math.PI * 2);
            context.fill();
        });
        context.restore();
    };

    const animate = (now) => {
        frameId = 0;
        if (!visible || document.hidden) return;
        elapsed += Math.min(now - lastFrame, 50);
        lastFrame = now;
        pointer.speed *= 0.9;
        draw(elapsed);
        if (!reducedMotion) frameId = window.requestAnimationFrame(animate);
    };
    const start = () => {
        if (frameId || !visible || document.hidden) return;
        lastFrame = performance.now();
        frameId = window.requestAnimationFrame(animate);
    };
    const stop = () => {
        if (frameId) window.cancelAnimationFrame(frameId);
        frameId = 0;
    };
    const onPointerMove = (event) => {
        const bounds = root.getBoundingClientRect();
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        const now = performance.now();
        if (pointer.active && pointer.lastTime) {
            const delta = Math.max(1, now - pointer.lastTime);
            pointer.speed = Math.min(1, Math.hypot(x - pointer.lastX, y - pointer.lastY) / delta * 20);
        }
        pointer.x = x;
        pointer.y = y;
        pointer.lastX = x;
        pointer.lastY = y;
        pointer.lastTime = now;
        pointer.active = true;
    };

    hero.addEventListener('pointermove', onPointerMove);
    hero.addEventListener('pointerleave', () => {
        pointer.active = false;
        pointer.speed = 0;
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
    });

    let resizeObserver;
    if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(root);
    } else {
        window.addEventListener('resize', resize);
    }

    let intersectionObserver;
    if ('IntersectionObserver' in window) {
        intersectionObserver = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) start();
            else stop();
        });
        intersectionObserver.observe(hero);
    } else {
        start();
    }

    window.addEventListener('pagehide', () => {
        stop();
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
    }, { once: true });

    resize();
    start();
})();
