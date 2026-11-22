// Regression for the maintenance "Sort folders" button and for the source order
// shown by the Add New Bookmark Panel picker.
//
// The user's root is an arbitrary Chrome folder id (not '1'). Its children are
// deliberately NOT alphabetical, so both the picker order and the sort result
// are observable. Drives the real page in headless Chrome over HTTP with a
// chrome.* shim whose move() follows Chrome's remove-then-insert semantics.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const EXT_DIR = fileURLToPath(new URL('../new-tab-organizer', import.meta.url));
const HTTP_PORT = 8797;
const CDP_PORT = 9367;
const PROFILE = join(tmpdir(), 'nto-profile-maint');

const SHIM = `
(() => {
    const clone = (v) => v === undefined ? v : JSON.parse(JSON.stringify(v));
    const store = (() => {
        try { const raw = sessionStorage.getItem('__shim_store'); if (raw) return JSON.parse(raw); } catch (e) {}
        return {};
    })();
    const persist = () => { try { sessionStorage.setItem('__shim_store', JSON.stringify(store)); } catch (e) {} };

    const tree = [{
        id: '0', title: '', children: [
            { id: '7666', title: 'Mijn Root', parentId: '0', children: [
                { id: '100', title: 'Zulu', parentId: '7666' },
                { id: '200', title: 'bookmark-z', parentId: '7666', url: 'https://z.example/' },
                { id: '101', title: 'Alpha', parentId: '7666' },
                { id: '201', title: 'bookmark-a', parentId: '7666', url: 'https://a.example/' },
                { id: '102', title: 'Mike', parentId: '7666' }
            ] }
        ]
    }];

    const allNodes = (nodes, out) => {
        const acc = out || [];
        (nodes || []).forEach((n) => { acc.push(n); if (n.children) allNodes(n.children, acc); });
        return acc;
    };
    const find = (id) => allNodes(tree).find((n) => n.id === String(id));
    window.__moveCalls = [];

    const local = {
        get(keys, cb) {
            const out = {};
            const add = (k) => { if (k in store) out[k] = clone(store[k]); };
            if (keys === null || keys === undefined) Object.keys(store).forEach(add);
            else if (typeof keys === 'string') add(keys);
            else if (Array.isArray(keys)) keys.forEach(add);
            else if (typeof keys === 'object') Object.keys(keys).forEach((k) => {
                if (k in store) out[k] = clone(store[k]); else out[k] = keys[k];
            });
            setTimeout(() => cb && cb(out), 0);
        },
        set(obj, cb) { Object.keys(obj).forEach((k) => { store[k] = clone(obj[k]); }); persist(); setTimeout(() => cb && cb(), 0); },
        remove(keys, cb) { (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete store[k]); persist(); setTimeout(() => cb && cb(), 0); },
        clear(cb) { Object.keys(store).forEach((k) => delete store[k]); persist(); setTimeout(() => cb && cb(), 0); }
    };

    window.chrome = {
        runtime: {
            id: 'test-extension', lastError: undefined,
            getURL: (p) => location.origin + '/' + p,
            getManifest: () => ({ manifest_version: 3 }),
            onMessage: { addListener() {} }, onInstalled: { addListener() {} }
        },
        storage: { local, onChanged: { addListener() {} } },
        bookmarks: {
            getTree(cb) { setTimeout(() => cb(clone(tree)), 0); },
            getChildren(id, cb) {
                const node = find(id);
                setTimeout(() => cb(node && node.children ? clone(node.children) : []), 0);
            },
            getSubTree(id, cb) { const n = find(id); setTimeout(() => cb(n ? [clone(n)] : []), 0); },
            get(ids, cb) {
                const list = Array.isArray(ids) ? ids : [ids];
                setTimeout(() => cb(list.map(find).filter(Boolean)), 0);
            },
            search(q, cb) { setTimeout(() => cb([]), 0); },
            create(obj, cb) {
                const node = { id: 'n' + Date.now(), title: obj.title, parentId: String(obj.parentId), url: obj.url };
                const parent = find(obj.parentId);
                if (parent) { parent.children = parent.children || []; parent.children.push(node); }
                setTimeout(() => cb && cb(clone(node)), 0);
            },
            move(id, dest, cb) {
                const node = find(id);
                window.__moveCalls.push({ id: String(id), index: dest.index });
                if (!node) { if (cb) setTimeout(() => cb(), 0); return; }
                const parent = find(node.parentId);
                if (parent && parent.children) parent.children = parent.children.filter((c) => c.id !== node.id);
                const newParent = find(dest.parentId);
                if (newParent) {
                    newParent.children = newParent.children || [];
                    newParent.children.splice(dest.index, 0, node);
                }
                setTimeout(() => cb && cb(clone(node)), 0);
            },
            update(id, changes, cb) { const n = find(id); if (n) Object.assign(n, changes); setTimeout(() => cb && cb(n ? clone(n) : undefined), 0); },
            remove(id, cb) { setTimeout(() => cb && cb(), 0); },
            removeTree(id, cb) { setTimeout(() => cb && cb(), 0); },
            onCreated: { addListener() {} }, onRemoved: { addListener() {} }, onChanged: { addListener() {} },
            onMoved: { addListener() {} }, onChildrenReordered: { addListener() {} }, onImportEnded: { addListener() {} }
        },
        tabs: {
            create(opts, cb) { setTimeout(() => cb && cb({ id: 1 }), 0); },
            query(q, cb) { setTimeout(() => cb([]), 0); },
            update(id, opts, cb) { setTimeout(() => cb && cb(), 0); },
            reload(id, cb) { setTimeout(() => cb && cb(), 0); }
        },
        i18n: { getMessage: () => '', getUILanguage: () => 'en-US' },
        windows: {
            update(id, i, cb) { setTimeout(() => cb && cb({ id }), 0); },
            getCurrent(cb) { setTimeout(() => cb({ id: 1 }), 0); },
            get(id, cb) { setTimeout(() => cb({ id }), 0); },
            getAll(cb) { setTimeout(() => cb([{ id: 1 }]), 0); },
            create(o, cb) { setTimeout(() => cb({ id: 1 }), 0); }
        }
    };

    const asNoop = (prop) => prop === 'then' ? undefined : (...args) => {
        const cb = args[args.length - 1];
        if (typeof cb === 'function') setTimeout(() => cb({}), 0);
    };
    const wrap = (value) => {
        if (value === null || value === undefined || typeof value !== 'object') return value;
        return new Proxy(value, { get: (t, p) => (p in t ? t[p] : asNoop(p)) });
    };
    window.chrome = new Proxy(window.chrome, {
        get: (target, prop) => (prop in target ? wrap(target[prop]) : asNoop(prop))
    });

    if (!sessionStorage.getItem('__shim_store')) {
        store.foldersUpgradeDone = true;
        store.panelsState = [];
        store.settings = {
            theme: 'light', organizerCount: 1, sidebarFolderId: '',
            rootFolderId: '7666', useOrganizerFolders: false,
            ordering: { sidebar: 'manual', root: 'manual', panels: {}, folders: {} }
        };
        persist();
    }
    window.__shim = { tree, find };
})();
`;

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

