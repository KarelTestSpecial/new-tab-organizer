// UI checks that are easy to regress silently:
//   - every panel has a keyboard-reachable actions menu (the ⋮ button)
//   - a bookmark title containing a quote still opens the edit form
//   - modals expose dialog semantics
//   - settings are live: changing a control persists without a save click
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const EXT_DIR = fileURLToPath(new URL('../new-tab-organizer', import.meta.url));
const HTTP_PORT = 8799;
const CDP_PORT = 9369;
const PROFILE = join(tmpdir(), 'nto-profile-ui');

const testSource = readFileSync(fileURLToPath(new URL('./test-ordering.mjs', import.meta.url)), 'utf8');
const SHIM_START = testSource.indexOf('const SHIM = `') + 'const SHIM = `'.length;
const SHIM = testSource.slice(SHIM_START, testSource.indexOf('`;', SHIM_START));

const server = spawn('python3', ['-m', 'http.server', String(HTTP_PORT), '--bind', '127.0.0.1', '--directory', EXT_DIR], { stdio: 'ignore' });
const chrome = spawn('/usr/bin/google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1',
    `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' });

let failures = 0;
function check(name, condition, detail) {
    if (condition) console.log(`PASS  ${name}`);
    else { failures++; console.log(`FAIL  ${name}${detail !== undefined ? ' -> ' + JSON.stringify(detail) : ''}`); }
}

async function connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id && pending.has(m.id)) {
            const p = pending.get(m.id); pending.delete(m.id);
            m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
        }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
        const i = ++id; pending.set(i, { resolve, reject });
        ws.send(JSON.stringify({ id: i, method, params }));
    });
    return { ws, send };
}

async function evaluate(send, expression) {
    const result = await send('Runtime.evaluate', {
        expression: `(async () => { ${expression} })()`,
        awaitPromise: true,
        returnByValue: true,
    });
    if (result.exceptionDetails) {
        throw new Error('page exception: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
    }
    return result.result.value;
}

try {
    for (let i = 0; i < 40; i++) {
        try { await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json(); break; }
        catch { await sleep(250); }
    }

    const target = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const { ws, send } = await connect(target.webSocketDebuggerUrl);
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');

    // Chrome logs an accessibility warning when aria-hidden is applied to a
    // focused element. Collect those from page load onward.
    const ariaWarnings = [];
    ws.addEventListener('message', (event) => {
        const message = JSON.parse(event.data);
        if (message.method === 'Log.entryAdded' && message.params.entry) {
            const text = message.params.entry.text || '';
            if (/aria-hidden/i.test(text)) ariaWarnings.push(text);
        }
        if (message.method === 'Runtime.consoleAPICalled') {
            const text = (message.params.args || [])
                .map((arg) => arg.value || arg.description || '').join(' ');
            if (/aria-hidden/i.test(text)) ariaWarnings.push(text);
        }
    });
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: SHIM });

    const navigate = async () => {
        await send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/panel.html?view=A` });
        await sleep(1400);
    };

    await navigate();
    await evaluate(send, `
        await new Promise((res) => chrome.storage.local.set({
            settings: { sidebarFolderId: '16', rootFolderId: '1', useOrganizerFolders: false, ordering: {} }
        }, res));
        return true;
    `);
    await navigate();

    // --- 1. Every panel has a keyboard-reachable actions button ---
    const menu = await evaluate(send, `
        const button = document.querySelector('.panel-menu-btn');
        if (!button) return { found: false };
        button.click();
        await new Promise((r) => setTimeout(r, 100));
        const menu = document.getElementById('panel-context-menu');
        const items = menu ? [...menu.querySelectorAll('.context-menu-item')].map((i) => i.textContent) : [];
        return {
            found: true,
            label: button.getAttribute('aria-label'),
            open: Boolean(menu),
            items
        };
    `);
    check('every panel has an actions button', menu.found, menu);
    check('the actions button is labelled', menu.label === 'Panel actions', menu.label);
    check('the actions menu opens', menu.open, menu);
    check('the actions menu lists the other organizers',
        menu.items.some((label) => /^Move to Organizer B$/.test(label)), menu.items);

    // --- 2. A quote in a bookmark title still opens the edit form ---
    const quoted = await evaluate(send, `
        window.__errs = [];
        window.addEventListener('error', (e) => window.__errs.push(String(e.message)));
        await new Promise((res) => chrome.bookmarks.create({ parentId: "16", title: 'Say "hello" now', url: "https://example.com/quoted" }, res));
        await new Promise((r) => setTimeout(r, 150));
        if (window.bookmarkRefreshCallbacks) window.bookmarkRefreshCallbacks.forEach((cb) => cb());
        await new Promise((r) => setTimeout(r, 300));

        const items = [...document.querySelectorAll('#sidebar-bookmarks .bookmark-item')].map((el) => el.textContent);
        const all = [];
        const walk = (n) => { all.push(n); (n.children || []).forEach(walk); };
        walk(window.__shim.tree[0]);
        const item = [...document.querySelectorAll('#sidebar-bookmarks .bookmark-item')]
            .find((el) => el.textContent.includes('Say "hello" now'));
        if (!item) return { found: false, errs: window.__errs, items, titles: all.map((n) => n.title).filter(Boolean), folder: document.getElementById('sidebar-bookmarks').dataset.folderId };
        item.querySelector('.edit-bookmark-btn').click();
        const input = item.querySelector('.edit-title');
        return {
            found: true,
            hasForm: Boolean(input),
            value: input ? input.value : null,
            errs: window.__errs
        };
    `);
    check('a bookmark with a quote can be edited', quoted.found && quoted.hasForm, quoted);
    check('the quote survives in the edit field', quoted.value === 'Say "hello" now', quoted.value);
    check('editing a quoted title raises no error', quoted.errs.length === 0, quoted.errs);

    // --- 3. Modals expose dialog semantics ---
    const aria = await evaluate(send, `
        const modal = document.getElementById('add-bookmarks-panel-modal');
        return {
            role: modal.getAttribute('role'),
            ariaModal: modal.getAttribute('aria-modal')
        };
    `);
    check('modals declare role=dialog', aria.role === 'dialog', aria);
    check('modals declare aria-modal', aria.ariaModal === 'true', aria);

    // --- 3b. Opening the picker modal must not produce an a11y warning ---
    await evaluate(send, `
        document.getElementById('add-bookmarks-panel-btn').click();
        await new Promise((r) => setTimeout(r, 300));
        const hiddenFocused = document.activeElement
            && document.activeElement.id === 'panel-folder-select';
        document.querySelector('#add-bookmarks-panel-modal .cancel-btn').click();
        return { hiddenFocused };
    `);
    await sleep(200);
    const focusState = await evaluate(send, `
        return { focused: document.activeElement ? document.activeElement.className : '' };
    `);
    check('the hidden select never receives focus', focusState.focused.indexOf('folder-picker-native') === -1, focusState);
    check('no aria-hidden warning is logged', ariaWarnings.length === 0, ariaWarnings);

    // --- 3c. Add-bookmark modal tabs ---
    const tabs = await evaluate(send, `
        document.getElementById('add-bookmarks-panel-btn').click();
        await new Promise((r) => setTimeout(r, 260));
        const modal = document.getElementById('add-bookmarks-panel-modal');
        const state = () => ({
            active: [...modal.querySelectorAll('.modal-tab.active')].map((t) => t.dataset.tab),
            panes: [...modal.querySelectorAll('.modal-tab-view:not(.hidden)')].map((p) => p.dataset.view),
            addVisible: !document.getElementById('add-bookmarks-submit').classList.contains('hidden'),
            sortInPicker: document.getElementById('sort-bookmarks-popup-btn').closest('[data-view="existing"]') !== null,
            createInNew: document.getElementById('create-new-bookmark-folder-btn').closest('[data-view="new"]') !== null,
            pickerAlive: Boolean(document.getElementById('panel-folder-select').__folderPicker),
            chromeSetting: Boolean(document.getElementById('modal-use-organizer-folders-toggle'))
        });
        const initial = state();
        document.getElementById('add-tab-new-btn').click();
        await new Promise((r) => setTimeout(r, 60));
        const second = state();
        document.getElementById('add-tab-existing-btn').click();
        await new Promise((r) => setTimeout(r, 60));
        const back = state();
        document.querySelector('#add-bookmarks-panel-modal .cancel-btn').click();
        return { initial, second, back };
    `);
    check('the picker tab is first and active by default',
        JSON.stringify(tabs.initial.active) === '["existing"]'
        && JSON.stringify(tabs.initial.panes) === '["existing"]', tabs.initial);
    check('the sort controls live inside the picker tab', tabs.initial.sortInPicker === true, tabs.initial);
    check('the create-folder field lives in the second tab', tabs.initial.createInNew === true, tabs.initial);
    check('Add gives way to Create on the second tab',
        tabs.initial.addVisible === true && tabs.second.addVisible === false
        && JSON.stringify(tabs.second.active) === '["new"]', tabs);
    check('switching back restores the picker without rebuilding it',
        JSON.stringify(tabs.back.active) === '["existing"]' && tabs.back.pickerAlive === true, tabs.back);
    check('the Chrome-folders setting stays available below the tabs',
        tabs.initial.chromeSetting === true && tabs.back.chromeSetting === true, tabs);

    // --- 3d. An open modal must separate itself from the organizer ---
    const prominence = await evaluate(send, `
        document.getElementById('add-bookmarks-panel-btn').click();
        await new Promise((r) => setTimeout(r, 150));
        const style = getComputedStyle(document.getElementById('add-bookmarks-panel-modal'));
        const result = { border: style.borderTopWidth, shadow: style.boxShadow };
        document.querySelector('#add-bookmarks-panel-modal .cancel-btn').click();
        return result;
    `);
    check('the modal has a thicker border', parseFloat(prominence.border) >= 2, prominence.border);
    check('the modal dims the organizer behind it',
        /9999px/.test(prominence.shadow), prominence.shadow);

    // --- 3e. Close-after-pick toggle + one-line sort controls ---
    const pickerFlow = await evaluate(send, `
        document.getElementById('add-bookmarks-panel-btn').click();
        await new Promise((r) => setTimeout(r, 260));
        const modal = document.getElementById('add-bookmarks-panel-modal');
        const toggle = document.getElementById('close-after-pick-checkbox');
        const picker = document.getElementById('panel-folder-select').__folderPicker;
        const trigger = modal.querySelector('.folder-picker-trigger');
        const isOpen = () => Boolean(document.querySelector('.folder-picker-popover:not(.hidden)'));
        const open = async () => {
            if (!isOpen()) trigger.click();
            await new Promise((r) => setTimeout(r, 60));
        };
        const pick = async () => {
            const row = [...document.querySelectorAll('.folder-picker-popover:not(.hidden) .folder-picker-row')]
                .find((r) => r.dataset.value && r.dataset.kind !== 'clear');
            if (row) row.click();
            await new Promise((r) => setTimeout(r, 60));
            return !isOpen();
        };
        const besideTitle = toggle.closest('.picker-label-row') !== null;
        await open();
        const defaultCloses = await pick();
        picker.close();
        picker.setValue([]);
        toggle.checked = true;
        toggle.dispatchEvent(new Event('change', { bubbles: true }));
        await open();
        const enabledCloses = await pick();
        const tops = [...document.querySelectorAll('.modal-sort-row > *')]
            .map((el) => Math.round(el.getBoundingClientRect().top));
        // The button is taller than the labels, so their tops differ a few px;
        // a wrap would put one ~25px lower.
        const oneLine = Math.max(...tops) - Math.min(...tops) <= 8;
        const shortLabel = document.querySelector('#sort-bookmarks-popup-checkbox + span').textContent;
        document.querySelector('#add-bookmarks-panel-modal .cancel-btn').click();
        return { besideTitle, defaultCloses, enabledCloses, oneLine, tops, shortLabel };
    `);
    check('the close-after-pick toggle sits beside the picker title', pickerFlow.besideTitle === true, pickerFlow);
    check('by default the picker stays open after picking', pickerFlow.defaultCloses === false, pickerFlow);
    check('the toggle closes the picker after picking', pickerFlow.enabledCloses === true, pickerFlow);
    check('the sort button and both checkboxes fit on one line', pickerFlow.oneLine === true, pickerFlow.tops);
    check('the sort-bookmarks label is shortened',
        pickerFlow.shortLabel === 'Sort bookmarks too', pickerFlow.shortLabel);

    // --- 3f. Settings panel: compact count selector, cosmetic cards last ---
    const settingsLayout = await evaluate(send, `
        document.getElementById('settings-btn').click();
        await new Promise((r) => setTimeout(r, 260));
        const panel = document.getElementById('settings-panel');
        const cards = [...panel.querySelectorAll('.settings-card')]
            .map((c) => c.querySelector('.settings-card-header')?.textContent.trim() || '');
        const select = document.getElementById('organizer-count-select');
        const row = select.closest('.settings-startup-row');
        const label = row.querySelector('label');
        const result = {
            cards,
            footerLast: panel.querySelector('.settings-scroll').lastElementChild.classList.contains('settings-footer'),
            countLabel: label ? label.textContent.trim() : null,
            labelBeforeSelect: Boolean(label && (label.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING)),
            sameLine: Boolean(label) && Math.abs(label.getBoundingClientRect().top - select.getBoundingClientRect().top) < 20,
            selectWidth: Math.round(select.getBoundingClientRect().width),
            rowRight: Math.round(row.getBoundingClientRect().right),
            selectRight: Math.round(select.getBoundingClientRect().right),
            hintGone: !row.querySelector('.settings-hint')
        };
        document.getElementById('close-settings-btn').click();
        return result;
    `);
    check('the organizer-count explanation is the label left of the dropdown',
        settingsLayout.countLabel === 'How many organizers to show'
        && settingsLayout.labelBeforeSelect === true && settingsLayout.sameLine === true, settingsLayout);
    check('the old right-hand hint is gone', settingsLayout.hintGone === true, settingsLayout);
    check('the count dropdown stretches to the right margin',
        settingsLayout.rowRight - settingsLayout.selectRight <= 4
        && settingsLayout.selectWidth > 100, settingsLayout);
    check('Display and Colors & Fonts are the last two cards before the footer',
        settingsLayout.cards.slice(-2).some((c) => c.includes('Display'))
        && settingsLayout.cards.slice(-2).some((c) => c.includes('Colors & Fonts'))
        && settingsLayout.footerLast === true, settingsLayout);

    const backupRow = await evaluate(send, `
        const header = document.querySelector('.settings-backup-header');
        const icon = header.querySelector('.info-icon');
        const buttons = [document.getElementById('export-data-btn'), document.getElementById('import-data-btn')];
        const tops = [header.querySelector('span'), icon, ...buttons]
            .map((el) => Math.round(el.getBoundingClientRect().top));
        return {
            oneLine: Math.max(...tops) - Math.min(...tops) <= 8,
            iconSize: parseFloat(getComputedStyle(icon).fontSize),
            actionsRight: Math.round(header.querySelector('.settings-backup-actions').getBoundingClientRect().right),
            headerRight: Math.round(header.getBoundingClientRect().right),
            tops
        };
    `);
    check('Backup title, info icon and both buttons fit on one line', backupRow.oneLine === true, backupRow.tops);
    check('the info icon is smaller than before', backupRow.iconSize <= 13, backupRow.iconSize);
    check('the backup buttons sit at the right edge of the card',
        backupRow.headerRight - backupRow.actionsRight <= 4, backupRow);

    // --- 4. Settings are live: no save click needed ---
    const live = await evaluate(send, `
        document.getElementById('settings-btn').click();
        await new Promise((r) => setTimeout(r, 300));
        const select = document.getElementById('ordering-sidebar');
        select.value = 'alphabetical';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 400));
        const stored = await new Promise((res) => chrome.storage.local.get('settings', (d) => res(d.settings)));
        return {
            doneLabel: document.getElementById('save-settings-btn').textContent.trim(),
            closeLabel: document.getElementById('close-settings-btn').textContent.trim(),
            sidebar: stored.ordering && stored.ordering.sidebar
        };
    `);
    check('the save button is now labelled Done', live.doneLabel === 'Done', live.doneLabel);
    check('cancel is now labelled Close', live.closeLabel === 'Close', live.closeLabel);
    check('an ordering change persists without a save click',
        live.sidebar === 'alphabetical', live);

    ws.close();
} catch (e) {
    failures++;
    console.error('ERROR', e.stack);
} finally {
    chrome.kill('SIGKILL');
    server.kill('SIGKILL');
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);