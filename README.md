<div align="center">

# 📝 dsh-tool-notepad

**A notepad in your DeepSeek Harness sidebar.**  
Several notes, one editor, autosaved in this browser — and one click puts the clipboard into the current note.

[![npm version](https://img.shields.io/npm/v/dsh-tool-notepad)](https://www.npmjs.com/package/dsh-tool-notepad)
[![license](https://img.shields.io/github/license/guguthecoder/dsh-tool-notepad)](LICENSE)
[![check](https://github.com/guguthecoder/dsh-tool-notepad/actions/workflows/test.yml/badge.svg)](https://github.com/guguthecoder/dsh-tool-notepad/actions/workflows/test.yml)

</div>

---

## ✨ Why

Sometimes you just need a scratch place beside the conversation: a line to remember, a snippet to keep, something you will paste in a minute. A notepad in the left rail costs nothing otherwise — no tool, no prompt text, no session event, so it never spends context tokens.

This is the second generation of the plugin (it began as a clipboard shelf); the clipboard action is still here, now as "insert into the current note".

## 🚀 Features

- **Sidebar entry** — a notepad icon in the left rail (after Schedules / Context), opening its own page.
- **Several notes** — note list on the left (title is the first line, plus the update time), editor on the right; **New** creates one, clicking switches, **Delete** asks for a second click.
- **Autosave** — every edit is written to `localStorage` after a short debounce; the status dot in the header reports saving / saved / storage refused.
- **Insert clipboard** — the button (or `Ctrl+Enter` in the editor) reads the clipboard and appends it to the current note, separated by a blank line; with no note selected it starts one. Paste (`Ctrl+V`) always works too, because paste is native.
- **Browser-local** — notes live in `localStorage` under `dsh-tool-notepad:v1` (at most 100 notes, 50000 characters each). Nothing is uploaded and nothing is written into the session log.
- **Follows the host** — zh/en copy through the Client locale service, colors from `--dsw-alias-*` theme tokens, light and dark both covered.
- **No build step** — a plain-JS client bundle: no React duplication, no Harness Client package imports.

## 🧩 How it works

| Part | What it does |
| --- | --- |
| `cordis.patch.yml` | Inserts the Host row; the Host half is an empty `apply()` because this is a UI-only bundle. |
| `client.js` | One `__ModuleLoader__` factory registering two slots with the same id: `sidebar.panellist` (the icon) and `main` (the page). The host owns the sidebar button and selects the matching panel key on click. |
| `locale/*.json` | Plugin Manager display title and description. UI copy lives in the client half's dictionaries. |

The read-permission note above is why the insert action is a bonus, not a requirement: paste is native to the focused textarea, while `readText()` needs the browser (or Electron's permission handler) to allow clipboard-read.

## 📦 Install

```bash
dsh plugin --profile <your-profile> add dsh-tool-notepad
```

or with DSH's plugin manager (`install_bundle`), targeting the package name.

From a checkout instead:

```bash
git clone https://github.com/guguthecoder/dsh-tool-notepad.git
```

then install that directory as a bundle.

The client half hot-loads; if the sidebar icon does not appear, hard-refresh the page once (`Ctrl+Shift+R`).

Requirements: a DSH build that declares the `sidebar.panellist` and `main` slots (verified on `0.2.1-rc.3`).

## 🕹 Usage

1. Click the notepad icon in the left rail.
2. **New** creates a note; type in the editor (autosaved).
3. **Insert clipboard** (or `Ctrl+Enter`) appends the clipboard text to the current note.
4. The note title is its first non-empty line; **Delete** needs a second click.

## 🔐 Data

- Storage: this browser's `localStorage`, key `dsh-tool-notepad:v1`.
- Caps: 100 notes × 50000 characters (extra notes are dropped, long notes are truncated).
- Upgrading from v1 (the clipboard shelf): stashed items are converted into notes on first load and the old `dsh-tool-clipboard:v1` key is removed.
- Not synced across browsers or machines; clearing site data removes it.
- The plugin never sends notes to the Host, the model, or any network endpoint.

## 🛠 Develop

```bash
node scripts/check.mjs
```

The check executes the bundle the way the page does — classic-script evaluation, `factory(require)`, `apply()`, then one render of the icon and three notepad states (populated, empty, migrated from the old clipboard shelf) — and asserts the house rules the check can see: an intact stylesheet template, one shared id for the sidebar row and the panel, a locale-aware row label, theme tokens only (no literal hex colors), balanced zh/en dictionaries.

CI runs the same script on every push and pull request.

## 📄 License

MIT — see [LICENSE](LICENSE).
