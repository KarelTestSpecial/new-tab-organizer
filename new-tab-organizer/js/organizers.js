// Single source of truth for the organizers (views) the extension supports.
// Letters are the identity: they key the storage keys, the nav order and the
// Chrome bookmark folder names ("Organizer A"). The number of organizers is
// user-configurable, so nothing below the helpers may hardcode a letter.

(function () {
    'use strict';

    const DEFAULT_COUNT = 6;
    const MAX_COUNT = 26;

    function toLetter(index) {
        return String.fromCharCode(65 + index); // 0 -> A
    }

    function letterToIndex(letter) {
        return String(letter || '').toUpperCase().charCodeAt(0) - 65;
    }

    function getOrganizerCount() {
        return new Promise((resolve) => {
            chrome.storage.local.get('settings', (data) => {
                const stored = data.settings && data.settings.organizerCount;
                let count = parseInt(stored, 10);
                if (isNaN(count)) count = DEFAULT_COUNT;
                count = Math.min(MAX_COUNT, Math.max(1, count));
                resolve(count);
            });
        });
    }

    // Default state (A on, B-E off) used for settings that have no explicit value.
    function defaultStartupEnabled(index) {
        return index === 0;
    }

    function defaultRowLayout(index) {
        void index;
        return false;
    }

    // Reads both the new list-shaped settings and the legacy per-letter booleans.
    function readSettingList(settings, name, fallback) {
        if (!settings) return [];
        const value = settings[name];
        if (Array.isArray(value)) return value.slice();
        const legacy = [];
        for (let i = 0; i < MAX_COUNT; i++) {
            const key = name + toLetter(i);
            if (typeof settings[key] === 'boolean') legacy.push(settings[key]);
            else break;
        }
        if (legacy.length === 0) return [];
        void fallback;
        return legacy;
    }

    function writeSettingList(target, name, list) {
        if (!target) return;
        target[name] = list.slice();
    }

    function storageKeyForView(view) {
        return view === 'A' ? 'panelsState' : 'panelsState_' + view;
    }

    function organizerFolderName(view) {
        return 'Organizer ' + view;
    }

    // Normalizes whatever this file or a previous version produced into a plain
    // file name, so callers only ever deal with panel.html.
    function viewFileName(view) {
        return 'panel' + view + '.html';
    }

    function isOrganizerFolderTitle(title, viewCount) {
        const names = new Set();
        for (let i = 0; i < viewCount; i++) names.add(organizerFolderName(toLetter(i)));
        return names.has(title);
    }

    function makePanelUrl(view) {
        return 'panel.html?view=' + view;
    }

    function enabledViews(count) {
        const views = [];
        for (let i = 0; i < count; i++) views.push(toLetter(i));
        return views;
    }

    function getOrganizerStorageKeys() {
        const keys = [];
        for (let i = 0; i < MAX_COUNT; i++) keys.push(storageKeyForView(toLetter(i)));
        return keys;
    }

    function startupValue(settings, index) {
        const legacy = settings ? settings['startup' + toLetter(index)] : undefined;
        if (typeof legacy === 'boolean') return legacy;
        const list = settings && settings.startupViews;
        if (Array.isArray(list) && typeof list[index] === 'boolean') return list[index];
        return defaultStartupEnabled(index);
    }

    function rowLayoutValue(settings, view) {
        const index = letterToIndex(view);
        const legacy = settings ? settings['layoutRow' + view] : undefined;
        if (typeof legacy === 'boolean') return legacy;
        const list = settings && settings.rowLayoutViews;
        if (Array.isArray(list) && typeof list[index] === 'boolean') return list[index];
        return defaultRowLayout(index);
    }

    function viewsForCount(count) {
        const views = [];
        for (let i = 0; i < count; i++) views.push(toLetter(i));
        return views;
    }

    // Both the "On startup" and "Row layout" settings are lists in storage but
    // are also written as startupA/layoutRowA for backwards compatibility.
    // Settings hold both shapes: `startupViews` / `layoutRowViews` for new code
    // and `startupA` / `layoutRowC` for anything that still reads per letter.
    function writeViewSetting(settings, name, list) {
        const listKey = name === 'startup' ? 'startupViews' : 'rowLayoutViews';
        settings[listKey] = list.map(Boolean);
        for (let i = 0; i < list.length; i++) {
            settings[name + toLetter(i)] = !!list[i];
        }
    }

    window.ORGANIZERS = {
        DEFAULT_COUNT,
        MAX_COUNT,
        toLetter,
        letterToIndex,
        getOrganizerCount,
        enabledViews,
        getOrganizerStorageKeys,
        defaultStartupEnabled,
        defaultRowLayout,
        readSettingList,
        writeSettingList,
        writeViewSetting,
        storageKeyForView,
        organizerFolderName,
        viewFileName,
        isOrganizerFolderTitle,
        makePanelUrl,
        startupValue,
        rowLayoutValue,
        viewsForCount
    };

    window.getStorageKeyForView = storageKeyForView;
    window.organizerFolderName = organizerFolderName;
    window.organizerViewFileName = viewFileName;

    // --- Organizer folders in Chrome Bookmarks --------------------------------
    // The same confirm text and ensure-folder sequence used to be copied in
    // Settings, the add-bookmark modal and the first-run upgrade dialog, with
    // small differences. One entry point keeps them honest.

    // Turns mirroring on or off. Mutates settings.useOrganizerFolders and calls
    // done(ok) when finished; ok is false when the user declined the confirm.
    // The caller persists and refreshes the UI.
    window.setOrganizerFoldersEnabled = function (enable, options) {
        const opts = options || {};
        const settings = opts.settings || {};
        const rootId = opts.rootId || settings.rootFolderId || '1';
        const done = opts.done || function () {};

        if (!enable) {
            settings.useOrganizerFolders = false;
            alert("Automatic folder moving is disabled. Your existing Organizer folders have NOT been removed.");
            if (window.syncUseOrganizerFolders) window.syncUseOrganizerFolders(false);
            done(true);
            return;
        }

        const names = window.getOrganizerViews().map((view) => 'Organizer ' + view).join(', ');
        const promptText = "We use the principle: What you see in the extension is what you have in Chrome.\n\nOne folder per organizer (" + names + ") will be created in Chrome Bookmarks. When you move panels via right-click or swap, the corresponding folders in Chrome will also be moved.\n\nDo you agree?";

        if (opts.confirm !== false && !confirm(promptText)) {
            if (window.syncUseOrganizerFolders) window.syncUseOrganizerFolders(Boolean(settings.useOrganizerFolders));
            done(false);
            return;
        }

        settings.useOrganizerFolders = true;
        if (window.syncUseOrganizerFolders) window.syncUseOrganizerFolders(true);

        window.ensureOrganizerFolders(rootId, () => {
            window.ensureSidebarFolder(rootId, settings, () => done(true));
        });
    };

    // --- Global helpers used by app.js, panels.js and settings_logic.js ---

    // Kept in sync with chrome.storage settings by renderOrganizerControls().
    window.organizerViews = [];

    window.getOrganizerViews = function () {
        if (window.organizerViews.length) return window.organizerViews.slice();
        return enabledViews(DEFAULT_COUNT);
    };

    window.isOrganizerFolderTitle = function (title) {
        return window.getOrganizerViews().some(view => organizerFolderName(view) === title);
    };

    window.getRowLayout = function (settings, view) {
        return rowLayoutValue(settings, view);
    };

    // List-shaped reads: one boolean per enabled organizer, in view order.
    window.getStartupViews = function (settings) {
        return getOrganizerViews().map((view) => startupValue(settings, letterToIndex(view)));
    };

    window.getRowLayoutViews = function (settings) {
        return getOrganizerViews().map((view) => rowLayoutValue(settings, view));
    };

    window.getOrganizerViewsForCount = viewsForCount;
    window.startupSettingValue = startupValue;
    window.rowLayoutSettingValue = rowLayoutValue;
    window.writeViewSetting = writeViewSetting;

    // swap selects only ever list the organizers that currently exist
    window.renderSwapOptions = function (select, views) {
        if (!select) return;
        const current = select.value;
        buildViewOptions(select, views, current);
    };

    // --- Settings UI rendering ---

    function buildCountOptions(select, currentCount) {
        select.innerHTML = '';
        for (let i = 1; i <= MAX_COUNT; i++) {
            const option = document.createElement('option');
            option.value = String(i);
            option.textContent = String(i);
            select.appendChild(option);
        }
        select.value = String(currentCount);
    }

    function buildViewOptions(select, views, selectedView) {
        select.innerHTML = '';
        views.forEach(view => {
            const option = document.createElement('option');
            option.value = view;
            option.textContent = 'Organizer ' + view;
            select.appendChild(option);
        });
        if (selectedView) select.value = selectedView;
    }

    function renderStartupAndLayout(container, views, name, isChecked) {
        container.innerHTML = '';
        views.forEach((view, index) => {
            const label = document.createElement('label');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.id = name + '-check-' + view;
            input.dataset.view = view;
            input.dataset.index = String(index);
            input.checked = isChecked(view, index);
            label.appendChild(input);
            label.appendChild(document.createTextNode(' ' + view));
            container.appendChild(label);
        });
    }

    // Both kinds of row are checkboxes, so the label markup is shared.
    function bindViewCheckboxes(container) {
        if (!container) return;
        container.querySelectorAll('input[type="checkbox"]').forEach(input => {
            input.addEventListener('change', () => {
                if (typeof window.onOrganizerViewSettingChanged === 'function') {
                    window.onOrganizerViewSettingChanged();
                }
            });
        });
    }

    window.bindOrganizerViewCheckboxes = bindViewCheckboxes;

    let startupToggleQueue = Promise.resolve();
    let startupFeedbackTimer = null;

    function applyNavLinkStartupState(link, view, isStartup) {
        link.classList.toggle('startup-view-link', isStartup);
        link.dataset.startup = isStartup ? 'true' : 'false';
        const stateText = isStartup
            ? 'Opens on startup (Ctrl+click to toggle)'
            : 'Not opened on startup (Ctrl+click to toggle)';
        link.title = 'Organizer ' + view + ' \u2014 ' + stateText;
        link.setAttribute(
            'aria-description',
            (isStartup ? 'Opens on startup.' : 'Does not open on startup.') + ' Control+click to toggle.'
        );
    }

    function announceStartupStatus(message) {
        let live = document.getElementById('sidebar-startup-live');
        if (!live) {
            live = document.createElement('span');
            live.id = 'sidebar-startup-live';
            live.className = 'visually-hidden';
            live.setAttribute('aria-live', 'polite');
            document.body.appendChild(live);
        }
        live.textContent = '';
        requestAnimationFrame(() => {
            live.textContent = message;
        });
    }

    function showStartupFeedbackTip(anchorEl, text) {
        if (!anchorEl) return;
        let tip = document.getElementById('sidebar-startup-feedback');
        if (!tip) {
            tip = document.createElement('div');
            tip.id = 'sidebar-startup-feedback';
            tip.className = 'info-tooltip-fixed startup-feedback-tooltip';
            document.body.appendChild(tip);
        }
        if (startupFeedbackTimer) {
            clearTimeout(startupFeedbackTimer);
            startupFeedbackTimer = null;
        }
        tip.textContent = text;
        const rect = anchorEl.getBoundingClientRect();
        const tipRect = tip.getBoundingClientRect();
        let left = rect.left + rect.width / 2 - tipRect.width / 2;
        if (left < 4) left = 4;
        if (left + tipRect.width > window.innerWidth - 4) {
            left = window.innerWidth - tipRect.width - 4;
        }
        let top = rect.bottom + 8;
        if (top + tipRect.height > window.innerHeight - 4) {
            top = Math.max(4, rect.top - tipRect.height - 8);
        }
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
        tip.classList.add('visible');
        startupFeedbackTimer = setTimeout(() => {
            tip.classList.remove('visible');
        }, 1800);
    }

    function pulseStartupLink(link, className) {
        if (!link) return;
        link.classList.remove('startup-toggled', 'startup-toggle-blocked');
        void link.offsetWidth; // restart CSS animation on repeated toggles
        link.classList.add(className);
        setTimeout(() => link.classList.remove(className), 400);
    }

    function toggleOrganizerStartup(view, link) {
        startupToggleQueue = startupToggleQueue.then(() => new Promise((resolve) => {
            chrome.storage.local.get('settings', (data) => {
                const settings = { ...(data.settings || {}) };
                const views = getOrganizerViews();
                const idx = views.indexOf(view);
                if (idx === -1) {
                    resolve();
                    return;
                }
                const list = views.map((v, i) => startupValue(settings, i));
                const currentlyEnabled = list[idx];
                // Keep at least one startup organizer enabled, matching Settings.
                if (currentlyEnabled && list.filter(Boolean).length <= 1) {
                    pulseStartupLink(link, 'startup-toggle-blocked');
                    showStartupFeedbackTip(link, 'At least one organizer must open on startup.');
                    announceStartupStatus('At least one organizer must open on startup.');
                    resolve();
                    return;
                }
                list[idx] = !currentlyEnabled;
                writeViewSetting(settings, 'startup', list);
                chrome.storage.local.set({ settings }, () => {
                    window.syncOrganizerStartupUI(settings);
                    pulseStartupLink(link, 'startup-toggled');
                    const msg = list[idx]
                        ? 'Organizer ' + view + ' will open on startup'
                        : 'Organizer ' + view + ' removed from startup';
                    showStartupFeedbackTip(link, msg);
                    announceStartupStatus(msg);
                    resolve();
                });
            });
        }));
    }

    window.syncOrganizerStartupUI = function (settings) {
        if (!settings) return;
        window.organizerSettingsSnapshot = settings;
        const views = getOrganizerViews();
        const nav = document.getElementById('sidebar-view-nav');
        if (nav) {
            nav.querySelectorAll('a[data-view]').forEach((link) => {
                const view = link.dataset.view;
                const index = views.indexOf(view);
                if (index !== -1) {
                    applyNavLinkStartupState(link, view, startupValue(settings, index));
                }
            });
        }
        const startupContainer = document.getElementById('startup-views-container');
        if (startupContainer) {
            startupContainer.querySelectorAll('input[type="checkbox"]').forEach((input, index) => {
                const view = input.dataset.view || views[index];
                const viewIndex = views.indexOf(view);
                if (viewIndex !== -1) {
                    input.checked = startupValue(settings, viewIndex);
                }
            });
        }
    };

    window.renderOrganizerSidebarNav = function (views, currentView, settings) {
        const nav = document.getElementById('sidebar-view-nav');
        if (!nav) return;
        const activeSettings = settings || window.organizerSettingsSnapshot || {};
        if (!nav.dataset.startupBound) {
            nav.dataset.startupBound = '1';
            nav.addEventListener('click', (e) => {
                if (!(e.ctrlKey || e.metaKey)) return;
                const link = e.target.closest('a[data-view]');
                if (!link || !nav.contains(link)) return;
                e.preventDefault();
                toggleOrganizerStartup(link.dataset.view, link);
            });
        }
        nav.innerHTML = '';
        views.forEach((view, index) => {
            const link = document.createElement('a');
            link.href = ORGANIZERS.makePanelUrl(view);
            link.id = 'nav-view-' + (letterToIndex(view) + 1);
            link.dataset.view = view;
            link.textContent = view;
            if (view === currentView) {
                link.classList.add('active-view-link');
                link.setAttribute('aria-current', 'page');
            }
            applyNavLinkStartupState(link, view, startupValue(activeSettings, index));
            nav.appendChild(link);
        });
    };

    window.renderOrganizerSettingsControls = function (views, settings) {
        const startupContainer = document.getElementById('startup-views-container');
        const layoutContainer = document.getElementById('layout-views-container');
        const countSelect = document.getElementById('organizer-count-select');
        const swap1 = document.getElementById('swap-select-1');
        const swap2 = document.getElementById('swap-select-2');

        if (countSelect) buildCountOptions(countSelect, views.length);
        if (startupContainer) {
            renderStartupAndLayout(startupContainer, views, 'startup', (view, index) => startupValue(settings, index));
        }
        if (layoutContainer) {
            renderStartupAndLayout(layoutContainer, views, 'layoutRow', (view, index) => {
                const legacy = settings ? settings['layoutRow' + view] : undefined;
                if (typeof legacy === 'boolean') return legacy;
                const list = settings && settings.rowLayoutViews;
                if (Array.isArray(list) && typeof list[index] === 'boolean') return list[index];
                return false;
            });
        }
        if (swap1) buildViewOptions(swap1, views, 'A');
        if (swap2) buildViewOptions(swap2, views, views[1] || 'B');

        bindViewCheckboxes(startupContainer);
        bindViewCheckboxes(layoutContainer);
    };
})();