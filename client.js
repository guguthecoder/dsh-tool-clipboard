// Notepad — client half for the Harness Web page.
//
// A multi-note notepad in the left rail: the sidebar row opens a page with a
// note list and an editor. Everything is kept in this browser's localStorage;
// nothing is sent to the Host, the model, or the network.
//
// One clipboard action is kept from the previous generation: "insert clipboard"
// reads the clipboard from a click and appends it to the current note (or starts
// a note with it). The paste path stays native, so a browser that refuses the
// async read still works.
//
// The stylesheet below is one template literal: this file must keep exactly two
// backtick characters and no dollar-brace interpolation (scripts/check.mjs
// enforces it).
window.__ModuleLoader__.load({
  id: 'dsh-tool-notepad',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'dsh-tool-notepad';
    // The sidebar entry id and the main-panel key are the same string: the host
    // dispatches the panel by the list id the sidebar row registered.
    const PANEL_ID = 'dsh-tool-notepad';
    const STORAGE_KEY = 'dsh-tool-notepad:v1';
    // The previous generation (a clipboard shelf) kept its items here; they are
    // folded into notes on first load, then the old key is removed.
    const LEGACY_KEY = 'dsh-tool-clipboard:v1';
    const FLASH_MS = 1600;
    const SAVE_MS = 250;
    const MAX_NOTES = 100;
    const MAX_CHARS = 50000;
    const TITLE_CHARS = 40;

    const DICT = {
      zh: {
        nav: '笔记本',
        title: '笔记本',
        subtitle: '随手写点东西，自动保存在这个浏览器里。',
        newNote: '新建',
        notesLabel: '笔记',
        untitled: '无标题',
        insertClipboard: '插入剪贴板',
        delete: '删除',
        confirmDelete: '确认删除',
        saved: '已保存',
        saving: '保存中…',
        idle: '本地保存',
        error: '浏览器拒绝写入，内容只在本页有效',
        chars: '字',
        emptyTitle: '还没有笔记',
        emptyHint: '点「新建」开始写，或直接用剪贴板插入。',
        placeholder: '开始写……',
        inserted: '已插入剪贴板内容',
        clipboardEmpty: '剪贴板是空的',
        clipboardDenied: '无法读取剪贴板，请直接粘贴',
        deleted: '已删除',
      },
      en: {
        nav: 'Notepad',
        title: 'Notepad',
        subtitle: 'Write things down; everything is saved in this browser only.',
        newNote: 'New',
        notesLabel: 'Notes',
        untitled: 'Untitled',
        insertClipboard: 'Insert clipboard',
        delete: 'Delete',
        confirmDelete: 'Confirm delete',
        saved: 'Saved',
        saving: 'Saving…',
        idle: 'Local only',
        error: 'Browser storage denied; kept for this page only',
        chars: 'chars',
        emptyTitle: 'No notes yet',
        emptyHint: 'Click "New" to start, or insert the clipboard directly.',
        placeholder: 'Start writing…',
        inserted: 'Clipboard inserted',
        clipboardEmpty: 'Clipboard is empty',
        clipboardDenied: 'Cannot read the clipboard — paste instead',
        deleted: 'Deleted',
      },
    };

    const STYLE = `
.note-page {
  box-sizing: border-box;
  height: 100%;
  min-height: 0;
  overflow: auto;
  padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) max(16px, min(4vw, 48px)) 32px;
}
.note-inner {
  margin: 0 auto;
  max-width: 1040px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.note-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}
.note-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.note-sub {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.note-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.note-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
  background: var(--dsw-alias-state-idle-primary);
}
.note-dot[data-saved="true"] { background: var(--dsw-alias-state-success-primary); }
.note-dot[data-error="true"] { background: var(--dsw-alias-state-error-primary); }
.note-grid {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 12px;
  align-items: stretch;
}
@media (max-width: 760px) {
  .note-grid { grid-template-columns: 1fr; }
}
.note-side {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 320px;
  max-height: 62vh;
  padding: 8px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.note-sideHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 4px;
}
.note-count {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.note-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: auto;
  min-height: 0;
}
.note-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  width: 100%;
  padding: 7px 9px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  font: inherit;
  cursor: pointer;
  color: var(--dsw-alias-label-primary);
}
.note-item:hover {
  background: var(--dsw-alias-bg-layer-2);
}
.note-item:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.note-item[data-active="true"] {
  border-color: var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-2);
}
.note-itemTitle {
  overflow: hidden;
  font-size: 13px;
  line-height: 19px;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.note-itemMeta {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
}
.note-editor {
  display: flex;
  flex-direction: column;
  min-height: 420px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.note-editor:focus-within {
  border-color: var(--dsw-alias-brand-primary);
}
.note-input {
  flex: 1;
  box-sizing: border-box;
  width: 100%;
  min-height: 320px;
  margin: 0;
  padding: 14px 16px;
  border: 0;
  outline: 0;
  resize: vertical;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  line-height: 1.75;
}
.note-input::placeholder {
  color: var(--dsw-alias-label-secondary);
  opacity: 0.75;
}
.note-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.note-hint {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.note-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.note-btn {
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
.note-btn:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
.note-btn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.note-btn:disabled { opacity: 0.45; cursor: default; }
.note-btn[data-armed="true"] {
  border-color: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-state-error-primary);
}
.note-btnPrimary {
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-brand-primary);
}
.note-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 420px;
  padding: 28px 16px;
  border: 1px dashed var(--dsw-alias-border-l1);
  border-radius: 14px;
  text-align: center;
}
.note-emptyTitle {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.note-emptyHint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  opacity: 0.8;
}
`;

    // ---- storage, always guarded: a page in a storage-restricted context must
    // still render, just without persistence.
    function loadState() {
      const empty = { notes: [], selectedId: '' };
      try {
        const store = globalThis.localStorage;
        const raw = typeof store?.getItem === 'function' ? store.getItem(STORAGE_KEY) : null;
        if (typeof raw === 'string' && raw !== '') {
          const parsed = JSON.parse(raw);
          if (parsed !== null && typeof parsed === 'object' && Array.isArray(parsed.notes)) {
            const notes = parsed.notes
              .filter((note) => note !== null && typeof note === 'object' && typeof note.text === 'string')
              .slice(0, MAX_NOTES)
              .map((note) => ({
                id: typeof note.id === 'string' && note.id !== '' ? note.id : makeId(),
                text: note.text.slice(0, MAX_CHARS),
                createdAt: typeof note.createdAt === 'number' ? note.createdAt : Date.now(),
                updatedAt: typeof note.updatedAt === 'number' ? note.updatedAt : Date.now(),
              }));
            if (notes.length > 0) {
              const selectedId = notes.some((note) => note.id === parsed.selectedId) ? parsed.selectedId : notes[0].id;
              return { notes, selectedId };
            }
          }
          return empty;
        }
        // The clipboard-shelf generation: turn each stashed item into a note.
        const legacy = typeof store?.getItem === 'function' ? store.getItem(LEGACY_KEY) : null;
        if (typeof legacy === 'string' && legacy !== '') {
          const items = JSON.parse(legacy);
          if (Array.isArray(items)) {
            const notes = items
              .filter((item) => item !== null && typeof item === 'object' && typeof item.text === 'string' && item.text !== '')
              .slice(0, MAX_NOTES)
              .map((item) => {
                const at = typeof item.at === 'number' ? item.at : Date.now();
                return { id: makeId(), text: item.text.slice(0, MAX_CHARS), createdAt: at, updatedAt: at };
              });
            if (notes.length > 0) {
              const migrated = { notes, selectedId: notes[0].id };
              writeState(migrated);
              try {
                if (typeof store.removeItem === 'function') store.removeItem(LEGACY_KEY);
              } catch {
                // Leaving the old key behind is harmless: the new one now wins.
              }
              return migrated;
            }
          }
        }
        return empty;
      } catch {
        return empty;
      }
    }

    function writeState(state) {
      try {
        const store = globalThis.localStorage;
        if (typeof store?.setItem !== 'function') return false;
        store.setItem(STORAGE_KEY, JSON.stringify(state));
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
    function NotepadIcon(ownerProps) {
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
      h('rect', { x: 3.4, y: 2.2, width: 9.6, height: 11.6, rx: 1.8 }),
      h('path', { d: 'M6 2.2v11.6' }),
      h('path', { d: 'M8.3 5.6h2.6' }),
      h('path', { d: 'M8.3 8h2.1' }));
    }

    function NotepadPanel(props) {
      const { locale } = props;
      React.useSyncExternalStore(
        (callback) => locale.subscribe(callback),
        () => locale.getSnapshot(),
      );
      const t = locale.bind(NS);

      const [state, setState] = React.useState(loadState);
      const [status, setStatus] = React.useState('idle');
      const [flash, setFlash] = React.useState('');
      const [armedDeleteId, setArmedDeleteId] = React.useState('');
      const flashTimer = React.useRef(null);
      const saveTimer = React.useRef(null);

      React.useEffect(() => {
        setStatus('saving');
        if (saveTimer.current !== null) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => {
          saveTimer.current = null;
          setStatus(writeState(state) ? 'saved' : 'error');
        }, SAVE_MS);
      }, [state]);

      React.useEffect(() => () => {
        if (flashTimer.current !== null) clearTimeout(flashTimer.current);
        if (saveTimer.current !== null) clearTimeout(saveTimer.current);
      }, []);

      const flashMessage = (key) => {
        setFlash(key);
        if (flashTimer.current !== null) clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setFlash(''), FLASH_MS);
      };

      const selectedNote = state.notes.find((note) => note.id === state.selectedId) ?? state.notes[0];

      const createNote = () => {
        const now = Date.now();
        const note = { id: makeId(), text: '', createdAt: now, updatedAt: now };
        setArmedDeleteId('');
        setState((prev) => ({ notes: [note, ...prev.notes].slice(0, MAX_NOTES), selectedId: note.id }));
      };

      const selectNote = (id) => {
        setArmedDeleteId('');
        setState((prev) => ({ ...prev, selectedId: id }));
      };

      const updateText = (value) => {
        if (selectedNote === undefined) return;
        setState((prev) => ({
          ...prev,
          notes: prev.notes.map((note) => (
            note.id === selectedNote.id
              ? { ...note, text: value.slice(0, MAX_CHARS), updatedAt: Date.now() }
              : note
          )),
        }));
      };

      const insertClipboard = async () => {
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
          const body = text.slice(0, MAX_CHARS);
          const current = selectedNote;
          if (current === undefined) {
            const now = Date.now();
            const note = { id: makeId(), text: body, createdAt: now, updatedAt: now };
            setState((prev) => ({ notes: [note, ...prev.notes].slice(0, MAX_NOTES), selectedId: note.id }));
          } else {
            const merged = current.text.trimEnd() === '' ? body : current.text.trimEnd() + '\n\n' + body;
            setArmedDeleteId('');
            setState((prev) => ({
              ...prev,
              notes: prev.notes.map((note) => (
                note.id === current.id ? { ...note, text: merged.slice(0, MAX_CHARS), updatedAt: Date.now() } : note
              )),
            }));
          }
          flashMessage('inserted');
        } catch {
          flashMessage('clipboardDenied');
        }
      };

      const deleteNote = () => {
        const current = selectedNote;
        if (current === undefined) return;
        if (armedDeleteId !== current.id) {
          setArmedDeleteId(current.id);
          return;
        }
        setArmedDeleteId('');
        setState((prev) => {
          const notes = prev.notes.filter((note) => note.id !== current.id);
          return { notes, selectedId: notes.length > 0 ? notes[0].id : '' };
        });
        flashMessage('deleted');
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

      const noteTitle = (note) => {
        const first = note.text.split('\n').map((line) => line.trim()).find((line) => line !== '');
        if (first === undefined) return t('untitled');
        return first.length > TITLE_CHARS ? first.slice(0, TITLE_CHARS) + '…' : first;
      };

      const statusText = status === 'error'
        ? t('error')
        : status === 'saving'
          ? t('saving')
          : status === 'saved'
            ? t('saved')
            : t('idle');
      const flashText = flash === '' ? '' : t(flash);

      const listItem = (note) => h('button', {
        type: 'button',
        key: note.id,
        className: 'note-item',
        'data-active': note.id === selectedNote?.id ? 'true' : 'false',
        'aria-current': note.id === selectedNote?.id ? 'true' : 'false',
        onClick: () => selectNote(note.id),
      },
      h('span', { className: 'note-itemTitle' }, noteTitle(note)),
      h('span', { className: 'note-itemMeta' }, formatTime(note.updatedAt)));

      const editor = selectedNote === undefined
        ? h('div', { className: 'note-empty' },
          h('p', { className: 'note-emptyTitle' }, t('emptyTitle')),
          h('p', { className: 'note-emptyHint' }, t('emptyHint')))
        : h('div', { className: 'note-editor' },
          h('textarea', {
            className: 'note-input',
            value: selectedNote.text,
            placeholder: t('placeholder'),
            spellCheck: false,
            'aria-label': t('title'),
            onChange: (event) => updateText(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                insertClipboard();
              }
            },
          }),
          h('div', { className: 'note-bar' },
            h('span', { className: 'note-hint' }, selectedNote.text.length + ' ' + t('chars')),
            h('div', { className: 'note-actions' },
              h('button', {
                type: 'button',
                className: 'note-btn note-btnPrimary',
                onClick: () => {
                  insertClipboard();
                },
              }, t('insertClipboard')),
              h('button', {
                type: 'button',
                className: 'note-btn',
                'data-armed': armedDeleteId === selectedNote.id ? 'true' : 'false',
                onClick: deleteNote,
              }, armedDeleteId === selectedNote.id ? t('confirmDelete') : t('delete')))));

      return h('div', { className: 'note-page' },
        h('style', null, STYLE),
        h('div', { className: 'note-inner' },
          h('div', { className: 'note-head' },
            h('div', null,
              h('h1', { className: 'note-title' }, t('title')),
              h('p', { className: 'note-sub' }, t('subtitle'))),
            h('span', { className: 'note-state' },
              h('span', {
                className: 'note-dot',
                'data-saved': status === 'saved' ? 'true' : 'false',
                'data-error': status === 'error' ? 'true' : 'false',
              }),
              flashText !== '' ? flashText : statusText)),
          h('div', { className: 'note-grid' },
            h('div', { className: 'note-side' },
              h('div', { className: 'note-sideHead' },
                h('span', { className: 'note-count' }, t('notesLabel') + ' · ' + state.notes.length),
                h('button', {
                  type: 'button',
                  className: 'note-btn note-btnPrimary',
                  onClick: createNote,
                }, t('newNote'))),
              state.notes.length > 0
                ? h('div', { className: 'note-list' }, state.notes.map(listItem))
                : h('p', { className: 'note-itemMeta' }, t('emptyTitle'))),
            editor)));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-tool-notepad: dictionaries');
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
          }, NotepadIcon);
          return typeof dispose === 'function' ? dispose : undefined;
        });

        ctx.slots.inject('main', () => {
          const dispose = ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ locale: ctx.locale }),
          }, NotepadPanel);
          return typeof dispose === 'function' ? dispose : undefined;
        });
      },
    };
  },
});
