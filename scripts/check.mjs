// Pre-install check for the Notepad bundle.
//
// A dynamic Client half is not compiled and not type-checked, and its errors do
// not surface at install time: the page only fails when it evaluates the module
// factory and renders a slot entry. This script does what the page does —
// classic-script evaluation, then factory(require), then apply(), then one
// render of each registered component — and fails loudly before installation.
//
// It also checks the states that matter here: a populated notepad, an empty one,
// and the migration from the previous clipboard-shelf generation. Plus the house
// rules the check can see: an intact stylesheet template, one shared id for the
// sidebar row and the panel, a locale-aware row label, theme tokens only.
//
// Run: node scripts/check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const failures = [];
const fail = (message) => failures.push(message);

const PANEL_ID = 'dsh-tool-notepad';
const NS = 'dsh-tool-notepad';
const STORAGE_KEY = 'dsh-tool-notepad:v1';
const LEGACY_KEY = 'dsh-tool-clipboard:v1';

// ---- 1. manifest, locale resources, icon -------------------------------------
const readJson = (rel) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  } catch (error) {
    fail(`${rel}: ${error.message}`);
    return undefined;
  }
};

const manifest = readJson('package.json');
for (const locale of ['locale/en.json', 'locale/zh.json']) {
  const value = readJson(locale);
  if (value !== undefined && (!value.meta?.title || !value.meta?.description)) {
    fail(`${locale}: meta.title and meta.description are required`);
  }
}

for (const rel of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'locale/en.json', 'locale/zh.json']) {
  if (!fs.existsSync(path.join(root, rel))) fail(`missing file: ${rel}`);
}
if (manifest !== undefined) {
  if (manifest.name !== PANEL_ID) fail(`package name is ${manifest.name}, expected ${PANEL_ID}`);
  const exportsMap = manifest.exports ?? {};
  for (const key of ['.', './client', './locale/*.json', './icon']) {
    if (exportsMap[key] === undefined) fail(`package.json exports is missing ${key}`);
  }
  if (manifest.dsh?.bundle?.patch === undefined) fail('package.json dsh.bundle.patch is missing');
  if (manifest.dsh?.client?.platform !== 'web') fail('package.json dsh.client.platform must be "web"');
  if (manifest.dsh?.client?.immediately !== true) fail('package.json dsh.client.immediately must be true for a sidebar entry');
}
const iconPath = path.join(root, 'icon.svg');
if (fs.existsSync(iconPath)) {
  const bytes = fs.statSync(iconPath).size;
  if (bytes > 256 * 1024) fail(`icon.svg is ${bytes} bytes, over the 256 KiB limit`);
  if (!/<svg[\s>]/i.test(fs.readFileSync(iconPath, 'utf8'))) fail('icon.svg does not look like SVG');
}

// ---- 2. the stylesheet template must stay intact -----------------------------
const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
const backticks = [...source].filter((char) => char === '`').length;
if (backticks !== 2) fail(`client.js contains ${backticks} backticks; the stylesheet needs exactly 2`);
const first = source.indexOf('`');
const last = source.lastIndexOf('`');
const templateBody = first >= 0 && last > first ? source.slice(first + 1, last) : '';
if (templateBody.includes('${')) fail('the stylesheet template contains an interpolation');

// ---- 3. a minimal locale service: dictionaries, active locale, bind ----------
function createLocale() {
  const dictionaries = new Map();
  const listeners = new Set();
  let active = 'zh';
  let revision = 0;
  const snapshot = () => ({ active, locales: [{ id: 'zh' }, { id: 'en' }], revision });
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  return {
    registered: [],
    register(ns, dicts) {
      for (const [locale, dict] of Object.entries(dicts)) {
        const slotKey = `${ns}|${locale}`;
        if (dictionaries.has(slotKey)) throw new Error(`duplicate dictionary ${slotKey}`);
        dictionaries.set(slotKey, dict);
        this.registered.push({ ns, locale, dict });
      }
      revision += 1;
      notify();
      return () => {};
    },
    bind(ns) {
      return (key) => {
        const dict = dictionaries.get(`${ns}|${active}`) ?? dictionaries.get(`${ns}|en`);
        return dict?.[key] ?? key;
      };
    },
    getLocale: snapshot,
    getSnapshot: snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setActive(id) {
      active = id;
      revision += 1;
      notify();
    },
  };
}

