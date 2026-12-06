<div align="center">

# 📋 dsh-tool-clipboard

**左侧栏剪贴板暂存** —— 把剪贴板里的东西存下来，需要时一键复制回去。  
不进模型、不写会话记录、不发网络请求。

[![npm version](https://img.shields.io/npm/v/dsh-tool-clipboard)](https://www.npmjs.com/package/dsh-tool-clipboard)
[![npm downloads](https://img.shields.io/npm/dm/dsh-tool-clipboard)](https://www.npmjs.com/package/dsh-tool-clipboard)
[![license](https://img.shields.io/github/license/guguthecoder/dsh-tool-clipboard)](LICENSE)
[![check](https://github.com/guguthecoder/dsh-tool-clipboard/actions/workflows/test.yml/badge.svg)](https://github.com/guguthecoder/dsh-tool-clipboard/actions/workflows/test.yml)

</div>

---

## ✨ 为什么做

剪贴板本来就是用户自己的通道。这个插件里没有任何给模型用的东西：没有 tool、没有 prompt 注入、没有会话事件——不占上下文 token，也不占 tool schema。

它省掉的只是「复制 → 找个地方放 → 再复制一次」的那点摩擦：左栏一个架子，点一下就把内容放回系统剪贴板。

## 🚀 有什么

- **左栏入口** —— 左侧栏一个剪贴板图标（排在「自动化任务 / 上下文洞察」之后），点开是独立页面。
- **两条存入路径** —— 粘贴到输入框按 `Ctrl+Enter`；或点「读取剪贴板」（`navigator.clipboard.readText()`，由点击触发）。浏览器拒绝授权时状态位会说明，粘贴路径不受影响。
- **暂存列表** —— 新的在上面、带时间；「复制」写回系统剪贴板，长内容可展开/收起，「删除」单条，「清空」需二次确认。
- **只存在浏览器里** —— `localStorage` 的 `dsh-tool-clipboard:v1`，最多 50 条、每条 20000 字；不上传，也不写进会话记录。
- **跟宿主同一套观感** —— 中英文案走 Client locale 服务，配色只用 `--dsw-alias-*` 主题 token，深浅色都覆盖。
- **无构建步骤** —— 纯 JS 客户端 bundle：不重复打包 React、不引用任何 Harness Client 包。

## 🧩 怎么工作

| 部件 | 作用 |
| --- | --- |
| `cordis.patch.yml` | 插入 Host 行；Host 半是空 `apply()`，因为这是纯 UI 插件。 |
| `client.js` | 一个 `__ModuleLoader__` 工厂，用同一个 id 注册两个槽位：`sidebar.panellist`（图标）与 `main`（页面）。侧栏按钮和点选切页都由宿主拥有。 |
| `locale/*.json` | 插件管理页的标题与描述。界面文案在客户端半的字典里。 |

上面说的「读取授权」就是粘贴路径存在的原因：粘贴是输入框的原生行为，而 `readText()` 需要浏览器（或 Electron 的权限处理）放行 clipboard-read。

## 📦 安装

```bash
dsh plugin --profile <你的 profile> add dsh-tool-clipboard
```

或用 DSH 的 plugin manager（`install_bundle`，target 指向包名）。

从源码装也可以：

```bash
git clone https://github.com/guguthecoder/dsh-tool-clipboard.git
```

然后把这个目录作为 bundle 装进 profile。

客户端模块走热加载；若左栏没出现图标，强制刷新一次页面（`Ctrl+Shift+R`）。

要求：DSH 版本要声明 `sidebar.panellist` 与 `main` 两个槽位（在 `0.2.1-rc.3` 上验证过）。

卸载：plugin manager 里移除，或在插件管理页关掉这一行。

## 🕹 用法

1. 点左栏的剪贴板图标。
2. 粘贴（`Ctrl+V`）后按 `Ctrl+Enter`，或点「读取剪贴板」。
3. 以后在任意条目上点「复制」，内容就回到系统剪贴板。

「清空」需要再点一次确认。

## 🔐 数据

- 存储：当前浏览器的 `localStorage`，键 `dsh-tool-clipboard:v1`。
- 上限：50 条 × 每条 20000 字（超出丢弃最旧的，长文本截断）。
- 不跨浏览器 / 机器同步；清站点数据即清空。
- 插件不会把暂存内容发给 Host、模型或任何网络端点。

## 🛠 开发

```bash
node scripts/check.mjs
```

这个检查按页面真实的加载顺序执行 bundle：经典脚本求值 → `factory(require)` → `apply()` → 图标渲染一次、面板「有内容 / 空」两种状态各渲染一次；并断言能查到的规矩：样式表模板完整、侧栏行与面板共用一个 id、label 随语言变化、只用主题 token（没有写死颜色）、中英字典键集一致。

CI 每次推送和 PR 都跑同一个脚本。

## 📄 License

MIT —— 见 [LICENSE](LICENSE)。
