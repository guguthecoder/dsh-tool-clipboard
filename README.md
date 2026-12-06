<div align="center">

# 📋 dsh-clipboard

**A clipboard shelf in your DeepSeek Harness sidebar.**  
Stash whatever is on your clipboard, then copy it back with one click — without touching the model, the session log, or the network.

[![check](https://github.com/guguthecoder/dsh-clipboard/actions/workflows/test.yml/badge.svg)](https://github.com/guguthecoder/dsh-clipboard/actions/workflows/test.yml)
[![license](https://img.shields.io/github/license/guguthecoder/dsh-clipboard)](LICENSE)

</div>

---

## ✨ Why

The clipboard is the user's own channel. Nothing here is for the model: there is no tool, no prompt text, and no session event — so it costs zero context tokens and adds no tool schema.

What it removes is the small friction of "copy → find a scratch place → copy again". A shelf in the left rail, one click to put something back.

## 🚀 Features

- **Sidebar entry** — a clipboard icon in the left rail (after Schedules / Context), opening its own page.
- **Two ways in** — paste into the box and press `Ctrl+Enter`, or click **Read clipboard** (`navigator.clipboard.readText()`, called from a click). If the browser refuses the read, the status line says so and the paste path still works.
- **Stash list** — newest first, with a timestamp; **Copy** writes it back to the system clipboard, long entries expand/collapse, **Delete** removes one, **Clear** empties all (two-step confirm).
- **Browser-local** — items live in `localStorage` under `dsh-clipboard:v1`: at most 50 items, 20000 characters each. Nothing is uploaded and nothing is written into the session log.
- **Follows the host** — zh/en copy through the Client locale service, colors from `--dsw-alias-*` theme tokens, light and dark both covered.
- **No desktop coupling** — a plain-JS client bundle: no build step, no React duplication, no Harness Client package imports.

## 🧩 How it works

| Part | What it does |
| --- | --- |
| `cordis.patch.yml` | Inserts the Host row; the Host half is an empty `apply()` because this is a UI-only bundle. |
| `client.js` | One `__ModuleLoader__` factory registering two slots with the same id: `sidebar.panellist` (the icon) and `main` (the page). The host owns the sidebar button and selects the matching panel key on click. |
| `locale/*.json` | Plugin Manager display title and description. UI copy lives in the client half's dictionaries. |

The note about read permission above is why the paste path exists: paste is native to the focused textarea, while `readText()` needs the browser (or Electron's permission handler) to allow clipboard-read.

## 📦 Install

Nothing is published to npm: this package is meant to be installed from a checkout.

```bash
git clone https://github.com/guguthecoder/dsh-clipboard.git
```

Then install it into your DSH profile as a bundle — with DSH's plugin manager (`install_bundle`, target = the absolute path of the checkout), or by asking a DSH session to do so. The client half hot-loads; if the sidebar icon does not appear, hard-refresh the page once (`Ctrl+Shift+R`).

Requirements: a DSH build that declares the `sidebar.panellist` and `main` slots (verified on `0.2.1-rc.3`).

Uninstall: remove the bundle from the plugin manager (`remove_bundle`), or turn the row off on the Plugins page.

## 🕹 Usage

1. Click the clipboard icon in the left rail.
2. Paste something (`Ctrl+V`) and press `Ctrl+Enter` — or click **Read clipboard**.
3. Later, click **Copy** on any entry; it is back on your system clipboard.

`Clear` asks for a second click before wiping the shelf.

## 🔐 Data

- Storage: this browser's `localStorage`, key `dsh-clipboard:v1`.
- Caps: 50 items × 20000 characters (oldest are dropped, long text is truncated).
- Not synced across browsers or machines; clearing site data removes it.
- The plugin never sends the shelf to the Host, the model, or any network endpoint.

## 🛠 Develop

```bash
node scripts/check.mjs
```

The check executes the bundle the way the page does — classic-script evaluation, `factory(require)`, `apply()`, then one render of the icon and of both panel states (populated and empty) — and asserts the house rules the check can see: an intact stylesheet template, one shared id for the sidebar row and the panel, a locale-aware row label, theme tokens only (no literal hex colors), balanced zh/en dictionaries.

CI runs the same script on every push.

## 📄 License

MIT — see [LICENSE](LICENSE).
