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
    const serviceImages = [
        'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=1200&q=80',
        'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&q=80',
        'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&q=80',
        'https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1200&q=80',
        'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1200&q=80',
    ];
    const imageLayers = Array.from(browser.querySelectorAll('[data-service-image]'));
    let imageRequest = 0;
    let activeArea = null;

    const createButton = (className, label, id, number) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `${className} fa-row`;
        button.id = id;
        button.setAttribute('aria-pressed', 'false');
        button.dataset.label = label;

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

    const updateServiceImage = (service) => {
        if (!imageLayers.length || !service.image) return;
        const activeLayerIndex = imageLayers.findIndex((image) => image.classList.contains('active'));
        if (activeLayerIndex >= 0 && imageLayers[activeLayerIndex].dataset.source === service.image) return;

        const nextIndex = activeLayerIndex === 0 ? 1 : 0;
        const nextImage = imageLayers[nextIndex];
        const request = ++imageRequest;
        nextImage.dataset.source = service.image;

        const activate = () => {
            if (request !== imageRequest) return;
            imageLayers.forEach((image) => image.classList.toggle('active', image === nextImage));
        };

        nextImage.onload = activate;
        nextImage.onerror = () => {
            if (request === imageRequest) console.error('Service image failed to load.', service.image);
        };
        nextImage.src = service.image;
        if (nextImage.complete && nextImage.naturalWidth) activate();
    };

    let imageIndex = 0;
    const sourceLines = Array.from(source.querySelectorAll('.service-line-collapsible'));
    sourceLines.forEach((line, areaIndex) => {
        const id = line.id;
        const label = areaLabels.get(id);
        const summary = line.querySelector(':scope > .service-line-summary');
        const count = summary?.querySelector('.service-line-count')?.textContent.trim() || '';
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
            const image = serviceImages[imageIndex % serviceImages.length];
            imageIndex += 1;
            const serviceEntry = { id: serviceId, title, content, button, image };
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
        const button = createButton('service-browser-area', areaLabel, id, String(areaIndex + 1).padStart(2, '0'));
        if (count) {
            const countElement = document.createElement('span');
            countElement.className = 'fa-meta';
            countElement.textContent = count;
            button.insertBefore(countElement, button.querySelector('.fa-icon'));
            button.setAttribute('aria-label', `${areaLabel}, ${count}`);
        }
        areaButtons.set(id, button);
        areasHost.append(button);
        serviceAreas.push({ id, label: areaLabel, count, services, line, button });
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
        areaButtons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === area.id)));
        servicesHost.replaceChildren(...area.services.map((service) => service.button));
        servicesPanel.hidden = false;
        detailPanel.hidden = true;
        detailHost.replaceChildren();
        serviceButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
        if (updateLocation) updateHash(area.id);
    };

    const selectService = (service, { updateLocation = false, scroll = false } = {}) => {
        if (!activeArea || !activeArea.services.includes(service)) return;
        serviceButtons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === service.id)));

        detailHost.classList.remove('is-visible');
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
        updateServiceImage(service);
        window.requestAnimationFrame(() => detailHost.classList.add('is-visible'));
        if (updateLocation) updateHash(service.id);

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