// ---- 4. execute the bundle the way the page does -----------------------------
let registration;
globalThis.window = {
  __ModuleLoader__: {
    load(value) {
      registration = value;
    },
  },
};

try {
  new Function(source)();
} catch (error) {
  fail(`bundle script threw: ${error.message}`);
}
if (registration === undefined) fail('bundle did not call window.__ModuleLoader__.load');

if (registration !== undefined) {
  if (registration.id !== manifest?.name) fail(`registration id ${registration.id} != package name ${manifest?.name}`);

  // React stand-in: elements are plain objects, hooks return the initial state
  // once (the check proves a render does not throw, not React's scheduling).
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(initial) {
      const value = typeof initial === 'function' ? initial() : initial;
      return [value, () => {}];
    },
    useEffect(callback) {
      if (typeof callback !== 'function') fail('useEffect received a non-function');
    },
    useRef(value) {
      return { current: value };
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      if (typeof subscribe !== 'function' || typeof getSnapshot !== 'function') {
        fail('useSyncExternalStore needs subscribe and getSnapshot');
        return undefined;
      }
      const unsubscribe = subscribe(() => {});
      if (typeof unsubscribe !== 'function') fail('locale.subscribe must return an unsubscribe function');
      unsubscribe();
      return getSnapshot();
    },
  };
  const requireStub = (spec) => {
    if (spec === 'react') return react;
    throw new Error(`unexpected require("${spec}")`);
  };

  let half;
  try {
    half = registration.factory(requireStub);
  } catch (error) {
    fail(`factory threw: ${error.message}`);
  }

  if (half !== undefined) {
    if (!Array.isArray(half.inject) || !half.inject.includes('slots')) fail('client half must inject ["slots"]');
    if (!Array.isArray(half.inject) || !half.inject.includes('locale')) fail('client half must inject ["locale"]');

    const locale = createLocale();
    const registrations = [];
    const ctx = {
      effect(callback, label) {
        const dispose = callback();
        if (typeof dispose !== 'function') fail(`ctx.effect(${label ?? '?'}) callback must return a disposer`);
      },
      locale,
      slots: {
        inject(owner, callback) {
          if (owner !== 'sidebar.panellist' && owner !== 'main') fail(`slots.inject on unexpected slot ${owner}`);
          const dispose = callback();
          if (dispose !== undefined && typeof dispose !== 'function') {
            fail(`slots.inject(${owner}) callback must return a disposer or nothing`);
          }
        },
        register(options, component) {
          if (typeof component !== 'function') fail(`registration ${options?.name} has no component`);
          registrations.push({ options, component });
          return () => {};
        },
      },
    };

    try {
      half.apply(ctx);
    } catch (error) {
      fail(`apply threw: ${error.message}`);
    }

    // ---- 5. the two registrations, one id ------------------------------------
    const row = registrations.find((entry) => entry.options?.name === 'sidebar.panellist');
    const panel = registrations.find((entry) => entry.options?.name === 'main');
    if (registrations.length !== 2) fail(`expected 2 slot registrations, got ${registrations.length}`);
    if (row === undefined) fail('no sidebar.panellist registration');
    if (panel === undefined) fail('no main panel registration');
    if (row !== undefined && panel !== undefined) {
      if (row.options.id !== PANEL_ID) fail(`sidebar row id is ${row.options.id}, expected ${PANEL_ID}`);
      if (panel.options.key !== PANEL_ID) fail(`main panel key is ${panel.options.key}, expected ${PANEL_ID}`);
      if (row.options.id !== panel.options.key) fail('sidebar row id and main panel key must be the same string');
      if (typeof row.options.label !== 'function') fail('sidebar row label must be a thunk so locale changes are live');
      if (typeof panel.options.inject !== 'function') fail('main panel must inject the locale service');

      // The label must read the active locale on every call.
      const label = row.options.label;
      if (label() !== '笔记本') fail(`sidebar label in zh is ${label()}, expected 笔记本`);
      locale.setActive('en');
      if (label() !== 'Notepad') fail(`sidebar label in en is ${label()}, expected Notepad`);
      locale.setActive('zh');

      const injected = panel.options.inject();
      if (injected?.locale !== locale) fail('main panel injection does not carry the locale service');

      // ---- 6. icon renders the host's square edge ---------------------------
      let iconElement;
      try {
        iconElement = row.component({ size: 18, active: true });
      } catch (error) {
        fail(`sidebar icon render threw: ${error.message}`);
      }
      if (iconElement?.type !== 'svg') fail('sidebar icon must render an <svg>');
      if (iconElement?.props?.width !== 18 || iconElement?.props?.height !== 18) fail('sidebar icon must follow ownerProps.size');
      if (iconElement?.props?.stroke !== 'currentColor') fail('sidebar icon must stroke with currentColor');
      if (iconElement?.props?.['aria-hidden'] !== true) fail('sidebar icon must be aria-hidden');

      // ---- 7. storage stand-in with a write journal ------------------------
      const store = new Map();
      const journal = [];
      const installStorage = (entries) => {
        store.clear();
        journal.length = 0;
        for (const [key, value] of Object.entries(entries ?? {})) store.set(key, value);
        try {
          Object.defineProperty(globalThis, 'localStorage', {
            configurable: true,
            value: {
              getItem: (key) => (store.has(key) ? store.get(key) : null),
              setItem: (key, value) => {
                journal.push(['set', key]);
                store.set(key, value);
              },
              removeItem: (key) => {
                journal.push(['remove', key]);
                store.delete(key);
              },
            },
          });
        } catch {
          // Older runtimes may expose localStorage as a fixed global; the
          // guarded reader in the bundle handles that case, and rendering runs.
        }
      };

      const collect = (tree) => {
        const strings = [];
        const elements = [];
        const walk = (node) => {
          if (node === undefined || node === null || node === false) return;
          if (typeof node === 'string' || typeof node === 'number') {
            strings.push(String(node));
            return;
          }
          if (Array.isArray(node)) {
            for (const child of node) walk(child);
            return;
          }
          if (typeof node !== 'object') return;
          elements.push(node);
          for (const child of node.children ?? []) walk(child);
        };
        walk(tree);
        return { strings, elements };
      };

      const labelsOf = (elements) => elements
        .filter((element) => element.type === 'button')
        .map((button) => (button.children ?? []).join(''));

      const render = () => {
        try {
          return collect(panel.component({ locale }));
        } catch (error) {
          fail(`panel render threw: ${error.message}`);
          return undefined;
        }
      };

      // 7a. populated notepad
      const now = Date.now() - 60 * 1000;
      const firstNote = { id: 'note-1', text: 'First note\nline two', createdAt: now, updatedAt: now };
      const secondNote = { id: 'note-2', text: 'Second note', createdAt: now + 1, updatedAt: now + 1 };
      installStorage({
        [STORAGE_KEY]: JSON.stringify({ notes: [firstNote, secondNote], selectedId: 'note-1' }),
      });
      const populated = render();
      if (populated !== undefined) {
        const buttons = populated.elements.filter((element) => element.type === 'button');
        const labels = labelsOf(populated.elements);
        for (const text of ['新建', '插入剪贴板', '删除']) {
          if (!labels.includes(text)) fail(`populated panel is missing the ${text} button`);
        }
        if (buttons.length !== 5) fail(`populated panel should render 5 buttons (new, insert, delete, 2 notes), got ${buttons.length}`);
        if (!populated.strings.includes('笔记 · 2')) {
          fail(`notes count label is ${JSON.stringify(populated.strings.find((text) => text.startsWith('笔记')))}`);
        }
        if (!populated.strings.includes('First note')) fail('note list does not show the first note title');
        if (!populated.strings.includes('Second note')) fail('note list does not show the second note title');

        const textarea = populated.elements.find((element) => element.type === 'textarea');
        if (textarea === undefined) fail('populated panel must render the editor <textarea>');
        if (textarea?.props?.value !== 'First note\nline two') fail('editor must show the selected note');
        if (typeof textarea?.props?.onChange !== 'function') fail('textarea needs an onChange handler');
        if (typeof textarea?.props?.onKeyDown !== 'function') fail('textarea needs the Ctrl+Enter handler');

        if (!populated.strings.includes('19 字')) {
          fail(`character count is ${JSON.stringify(populated.strings.find((text) => text.endsWith(' 字')))}`);
        }
        if (!populated.strings.includes('本地保存')) fail('populated panel does not render the save status');
        if (populated.strings.includes('还没有笔记')) fail('populated panel must not render the empty state');

        const styles = populated.elements.filter((element) => element.type === 'style');
        if (styles.length !== 1) fail(`panel must render exactly one <style>, got ${styles.length}`);
        const css = String(styles[0]?.children?.[0] ?? '');
        for (const marker of [
          '.note-page', '.note-inner', '.note-grid', '.note-side', '.note-item',
          '.note-editor', '.note-input', '.note-bar', '.note-empty',
          '@media (max-width: 760px)',
        ]) {
          if (!css.includes(marker)) fail(`stylesheet is missing ${marker}`);
        }
        for (const token of [
          'var(--dsw-alias-label-primary)',
          'var(--dsw-alias-label-secondary)',
          'var(--dsw-alias-border-l1)',
          'var(--dsw-alias-border-l2)',
          'var(--dsw-alias-bg-layer-1)',
          'var(--dsw-alias-bg-layer-2)',
          'var(--dsw-alias-brand-primary)',
          'var(--dsw-alias-state-success-primary)',
          'var(--dsw-alias-state-error-primary)',
        ]) {
          if (!css.includes(token)) fail(`stylesheet is missing theme token ${token}`);
        }
        if (/#[0-9a-fA-F]{3,8}\b/.test(css)) fail('stylesheet contains a literal hex colour; use --dsw-alias-* tokens');
        if (css.length < 2500) fail(`stylesheet is only ${css.length} characters, looks truncated`);
      }

      // 7b. empty notepad
      installStorage({});
      const empty = render();
      if (empty !== undefined) {
        if (!empty.strings.includes('还没有笔记')) fail('empty panel does not render the empty-state title');
        if (!empty.strings.includes('笔记 · 0')) fail('empty panel notes count is not 笔记 · 0');
        const labels = labelsOf(empty.elements);
        if (!labels.includes('新建')) fail('empty panel is missing the new-note button');
        if (empty.elements.some((element) => element.type === 'textarea')) fail('empty panel must not render an editor');
      }

      // 7c. migration from the clipboard-shelf generation
      installStorage({
        [LEGACY_KEY]: JSON.stringify([{ id: 'old-1', text: 'stashed text', at: now }]),
      });
      const migrated = render();
      if (migrated !== undefined) {
        if (!migrated.strings.includes('笔记 · 1')) fail('legacy shelf items were not migrated into a note');
        const textarea = migrated.elements.find((element) => element.type === 'textarea');
        if (textarea?.props?.value !== 'stashed text') fail('migrated note does not carry the stashed text');
        if (typeof store.get(STORAGE_KEY) !== 'string') fail('migration must persist the new state under the new key');
        if (store.has(LEGACY_KEY)) fail('migration must remove the old clipboard key');
        if (!journal.some(([action, key]) => action === 'set' && key === STORAGE_KEY)) fail('migration did not write the new key');
      }

      // ---- 8. dictionaries are complete and bilingual ----------------------
      const zh = locale.registered.find((entry) => entry.ns === NS && entry.locale === 'zh');
      const en = locale.registered.find((entry) => entry.ns === NS && entry.locale === 'en');
      if (zh === undefined || en === undefined) fail('client half must register both zh and en dictionaries');
      if (zh !== undefined && en !== undefined) {
        const zhKeys = Object.keys(zh.dict).sort();
        const enKeys = Object.keys(en.dict).sort();
        if (JSON.stringify(zhKeys) !== JSON.stringify(enKeys)) {
          fail(`zh/en dictionaries differ: zh=${zhKeys.join(',')} en=${enKeys.join(',')}`);
        }
        for (const key of [
          'nav', 'title', 'subtitle', 'newNote', 'notesLabel', 'untitled',
          'insertClipboard', 'delete', 'confirmDelete', 'saved', 'saving',
          'idle', 'error', 'chars', 'emptyTitle', 'emptyHint', 'placeholder',
          'inserted', 'clipboardEmpty', 'clipboardDenied', 'deleted',
        ]) {
          if (!(key in zh.dict) || !(key in en.dict)) fail(`dictionary is missing key ${key}`);
        }
      }
    }
  }
}

// ---- 9. the Host half is a Cordis plugin ------------------------------------
try {
  const host = await import(pathToFileURL(path.join(root, 'index.js')).href);
  if (typeof host.apply !== 'function') fail('index.js must export function apply()');
} catch (error) {
  fail(`index.js could not be imported: ${error.message}`);
}

if (failures.length > 0) {
  console.error('check failed:');
  for (const message of failures) console.error(' - ' + message);
  process.exit(1);
}
console.log('check ok: bundle executes, apply() installs the sidebar row and the notepad, populated/empty/legacy states render, dictionaries balanced');
