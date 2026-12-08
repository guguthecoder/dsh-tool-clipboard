<div align="center">

# 📝 dsh-tool-notepad

**左侧栏笔记本** —— 多份笔记、一个编辑区，自动保存在当前浏览器里；剪贴板内容一键插进当前笔记。

[![npm version](https://img.shields.io/npm/v/dsh-tool-notepad)](https://www.npmjs.com/package/dsh-tool-notepad)
[![license](https://img.shields.io/github/license/guguthecoder/dsh-tool-notepad)](LICENSE)
[![check](https://github.com/guguthecoder/dsh-tool-notepad/actions/workflows/test.yml/badge.svg)](https://github.com/guguthecoder/dsh-tool-notepad/actions/workflows/test.yml)

</div>

---

## ✨ 为什么做

有时候对话旁边就是需要一块随手写的地方：记一行、存一段、过会儿要粘的东西。左栏一个笔记本，不占上下文 token、不占 tool schema、不写会话记录。

这是插件的第二代（第一代是剪贴板暂存），剪贴板能力保留了下来，现在叫「插入当前笔记」。

## 🚀 有什么

- **左栏入口** —— 左侧栏一个笔记本图标（排在「自动化任务 / 上下文洞察」之后），点开是独立页面。
- **多份笔记** —— 左边笔记列表（标题取首个非空行 + 更新时间），右边编辑区；「新建」加一份、点一下切换、「删除」需二次确认。
- **自动保存** —— 每次编辑短暂防抖后写入 `localStorage`，顶栏状态点显示保存中 / 已保存 / 存储被拒。
- **插入剪贴板** —— 按钮或编辑区里的 `Ctrl+Enter` 读取剪贴板，用空行拼到当前笔记末尾；没有笔记时会直接新建。粘贴（`Ctrl+V`）永远可用，因为那是浏览器原生行为。
- **只存在浏览器里** —— `localStorage` 的 `dsh-tool-notepad:v1`，最多 100 份笔记、每份 50000 字；不上传，也不写进会话记录。
- **跟宿主同一套观感** —— 中英文案走 Client locale 服务，配色只用 `--dsw-alias-*` 主题 token，深浅色都覆盖。
- **无构建步骤** —— 纯 JS 客户端 bundle：不重复打包 React、不引用任何 Harness Client 包。

## 🧩 怎么工作

| 部件 | 作用 |
| --- | --- |
| `cordis.patch.yml` | 插入 Host 行；Host 半是空 `apply()`，因为这是纯 UI 插件。 |
| `client.js` | 一个 `__ModuleLoader__` 工厂，用同一个 id 注册两个槽位：`sidebar.panellist`（图标）与 `main`（页面）。侧栏按钮和点选切页都由宿主拥有。 |
| `locale/*.json` | 插件管理页的标题与描述。界面文案在客户端半的字典里。 |

上面说的「读取授权」就是「插入」只是锦上添花的原因：粘贴是输入框的原生行为，而 `readText()` 需要浏览器（或 Electron 的权限处理）放行 clipboard-read。

## 📦 安装

```bash
dsh plugin --profile <你的 profile> add dsh-tool-notepad
```

或用 DSH 的 plugin manager（`install_bundle`，target 指向包名）。

从源码装也可以：

```bash
git clone https://github.com/guguthecoder/dsh-tool-notepad.git
```

然后把这个目录作为 bundle 装进 profile。

客户端模块走热加载；若左栏没出现图标，强制刷新一次页面（`Ctrl+Shift+R`）。

要求：DSH 版本要声明 `sidebar.panellist` 与 `main` 两个槽位（在 `0.2.1-rc.3` 上验证过）。

## 🕹 用法

1. 点左栏的笔记本图标。
2. 「新建」加一份笔记，在右边写（自动保存）。
3. 「插入剪贴板」（或 `Ctrl+Enter`）把剪贴板内容拼到当前笔记末尾。
4. 笔记标题取首个非空行；「删除」需要再点一次确认。

## 🔐 数据

- 存储：当前浏览器的 `localStorage`，键 `dsh-tool-notepad:v1`。
- 上限：100 份 × 每份 50000 字（超出的笔记丢弃，长文本截断）。
- 从 v1（剪贴板暂存）升级：首次加载会把暂存条目转成笔记，并删掉旧的 `dsh-tool-clipboard:v1`。
- 不跨浏览器 / 机器同步；清站点数据即清空。
- 插件不会把笔记发给 Host、模型或任何网络端点。

## 🛠 开发

```bash
node scripts/check.mjs
```

这个检查按页面真实的加载顺序执行 bundle：经典脚本求值 → `factory(require)` → `apply()` → 图标渲染一次、笔记本三种状态（有笔记 / 空 / 从旧剪贴板暂存迁移）各渲染一次；并断言能查到的规矩：样式表模板完整、侧栏行与面板共用一个 id、label 随语言变化、只用主题 token（没有写死颜色）、中英字典键集一致。

CI 每次推送和 PR 都跑同一个脚本。

## 📄 License

MIT —— 见 [LICENSE](LICENSE)。
