// Clipboard shelf — client half for the Harness Web page.
//
// One sidebar row and one main panel, both keyed with the same id:
//   * the editor accepts a paste (native, no permission) and asks for it to be
//     stashed;
//   * the read-clipboard button pulls the current clipboard text through the
//     async Clipboard API from a click; a refusing browser is reported, the
//     paste path stays;
//   * every stashed item can be copied back with one click, expanded, or
//     deleted.
//
// Items live in this browser's localStorage under a versioned key; nothing is
// sent to the Host and nothing is written into the session log.
//
// The stylesheet below is one template literal: this file must keep exactly two
// backtick characters and no dollar-brace interpolation (scripts/check.mjs
// enforces it).
window.__ModuleLoader__.load({
  id: 'dsh-tool-clipboard',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'dsh-tool-clipboard';
    // The sidebar entry id and the main-panel key are the same string: the host
    // dispatches the panel by the list id the sidebar row registered.
    const PANEL_ID = 'dsh-tool-clipboard';
    const STORAGE_KEY = 'dsh-tool-clipboard:v1';
    const FLASH_MS = 1600;
    const MAX_ITEMS = 50;
    const MAX_CHARS = 20000;
    const EXPAND_THRESHOLD = 180;

    const DICT = {
      zh: {
        nav: '剪贴板',
        title: '剪贴板',
        subtitle: '把剪贴板内容暂存在这里，需要时一键复制回去。内容只保存在这个浏览器里。',
        placeholder: '粘贴或输入要暂存的内容……',
        composerLabel: '要暂存的内容',
        composeHint: 'Ctrl+Enter 存入',
        stash: '存入',
        readClipboard: '读取剪贴板',
        listLabel: '暂存',
        copy: '复制',
        copied: '已复制',
        delete: '删除',
        expand: '展开',
        collapse: '收起',
        clear: '清空',
        confirmClear: '确认清空',
        emptyTitle: '还没有暂存内容',
        emptyHint: '点「读取剪贴板」，或直接把内容粘贴到上面的输入框。',
        stored: '已存入',
        captured: '已从剪贴板存入',
        clipboardEmpty: '剪贴板是空的',
        clipboardDenied: '无法读取剪贴板，请直接粘贴',
        copyFailed: '复制失败',
        cleared: '已清空',
        saved: '已保存',
        idle: '本地暂存',
        error: '浏览器拒绝写入，内容只在本页有效',
      },
      en: {
        nav: 'Clipboard',
        title: 'Clipboard',
        subtitle: 'Stash clipboard contents here and copy them back with one click. Kept in this browser only.',
        placeholder: 'Paste or type something to stash…',
        composerLabel: 'Content to stash',
        composeHint: 'Ctrl+Enter to stash',
        stash: 'Stash',
        readClipboard: 'Read clipboard',
        listLabel: 'Stashed',
        copy: 'Copy',
        copied: 'Copied',
        delete: 'Delete',
        expand: 'Expand',
        collapse: 'Collapse',
        clear: 'Clear',
        confirmClear: 'Confirm clear',
        emptyTitle: 'Nothing stashed yet',
        emptyHint: 'Click "Read clipboard", or paste straight into the box above.',
        stored: 'Stashed',
        captured: 'Stashed from clipboard',
        clipboardEmpty: 'Clipboard is empty',
        clipboardDenied: 'Cannot read the clipboard — paste instead',
        copyFailed: 'Copy failed',
        cleared: 'Cleared',
        saved: 'Saved',
        idle: 'Local only',
        error: 'Browser storage denied; kept for this page only',
      },
    };

    const STYLE = `
.clip-page {
  box-sizing: border-box;
  height: 100%;
  min-height: 0;
  overflow: auto;
  padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) max(16px, min(4vw, 48px)) 32px;
}
.clip-inner {
  margin: 0 auto;
  max-width: 880px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.clip-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}
.clip-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.clip-sub {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.clip-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.clip-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
  background: var(--dsw-alias-state-idle-primary);
}
.clip-dot[data-saved="true"] { background: var(--dsw-alias-state-success-primary); }
.clip-dot[data-error="true"] { background: var(--dsw-alias-state-error-primary); }
.clip-composer {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.clip-composer:focus-within { border-color: var(--dsw-alias-brand-primary); }
.clip-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 84px;
  max-height: 240px;
  margin: 0;
  padding: 12px 14px;
  border: 0;
  outline: 0;
  resize: vertical;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  line-height: 1.7;
}
.clip-input::placeholder {
  color: var(--dsw-alias-label-secondary);
  opacity: 0.75;
}
.clip-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.clip-hint {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.clip-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.clip-btn {
  appearance: none;
  padding: 4px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
}
.clip-btn:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
.clip-btn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.clip-btn:disabled { opacity: 0.45; cursor: default; }
.clip-btnPrimary {
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-brand-primary);
}
.clip-btn[data-armed="true"] {
  border-color: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-state-error-primary);
}
.clip-listHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 2px;
}
.clip-listLabel {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.clip-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.clip-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.clip-itemHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.clip-time {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.clip-text {
  margin: 0;
  max-height: 7.2em;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}
.clip-text[data-expanded="true"] {
  max-height: none;
}
.clip-toggle {
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.clip-empty {
  padding: 28px 16px;
  border: 1px dashed var(--dsw-alias-border-l1);
  border-radius: 12px;
  text-align: center;
}
.clip-emptyTitle {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.clip-emptyHint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  opacity: 0.8;
}
`;

    // ---- localStorage, always guarded: a page in a storage-restricted context
    // must still render, just without persistence.
    function loadItems() {
      try {
        const store = globalThis.localStorage;
        const raw = typeof store?.getItem === 'function' ? store.getItem(STORAGE_KEY) : null;
        if (typeof raw !== 'string' || raw === '') return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((item) => item !== null && typeof item === 'object' && typeof item.text === 'string' && item.text !== '')
          .slice(0, MAX_ITEMS)
          .map((item) => ({
            id: typeof item.id === 'string' && item.id !== '' ? item.id : makeId(),
            text: item.text.slice(0, MAX_CHARS),
            at: typeof item.at === 'number' ? item.at : Date.now(),
          }));
      } catch {
        return [];
      }
    }

    function writeItems(items) {
      try {
        const store = globalThis.localStorage;
        if (typeof store?.setItem !== 'function') return false;
        store.setItem(STORAGE_KEY, JSON.stringify(items));
        return true;
      } catch {
        return false;
      }
    }

    function makeId() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }

    // ---- the sidebar glyph. The host supplies the square edge and the active
    // flag; the colour comes from currentColor, so the row follows the theme.
    function ClipboardIcon(ownerProps) {
      const size = ownerProps?.size ?? 16;
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
        style: { display: 'block' },
      },
      h('rect', { x: 3.2, y: 2.8, width: 9.6, height: 11, rx: 2 }),
      h('path', { d: 'M6.2 2.8v-.6A1.2 1.2 0 0 1 7.4 1h1.2a1.2 1.2 0 0 1 1.2 1.2v.6' }),
      h('path', { d: 'M5.8 6.8h4.4' }),
      h('path', { d: 'M5.8 9.4h4.4' }));
    }

    function ClipboardPanel(props) {
      const { locale } = props;
      React.useSyncExternalStore(
        (callback) => locale.subscribe(callback),
        () => locale.getSnapshot(),
      );
      const t = locale.bind(NS);

      const [items, setItems] = React.useState(loadItems);
      const [draft, setDraft] = React.useState('');
      const [status, setStatus] = React.useState('idle');
      const [flash, setFlash] = React.useState('');
      const [copiedId, setCopiedId] = React.useState('');
      const [armed, setArmed] = React.useState(false);
      const [expanded, setExpanded] = React.useState({});
      const flashTimer = React.useRef(null);
      const copiedTimer = React.useRef(null);

      // Persist on every committed change; a refused write is surfaced in the
      // status slot instead of throwing.
      React.useEffect(() => {
        const stored = writeItems(items);
        setStatus(stored ? (items.length === 0 ? 'idle' : 'saved') : 'error');
      }, [items]);

      React.useEffect(() => () => {
        if (flashTimer.current !== null) clearTimeout(flashTimer.current);
        if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
      }, []);

      const flashMessage = (key) => {
        setFlash(key);
        if (flashTimer.current !== null) clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setFlash(''), FLASH_MS);
      };

      const stash = (raw) => {
        const text = raw.trim();
        if (text === '') return false;
        const item = { id: makeId(), text: text.slice(0, MAX_CHARS), at: Date.now() };
        setItems((current) => [item, ...current].slice(0, MAX_ITEMS));
        setArmed(false);
        return true;
      };

      const storeDraft = () => {
        if (!stash(draft)) return;
        setDraft('');
        flashMessage('stored');
      };

      const readClipboard = async () => {
        try {
          const clipboard = globalThis.navigator?.clipboard;
          if (typeof clipboard?.readText !== 'function') {
            flashMessage('clipboardDenied');
            return;
          }
          const text = await clipboard.readText();
          if (typeof text !== 'string' || text.trim() === '') {
            flashMessage('clipboardEmpty');
            return;
          }
          stash(text);
          flashMessage('captured');
        } catch {
          flashMessage('clipboardDenied');
        }
      };

      const copyItem = async (item) => {
        try {
          const clipboard = globalThis.navigator?.clipboard;
          if (typeof clipboard?.writeText !== 'function') {
            flashMessage('copyFailed');
            return;
          }
          await clipboard.writeText(item.text);
          setCopiedId(item.id);
          if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
          copiedTimer.current = setTimeout(() => setCopiedId(''), FLASH_MS);
        } catch {
          flashMessage('copyFailed');
        }
      };

      const deleteItem = (id) => {
        setItems((current) => current.filter((entry) => entry.id !== id));
      };

      const clearAll = () => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        setItems([]);
        flashMessage('cleared');
      };

      const toggleItem = (id) => {
        setExpanded((current) => ({ ...current, [id]: current[id] !== true }));
      };

      const formatTime = (at) => {
        try {
          const active = locale.getSnapshot().active;
          return new Date(at).toLocaleString(active, {
            month: 'numeric',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
        } catch {
          return '';
        }
      };

      const statusText = status === 'error' ? t('error') : status === 'saved' ? t('saved') : t('idle');
      const flashText = flash === '' ? '' : t(flash);

      const itemNode = (item) => {
        const isCopied = copiedId === item.id;
        const isExpanded = expanded[item.id] === true;
        return h('div', { className: 'clip-item', key: item.id },
          h('div', { className: 'clip-itemHead' },
            h('span', { className: 'clip-time' }, isCopied ? t('copied') : formatTime(item.at)),
            h('div', { className: 'clip-actions' },
              h('button', {
                type: 'button',
                className: 'clip-btn',
                onClick: () => {
                  copyItem(item);
                },
              }, t('copy')),
              h('button', {
                type: 'button',
                className: 'clip-btn',
                onClick: () => deleteItem(item.id),
              }, t('delete')))),
          h('p', { className: 'clip-text', 'data-expanded': isExpanded ? 'true' : 'false' }, item.text),
          item.text.length > EXPAND_THRESHOLD
            ? h('button', {
              type: 'button',
              className: 'clip-toggle',
              onClick: () => toggleItem(item.id),
            }, isExpanded ? t('collapse') : t('expand'))
            : null);
      };

      return h('div', { className: 'clip-page' },
        h('style', null, STYLE),
        h('div', { className: 'clip-inner' },
          h('div', { className: 'clip-head' },
            h('div', null,
              h('h1', { className: 'clip-title' }, t('title')),
              h('p', { className: 'clip-sub' }, t('subtitle'))),
            h('span', { className: 'clip-state' },
              h('span', {
                className: 'clip-dot',
                'data-saved': status === 'saved' ? 'true' : 'false',
                'data-error': status === 'error' ? 'true' : 'false',
              }),
              flashText !== '' ? flashText : statusText)),
          h('div', { className: 'clip-composer' },
            h('textarea', {
              className: 'clip-input',
              value: draft,
              placeholder: t('placeholder'),
              spellCheck: false,
              'aria-label': t('composerLabel'),
              onChange: (event) => {
                setDraft(event.target.value);
              },
              onKeyDown: (event) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  storeDraft();
                }
              },
            }),
            h('div', { className: 'clip-toolbar' },
              h('span', { className: 'clip-hint' }, t('composeHint')),
              h('div', { className: 'clip-actions' },
                h('button', {
                  type: 'button',
                  className: 'clip-btn',
                  onClick: () => {
                    readClipboard();
                  },
                }, t('readClipboard')),
                h('button', {
                  type: 'button',
                  className: 'clip-btn clip-btnPrimary',
                  disabled: draft.trim() === '',
                  onClick: storeDraft,
                }, t('stash'))))),
          h('div', { className: 'clip-listHead' },
            h('span', { className: 'clip-listLabel' }, t('listLabel') + ' · ' + items.length),
            h('button', {
              type: 'button',
              className: 'clip-btn',
              'data-armed': armed ? 'true' : 'false',
              disabled: items.length === 0,
              onClick: clearAll,
            }, armed ? t('confirmClear') : t('clear'))),
          items.length === 0
            ? h('div', { className: 'clip-empty' },
              h('p', { className: 'clip-emptyTitle' }, t('emptyTitle')),
              h('p', { className: 'clip-emptyHint' }, t('emptyHint')))
            : h('div', { className: 'clip-list' }, items.map(itemNode))));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-tool-clipboard: dictionaries');
        const t = ctx.locale.bind(NS);

        // Each inject() registration is disposed when the owning declaration
        // collapses and reinstalled when it returns. A disposer, when the slot
        // layer supplies one, is returned so the injection owns it.
        ctx.slots.inject('sidebar.panellist', () => {
          const dispose = ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 30,
            label: () => t('nav'),
            locale: NS,
          }, ClipboardIcon);
          return typeof dispose === 'function' ? dispose : undefined;
        });

        ctx.slots.inject('main', () => {
          const dispose = ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ locale: ctx.locale }),
          }, ClipboardPanel);
          return typeof dispose === 'function' ? dispose : undefined;
        });
      },
    };
  },
});
