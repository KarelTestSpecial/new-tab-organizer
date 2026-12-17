// Modal behaviour that used to be missing: focus handling, Escape, backdrop
// close and a Tab trap. The page still shows and hides modals with the
// `hidden` class; this observes that and adds the rest.
(function () {
    'use strict';

    const FOCUSABLE = [
        'button:not([disabled])',
        '[href]',
        'input:not([disabled])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        '[tabindex]:not([tabindex="-1"])'
    ].join(', ');

    // Deleting a bookmark folder is destructive, so a stray click outside must
    // not dismiss it. It still has Cancel and Escape.
    const NO_BACKDROP_CLOSE = new Set(['delete-folder-modal']);

    let lastOutside = null;

    const allModals = () => Array.from(document.querySelectorAll('.modal'));

    const topModal = () => {
        const open = allModals().filter((modal) => !modal.classList.contains('hidden'));
        return open.length ? open[open.length - 1] : null;
    };

    const focusables = (modal) => Array.from(modal.querySelectorAll(FOCUSABLE))
        .filter((el) => el.offsetParent !== null);

    // Remember the element that was focused before a modal opened, so closing
    // can put the user back where they were.
    document.addEventListener('focusin', (event) => {
        if (!event.target.closest('.modal')) lastOutside = event.target;
    });

    const observer = new MutationObserver((records) => {
        records.forEach((record) => {
            const modal = record.target;
            const hidden = modal.classList.contains('hidden');
            const wasHidden = modal.dataset.wasHidden === '1';
            if (hidden === wasHidden) return;
            modal.dataset.wasHidden = hidden ? '1' : '0';

            if (hidden) {
                if (lastOutside && document.contains(lastOutside)) {
                    lastOutside.focus();
                    lastOutside = null;
                }
                return;
            }

            clampModalToViewport(modal);

            // Wait until the element is visible before focusing it. Prefer a
            // form field over the close button.
            setTimeout(() => {
                const preferred = modal.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])');
                const items = focusables(modal);
                if (preferred) preferred.focus();
                else if (items.length) items[0].focus();
            }, 0);
        });
    });

    allModals().forEach((modal) => {
        modal.dataset.wasHidden = modal.classList.contains('hidden') ? '1' : '0';
        observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
    });

    // Backdrop click. Uses click (not mousedown) so it cannot fall through to
    // whatever sits underneath the modal.
    document.addEventListener('click', (event) => {
        const target = event.target;
        if (target.classList && target.classList.contains('modal') && !NO_BACKDROP_CLOSE.has(target.id)) {
            target.classList.add('hidden');
        }
    });

    // Keep Tab inside the topmost open modal.
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Tab') return;
        const modal = topModal();
        if (!modal) return;
        const items = focusables(modal);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    // --- Movable modals ---
    // A modal with a `.modal-drag-handle` can be pulled aside so the organizer
    // underneath stays reachable. Once dragged, the position is kept as inline
    // left/top (clamped to the viewport) for the lifetime of the page.
    const DRAG_THRESHOLD = 3;

    function clampModalToViewport(modal) {
        if (!modal.style.left && !modal.style.top) return;
        const width = modal.offsetWidth;
        const height = modal.offsetHeight;
        if (!width || !height) return;
        const maxLeft = Math.max(0, window.innerWidth - width);
        const maxTop = Math.max(0, window.innerHeight - height);
        const left = Math.min(Math.max(0, parseFloat(modal.style.left) || 0), maxLeft);
        const top = Math.min(Math.max(0, parseFloat(modal.style.top) || 0), maxTop);
        modal.style.left = left + 'px';
        modal.style.top = top + 'px';
    }

    function placeModalAt(modal, left, top) {
        modal.style.transform = 'none';
        modal.style.left = left + 'px';
        modal.style.top = top + 'px';
        clampModalToViewport(modal);
    }

    function makeDraggable(modal, handle) {
        let drag = null;

        function start(event) {
            if (event.button !== undefined && event.button !== 0) return;
            if (event.target.closest && event.target.closest('button, input, select, textarea, a')) return;
            const rect = modal.getBoundingClientRect();
            drag = {
                startX: event.clientX,
                startY: event.clientY,
                startLeft: rect.left,
                startTop: rect.top,
                moved: false
            };
            if (event.preventDefault) event.preventDefault();
        }

        function move(clientX, clientY) {
            if (!drag) return;
            const dx = clientX - drag.startX;
            const dy = clientY - drag.startY;
            if (!drag.moved) {
                if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
                drag.moved = true;
                modal.classList.add('is-dragging');
            }
            placeModalAt(modal, drag.startLeft + dx, drag.startTop + dy);
        }

        function end() {
            if (!drag) return;
            const moved = drag.moved;
            drag = null;
            modal.classList.remove('is-dragging');
            if (moved) {
                // A drag can end over the backdrop; swallow the follow-up click
                // so it is not mistaken for a backdrop click and closes the modal.
                const swallow = (event) => {
                    event.stopPropagation();
                    event.preventDefault();
                };
                document.addEventListener('click', swallow, true);
                setTimeout(() => document.removeEventListener('click', swallow, true), 0);
            }
        }

        // Pointer events for real input, with mouse listeners as a fallback for
        // synthetic/legacy mousedown sequences.
        handle.addEventListener('pointerdown', (event) => {
            if (drag) return;
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            start(event);
            if (!drag) return;
            const onMove = (ev) => move(ev.clientX, ev.clientY);
            const onUp = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                end();
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });

        handle.addEventListener('mousedown', (event) => {
            if (drag) return;
            if (event.button !== 0) return;
            start(event);
            if (!drag) return;
            const onMove = (ev) => move(ev.clientX, ev.clientY);
            const onUp = () => {
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
                end();
            };
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
        });

        handle.addEventListener('dblclick', () => {
            // Restore the CSS-centred position.
            modal.style.left = '';
            modal.style.top = '';
            modal.style.transform = '';
        });
    }

    document.querySelectorAll('.modal-drag-handle').forEach((handle) => {
        const modal = handle.closest('.modal');
        if (modal) makeDraggable(modal, handle);
    });

    window.addEventListener('resize', () => {
        allModals().forEach((modal) => {
            if (!modal.classList.contains('hidden')) clampModalToViewport(modal);
        });
    });
})();