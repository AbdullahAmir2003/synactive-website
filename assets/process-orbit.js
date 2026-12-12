(() => {
    document.querySelectorAll('[data-process-orbit]').forEach((showcase) => {
        const nodes = Array.from(showcase.querySelectorAll('[data-process-step]'));
        const panels = Array.from(showcase.querySelectorAll('.process-orbit-panel'));
        if (nodes.length !== panels.length || nodes.length === 0) return;

        const selectStep = (index) => {
            nodes.forEach((node, nodeIndex) => {
                const active = nodeIndex === index;
                node.classList.toggle('is-active', active);
                node.setAttribute('aria-pressed', String(active));
                panels[nodeIndex].classList.toggle('is-active', active);
            });
        };

        nodes.forEach((node, index) => {
            node.addEventListener('click', () => selectStep(index));
        });

        showcase.classList.add('is-enhanced');
    });
})();
