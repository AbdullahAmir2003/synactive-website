(() => {
    const views = new Map(
        Array.from(document.querySelectorAll('[data-page-view]'), (view) => [view.dataset.pageView, view])
    );
    if (!views.size) return;
    document.documentElement.classList.add('page-router-ready');

    const description = document.querySelector('meta[name="description"]');
    const navigationLinks = Array.from(document.querySelectorAll('.site-nav [data-view-link]'));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const PAGE_FADE_DURATION = 220;
    let activePage = 'home';
    let transitionTimer = 0;

    const snapToTop = () => {
        const root = document.documentElement;
        root.classList.add('route-switching');
        window.scrollTo(0, 0);
        window.requestAnimationFrame(() => root.classList.remove('route-switching'));
    };

    const revealTarget = (target) => {
        let details = target.closest('details');
        while (details) {
            details.open = true;
            details = details.parentElement?.closest('details') || null;
        }
    };

    const activateView = (view, target, fadeIn) => {
        views.forEach((candidate) => {
            candidate.classList.toggle('is-active', candidate === view);
            candidate.classList.remove('is-leaving', 'is-entering');
        });
        document.body.className = view.dataset.bodyClass || '';

        if (fadeIn) {
            view.classList.add('is-entering');
            window.requestAnimationFrame(() => {
                window.requestAnimationFrame(() => view.classList.remove('is-entering'));
            });
        }

        if (target) {
            revealTarget(target);
            if (target.closest('.page-view:not(.is-active)')) return;
            window.requestAnimationFrame(() => {
                target.scrollIntoView({
                    behavior: reducedMotion.matches ? 'auto' : 'smooth',
                    block: 'start',
                });
            });
        } else {
            snapToTop();
        }

        window.dispatchEvent(new CustomEvent('site:viewchange', { detail: { page: activePage } }));
    };

    const showPage = (page, target = null) => {
        const view = views.get(page) || views.get('home');
        if (!view) return;
        const previousView = Array.from(views.values()).find((candidate) => candidate.classList.contains('is-active'));
        const shouldFade = Boolean(previousView && previousView !== view && !reducedMotion.matches);

        if (transitionTimer) {
            window.clearTimeout(transitionTimer);
            transitionTimer = 0;
        }
        views.forEach((candidate) => candidate.classList.remove('is-leaving', 'is-entering'));

        activePage = view.dataset.pageView;

        document.title = view.dataset.pageTitle || document.title;
        if (description && view.dataset.pageDescription) {
            description.content = view.dataset.pageDescription;
        }

        navigationLinks.forEach((link) => {
            if (link.dataset.viewLink === activePage) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });

        const header = document.querySelector('.main-header');
        const menuButton = header?.querySelector('.menu-toggle');
        header?.classList.remove('is-collapsed');
        if (header) header.inert = false;
        header?.querySelector('.site-nav')?.classList.remove('is-open');
        menuButton?.setAttribute('aria-expanded', 'false');

        if (shouldFade) {
            previousView.classList.add('is-leaving');
            transitionTimer = window.setTimeout(() => {
                transitionTimer = 0;
                activateView(view, target, true);
            }, PAGE_FADE_DURATION);
        } else {
            activateView(view, target, false);
        }
    };

    const syncFromLocation = () => {
        const hash = decodeURIComponent(window.location.hash.slice(1));
        if (views.has(hash)) {
            showPage(hash);
            return;
        }

        const target = hash ? document.getElementById(hash) : null;
        const page = target?.closest('[data-page-view]')?.dataset.pageView || 'home';
        showPage(page, target);
    };

    syncFromLocation();

    document.addEventListener('click', (event) => {
        if (!(event.target instanceof Element) || event.defaultPrevented) return;
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        const link = event.target.closest('a[href]');
        if (!link || link.target || link.hasAttribute('download')) return;

        const url = new URL(link.href, window.location.href);
        if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash) return;

        const hash = decodeURIComponent(url.hash.slice(1));
        if (views.has(hash)) {
            event.preventDefault();
            if (url.href !== window.location.href) window.history.pushState({ page: hash }, '', url.href);
            showPage(hash);
            return;
        }

        const target = document.getElementById(hash);
        const page = target?.closest('[data-page-view]')?.dataset.pageView;
        if (!target || !page) return;

        event.preventDefault();
        if (url.href !== window.location.href) window.history.pushState({ page }, '', url.href);
        showPage(page, target);
    });

    window.addEventListener('popstate', syncFromLocation);
})();
