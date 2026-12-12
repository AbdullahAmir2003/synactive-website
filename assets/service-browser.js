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
        ['red-teaming', 'Red Teaming'],
        ['governance-risk-compliance', 'Governance, Risk and Compliance'],
        ['blue-teaming', 'Blue Teaming'],
        ['cybersecurity-consulting', 'Cybersecurity Consulting'],
    ]);
    const serviceAreas = [];
    const servicesById = new Map();
    const areaButtons = new Map();
    const serviceButtons = new Map();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let activeArea = null;
    let activeService = null;

    const createButton = (className, label, id, number) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `${className} fa-row`;
        button.id = id;
        button.setAttribute('aria-pressed', 'false');
        button.dataset.label = label;
        button.style.setProperty('--row-index', String(Number(number) - 1));

        const numberElement = document.createElement('span');
        numberElement.className = 'fa-num';
        numberElement.textContent = number;

        const labelElement = document.createElement('span');
        labelElement.className = 'fa-q';
        labelElement.textContent = label;

        const icon = document.createElement('span');
        icon.className = 'fa-icon';
        icon.setAttribute('aria-hidden', 'true');
        const vertical = document.createElement('span');
        vertical.className = 'fa-v';
        const horizontal = document.createElement('span');
        horizontal.className = 'fa-h';
        icon.append(vertical, horizontal);

        button.append(numberElement, labelElement, icon);
        return button;
    };

    const clearIds = (element) => {
        if (element.id) element.removeAttribute('id');
        element.querySelectorAll('[id]').forEach((child) => child.removeAttribute('id'));
    };

    const sourceLines = Array.from(source.querySelectorAll('.service-line-collapsible'));
    sourceLines.forEach((line, areaIndex) => {
        const id = line.id;
        const label = areaLabels.get(id);
        const summary = line.querySelector(':scope > .service-line-summary');
        const services = Array.from(line.querySelectorAll('.service-detail-collapsible')).map((service, serviceIndex) => {
            const serviceId = service.id;
            const title = service.querySelector('.service-detail-summary h3')?.textContent.trim();
            const content = service.querySelector('.service-detail-content');
            if (!serviceId || !title || !content) {
                console.error('Service browser skipped a service with incomplete source content.', service);
                return null;
            }

            const button = createButton('service-browser-option', title, serviceId, String(serviceIndex + 1).padStart(2, '0'));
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

        const areaLabel = label || summary.querySelector('h2')?.textContent.trim() || id;
        const button = createButton('service-browser-area', areaLabel, id, `${areaIndex + 1}.`);
        areaButtons.set(id, button);
        areasHost.append(button);
        serviceAreas.push({ id, label: areaLabel, services, line, button });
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

    const selectArea = (area, { updateLocation = false } = {}) => {
        activeArea = area;
        activeService = null;
        areaButtons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === area.id)));
        servicesHost.replaceChildren(...area.services.map((service) => service.button));
        servicesPanel.hidden = false;
        detailPanel.hidden = true;
        browser.classList.add('has-service');
        browser.classList.remove('has-detail');
        detailHost.classList.remove('is-visible');
        detailHost.replaceChildren();
        serviceButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
        if (updateLocation) updateHash(area.id);
    };

    const selectService = (service, { updateLocation = false, scroll = false } = {}) => {
        if (!activeArea || !activeArea.services.includes(service)) return;
        if (activeService?.id === service.id && !detailPanel.hidden) {
            activeService.button.setAttribute('aria-pressed', 'false');
            activeService = null;
            detailPanel.hidden = true;
            browser.classList.remove('has-detail');
            detailHost.classList.remove('is-visible');
            detailHost.replaceChildren();
            if (updateLocation) updateHash(activeArea.id);
            return;
        }

        activeService = service;
        serviceButtons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === service.id)));

        detailHost.classList.remove('is-visible');
        const title = document.createElement('h3');
        title.className = 'service-browser-service-title';
        title.id = 'selected-service-title';
        title.textContent = service.title;
        const titleRow = document.createElement('div');
        titleRow.className = 'service-browser-title-row';
        const copiedContent = Array.from(service.content.children).map((child) => {
            const copy = child.cloneNode(true);
            clearIds(copy);
            return copy;
        });
        const serviceHead = copiedContent.find((child) => child.matches('.service-detail-head'));
        const duration = serviceHead?.querySelector('.service-duration');
        duration?.remove();
        titleRow.append(title);
        if (duration) titleRow.append(duration);
        detailHost.replaceChildren(titleRow, ...copiedContent);

        detailPanel.setAttribute('aria-labelledby', title.id);
        detailPanel.hidden = false;
        browser.classList.add('has-detail');
        window.requestAnimationFrame(() => detailHost.classList.add('is-visible'));
        if (updateLocation) updateHash(service.id);

        if (scroll && window.matchMedia('(max-width: 860px)').matches) {
            detailPanel.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
        }
    };

    const reset = () => {
        activeArea = null;
        activeService = null;
        areaButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
        serviceButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
        servicesPanel.hidden = true;
        detailPanel.hidden = true;
        browser.classList.remove('has-service', 'has-detail');
        servicesHost.replaceChildren();
        detailHost.classList.remove('is-visible');
        detailHost.replaceChildren();
    };

    serviceAreas.forEach((area) => {
        area.button.addEventListener('click', () => {
            if (activeArea?.id === area.id && !servicesPanel.hidden) {
                reset();
                updateHash('services');
                return;
            }
            selectArea(area, { updateLocation: true });
            if (window.matchMedia('(max-width: 900px)').matches) {
                servicesPanel.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
            }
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
            selectArea(area);
            return;
        }

        reset();
    };

    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    syncFromLocation();
})();
