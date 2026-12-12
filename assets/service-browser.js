(() => {
    const browser = document.querySelector('[data-service-browser]');
    const source = document.querySelector('[data-service-source]');
    const areasHost = browser?.querySelector('[data-service-areas]');
    const servicesPanel = browser?.querySelector('[data-service-list]');
    const servicesHost = browser?.querySelector('[data-service-options]');
    const detailPanel = browser?.querySelector('[data-service-detail]');
    const detailHost = browser?.querySelector('[data-service-detail-content]');

    if (!browser || !source || !areasHost || !servicesPanel || !servicesHost || !detailPanel || !detailHost) {
        console.error('Service browser could not start because its required panels are missing.');
        return;
    }

    const areaLabels = new Map([
        ['red-teaming', 'Red teaming'],
        ['governance-risk-compliance', 'GRC'],
        ['blue-teaming', 'BT'],
        ['cybersecurity-consulting', 'Cyber consulting'],
    ]);
    const serviceAreas = [];
    const servicesById = new Map();
    const areaButtons = new Map();
    const serviceButtons = new Map();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let activeArea = null;

    const createButton = (className, label, id) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = className;
        button.id = id;
        button.textContent = label;
        button.setAttribute('aria-pressed', 'false');
        return button;
    };

    const clearIds = (element) => {
        if (element.id) element.removeAttribute('id');
        element.querySelectorAll('[id]').forEach((child) => child.removeAttribute('id'));
    };

    const sourceLines = Array.from(source.querySelectorAll('.service-line-collapsible'));
    sourceLines.forEach((line) => {
        const id = line.id;
        const label = areaLabels.get(id);
        const summary = line.querySelector(':scope > .service-line-summary');
        const count = summary?.querySelector('.service-line-count')?.textContent.trim() || '';
        const services = Array.from(line.querySelectorAll('.service-detail-collapsible')).map((service) => {
            const serviceId = service.id;
            const title = service.querySelector('.service-detail-summary h3')?.textContent.trim();
            const content = service.querySelector('.service-detail-content');
            if (!serviceId || !title || !content) {
                console.error('Service browser skipped a service with incomplete source content.', service);
                return null;
            }

            const button = createButton('service-browser-option', title, serviceId);
            button.setAttribute('aria-label', title);
            serviceButtons.set(serviceId, button);
            const serviceEntry = { id: serviceId, title, content, button };
            servicesById.set(serviceId, serviceEntry);
            service.removeAttribute('id');
            servicesHost.append(button);
            return serviceEntry;
        }).filter(Boolean);

        if (!id || !summary || !services.length) {
            console.error('Service browser skipped an area with incomplete source content.', line);
            return;
        }

        const button = createButton('service-browser-area', label || summary.querySelector('h2')?.textContent.trim() || id, id);
        if (count) {
            const countElement = document.createElement('span');
            countElement.className = 'service-browser-count';
            countElement.textContent = count;
            button.append(countElement);
        }
        areaButtons.set(id, button);
        areasHost.append(button);
        serviceAreas.push({ id, label: button.firstChild.textContent.trim(), count, services, line, button });
        line.removeAttribute('id');
    });

    if (serviceAreas.length !== areaLabels.size) {
        console.error(`Service browser expected ${areaLabels.size} areas but found ${serviceAreas.length}.`);
        return;
    }

    const updateHash = (id) => {
        const nextHash = `#${id}`;
        if (window.location.hash !== nextHash) window.history.pushState({ serviceBrowser: true }, '', nextHash);
    };

    const dispatchSelection = (selected) => {
        browser.dispatchEvent(new CustomEvent('service:selectionchange', {
            detail: { selected },
        }));
    };

    const selectArea = (area, { updateLocation = false } = {}) => {
        activeArea = area;
        areaButtons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === area.id)));
        servicesHost.replaceChildren(...area.services.map((service) => service.button));
        servicesPanel.hidden = false;
        detailPanel.hidden = true;
        detailHost.replaceChildren();
        serviceButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
        if (updateLocation) updateHash(area.id);
        dispatchSelection(false);
    };

    const selectService = (service, { updateLocation = false, scroll = false } = {}) => {
        if (!activeArea || !activeArea.services.includes(service)) return;
        serviceButtons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === service.id)));

        const title = document.createElement('h3');
        title.className = 'service-browser-service-title';
        title.id = 'selected-service-title';
        title.textContent = service.title;
        detailHost.replaceChildren(title);

        Array.from(service.content.children).forEach((child) => {
            const copy = child.cloneNode(true);
            clearIds(copy);
            detailHost.append(copy);
        });

        detailPanel.setAttribute('aria-labelledby', title.id);
        detailPanel.hidden = false;
        if (updateLocation) updateHash(service.id);
        dispatchSelection(true);

        if (scroll && window.matchMedia('(max-width: 860px)').matches) {
            detailPanel.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
        }
    };

    const selectAreaWithDefaultService = (area, { updateLocation = false, scroll = false } = {}) => {
        selectArea(area, { updateLocation });
        selectService(area.services[0], { scroll });
    };

    const reset = () => {
        activeArea = null;
        areaButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
        servicesPanel.hidden = true;
        detailPanel.hidden = true;
        servicesHost.replaceChildren();
        detailHost.replaceChildren();
        dispatchSelection(false);
    };

    serviceAreas.forEach((area) => {
        area.button.addEventListener('click', () => {
            selectAreaWithDefaultService(area, { updateLocation: true, scroll: true });
        });
    });

    servicesPanel.addEventListener('click', (event) => {
        const button = event.target.closest('.service-browser-option');
        if (!button) return;
        const service = servicesById.get(button.id);
        if (service) selectService(service, { updateLocation: true, scroll: true });
    });

    const syncFromLocation = () => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        const service = servicesById.get(id);
        if (service) {
            const area = serviceAreas.find((candidate) => candidate.services.includes(service));
            if (!area) return reset();
            selectArea(area);
            selectService(service, { scroll: true });
            return;
        }

        const area = serviceAreas.find((candidate) => candidate.id === id);
        if (area) {
            selectAreaWithDefaultService(area, { scroll: true });
            return;
        }

        if (!id || id === 'home' || id === 'services') {
            selectAreaWithDefaultService(serviceAreas[0]);
            return;
        }

        reset();
    };

    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    syncFromLocation();
})();