const server = spawn('python3', ['-m', 'http.server', String(HTTP_PORT), '--bind', '127.0.0.1', '--directory', EXT_DIR], { stdio: 'ignore' });
const chrome = spawn('/usr/bin/google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1',
    `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' });

try {
    for (let i = 0; i < 40; i++) {
        try { await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json(); break; }
        catch { await sleep(250); }
    }

    const target = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const { ws, send } = await connect(target.webSocketDebuggerUrl);
    const pageErrors = [];
    ws.addEventListener('message', (e) => {
        const m = JSON.parse(e.data);
        if (m.method === 'Runtime.exceptionThrown') {
            pageErrors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        }
    });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: SHIM });

    await send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/panel.html?view=A` });
    await sleep(1500);

    // --- The picker must mirror Chrome's own order, not re-sort it ---
    await evaluate(send, `
        document.getElementById('add-bookmarks-panel-btn').click();
        await new Promise((r) => setTimeout(r, 250));
        document.getElementById('panel-folder-select').__folderPicker.open();
        await new Promise((r) => setTimeout(r, 120));
        return true;
    `);
    const shown = await evaluate(send, `
        const pop = [...document.querySelectorAll('.folder-picker-popover')].find((p) => !p.classList.contains('hidden'));
        return [...pop.querySelectorAll('.folder-picker-row-title')].map((el) => el.textContent);
    `);
    check('the picker shows folders in Chrome order (Zulu, Alpha, Mike)',
        JSON.stringify(shown) === JSON.stringify(['Zulu', 'Alpha', 'Mike']), shown);

    // --- The maintenance sort button must actually rewrite Chrome's order ---
    const confirms = await evaluate(send, `
        window.__confirms = 0;
        window.confirm = () => { window.__confirms++; return true; };
        window.__moveCalls.length = 0;
        document.getElementById('sort-bookmarks-popup-btn').click();
        await new Promise((r) => setTimeout(r, 700));
        return window.__confirms;
    `);
    check('the maintenance button asks for confirmation', confirms === 1, confirms);
    check('the click raises no page error', pageErrors.length === 0, pageErrors);
    const sorted = await evaluate(send, `
        return {
            titles: window.__shim.find('7666').children.map((c) => c.title),
            moves: window.__moveCalls.slice()
        };
    `);
    check('"Sort folders" performs moves in Chrome',
        sorted.moves.length > 0, sorted);
    check('"Sort folders" sorts the folders in place, bookmarks untouched',
        JSON.stringify(sorted.titles) === JSON.stringify(['Alpha', 'bookmark-z', 'Mike', 'bookmark-a', 'Zulu']), sorted);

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
