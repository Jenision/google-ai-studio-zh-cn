<!-- spell-checker: disable -->

<div align="center"></div>
<br>
<div align="center">

「 Google AI Studio 完整简体中文界面汉化油猴脚本 」

</div>

[📦 安装](#安装)

[⚙ 设置](#设置)

[📚 功能](#功能)

[👻 兼容性](#兼容性)

[🐛 版本历史](#版本历史)

[📖 参与开发](#参与项目)

# 安装
需要浏览器装有 [Tampermonkey](https://www.tampermonkey.net/)、[Violentmonkey](https://violentmonkey.github.io/) 或 [ScriptCat](https://docs.scriptcat.org/) 插件，下方表格中挑一个链接安装。

**注意事项**
- 也可打开本仓库中的 [dist/google-ai-studio-zh-cn.user.js](dist/google-ai-studio-zh-cn.user.js)，复制全部代码并在脚本管理器中新建脚本粘贴保存。
- 安装完成后，访问或刷新 [https://aistudio.google.com/](https://aistudio.google.com/) 即可生效。
- 启用「模型简介/悬浮说明自动补译」功能访问外部翻译接口（`translate.googleapis.com`）时，脚本管理器可能会提示“脚本试图访问跨域资源”，请选择“始终允许”避免下次还提示。

| 正式版 (jsDelivr 源) | 正式版 (GitHub 源) | 预览版 (dev 分支) |
| --- | --- | --- |
| [安装](https://cdn.jsdelivr.net/gh/Jenision/google-ai-studio-zh-cn@main/dist/google-ai-studio-zh-cn.user.js) | [安装](https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/main/dist/google-ai-studio-zh-cn.user.js) | [安装](https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/dev/dist/google-ai-studio-zh-cn.user.js) |

# 设置
脚本启用后，在 [Google AI Studio](https://aistudio.google.com/) 页面点击浏览器工具栏中的脚本管理器图标，即可在油猴菜单中使用以下 6 项控制功能：

- `✅ 汉化已开启（点击暂停）` / `⏸️ 汉化已暂停（点击开启）`：一键热切换并无损还原英文原貌。
- `🔄 立即重新扫描汉化`：手动全量重扫当前页面。
- `🔍 扫描页面未汉化词条`：Shadow DOM 隔离弹窗，支持关键词搜索、**「仅显示可见文本（隐藏无障碍标签）」** 过滤、复制单条或完整 JSON 模板及导出 `.json` 文件。
- `🖍️ 高亮/取消高亮未汉化元素`：在页面上用橙色虚线框标出未汉化 UI 元素。
- `🌐 模型简介/悬浮说明自动补译：已开启 / 已关闭`：随时开关自动补译。
- `🗑️ 清空自动补译缓存`：清除本地自动补译缓存并刷新翻译。

# 功能
- **11 大模块化 JSON 词库 + 50+ 动态与中英混排正则规则**：
  - 覆盖侧边栏导航与资源库、Playground 对话工作区、零状态卡片、系统指令弹窗、快捷命令面板（`Ctrl + /`）。
  - 覆盖多模态运行设置（文本、Images 图像、Video 视频、Audio 实时语音、Decisions 决策）、用户设置 4 大标签页（General / Playground / Build / Privacy）、模型选择弹窗与价格/发布日期提示。
  - 覆盖 Build 应用构建首页、我的应用、应用广场与 App IDE、开发者后台（API 密钥、项目、用量、速率限制、支出、结算、智能体、调用日志）。
  - **文档中心路由级隔离**：在 `/docs`、`/api-reference`、`/learn` 页面仅汉化侧边栏分类、网页标题与外壳导航，技术文档正文与 API 参数保持英文原貌。
- **零闪烁浮层与悬浮说明翻译**：
  - 针对 Angular CDK 浮层（`.cdk-overlay-container`）、Google 内部弹层（`xap-inline-dialog-container`）、下拉菜单、对话框及 Tooltip 悬浮提示启用同步即时汉化。
- **安全精准的 DOM 替换**：
  - 仅原位修改 `Text.nodeValue` 及 `placeholder` / `title` / `aria-label` / `mattooltip` 属性，不破坏 Angular 数据绑定。
  - 严格跳过 `.notranslate`、`<mat-icon>`、`.material-symbols-*`、`.google-symbols` 图标字体，防止图标异常。
  - 严格保护用户提示词正文、模型回复 Markdown（`ms-cmark-node`）、代码块（`<pre>` / `<code>` / Monaco / CodeMirror）及可编辑区域。
  - 基于 `WeakMap` 记录原文，切换暂停时无损还原英文原貌，避免内存泄漏。
- **按需缓存自动补译（可选，默认开启）**：
  - 对词库尚未收录的新上线模型简介与悬浮提示，通过 `GM_xmlhttpRequest` 自动翻译并持久化缓存至本地存储（`GM_setValue`），同一词条仅请求一次，绝不触碰聊天内容、文档正文与代码区。

# 兼容性

## 脚本管理器
- [Tampermonkey](https://www.tampermonkey.net/) / [Violentmonkey](https://violentmonkey.github.io/) / [ScriptCat](https://docs.scriptcat.org/)：完整支持。

# 版本历史

当前项目处于 **模块化重构与全站汉化测试阶段**（当前开发版本号冻结为 `1.0.0-dev`），所有功能优化、词库补充与问题修复均在 `dev` 分支迭代，待完整验收通过后统一合并至 `main` 并正式发版。

## 开发与发版规范
- **构建与测试**：修改 `src/` 源码或 `src/dictionaries/data/` JSON 词库后，运行 `npm ci && npm run build` 生成 `dist/google-ai-studio-zh-cn.user.js`，运行 `npm test` 执行单元测试（或运行 `npm run check` 一键构建与校验）。
- **分支策略**：日常开发与 Bug 修复均在 `dev` 分支进行；`main` 仅在确认稳定发版时合并更新。
- **版本号冻结**：开发期间保持 `1.0.0-dev` 不变，不递增版本号、不写入版本历史；仅在正式发版时统一更新版本号与变更日志并打 Tag。

# 开发者

<a href="https://github.com/Jenision/google-ai-studio-zh-cn/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Jenision/google-ai-studio-zh-cn" />
</a>

## 参与项目

### 本地开发与构建
项目采用 **ESM + JSON 词库 + esbuild** 极简工程架构（仅 `esbuild` 一个开发依赖，零运行时依赖）：

```bash
# 安装开发依赖（esbuild）
npm ci

# 开发监听模式（修改源码或 JSON 词库后自动校验并重新打包）
npm run dev

# 构建未压缩可读单文件油猴脚本到 dist/google-ai-studio-zh-cn.user.js
npm run build

# 运行单元测试与产物 VM 沙盒测试
npm test

# 一键构建 + 全量验证
npm run check
```

### 项目结构
```text
google-ai-studio-zh-cn/
├── .github/workflows/ci.yml            # GitHub Actions 自动构建与测试流水线
├── src/
│   ├── meta.js                         # UserScript 元信息头
│   ├── config.js                       # 选择器白/黑名单、浮层配置与文档路由守卫
│   ├── main.js                         # 入口、SPA 路由监听与调试接口
│   ├── core/
│   │   ├── translator.js               # 增量 DOM 汉化引擎与无损还原
│   │   ├── auto-translator.js          # 模型简介/悬浮提示缓存自动补译
│   │   ├── scanner.js                  # 未汉化词条扫描器与导出弹窗
│   │   ├── scanner-styles.js           # 扫描器 Shadow DOM 独立样式
│   │   └── menu.js                     # 油猴菜单控制器
│   └── dictionaries/
│       ├── data/
│       │   ├── common.json             # 通用按钮、状态、时间与套餐提示
│       │   ├── navigation.json         # 侧边栏、顶部导航、底栏与资源库
│       │   ├── workspace.json          # Playground 工作区、指令弹窗与命令面板
│       │   ├── run-settings.json       # 运行设置、参数、工具与安全设置
│       │   ├── explore-media.json      # 实时语音、图像/视频/音频生成
│       │   ├── build-ide.json          # Build 首页、我的应用、应用广场与 IDE
│       │   ├── user-settings.json      # 用户设置弹窗（4 大标签页）
│       │   ├── dashboard-api.json      # 开发者后台、API 密钥、用量、智能体与日志
│       │   ├── docs-nav.json           # 文档中心侧边栏分类、标题与外壳导航
│       │   ├── models.json             # 模型选择弹窗与模型简介
│       │   └── tooltips.json           # 运行设置与工作区悬浮说明
│       ├── patterns.js                 # 动态文本与中英混排正则匹配规则
│       └── index.js                    # 词库聚合与匹配管线
├── scripts/build.mjs                   # esbuild 打包脚本与词库冲突/版本校验插件
├── tests/run-tests.mjs                 # 单元测试与产物沙盒测试
├── dist/google-ai-studio-zh-cn.user.js # 构建生成的完整可读单文件脚本
├── LICENSE                             # MIT 开源协议
└── package.json
```

### 贡献词库
当 Google AI Studio 上线新界面或新词条时：
1. 点击油猴菜单中的 **「🔍 扫描页面未汉化词条」**；
2. 勾选 **「仅显示可见文本（隐藏无障碍标签）」** 并点击 **「复制 JSON 模板」**；
3. 将译文直接合入 `src/dictionaries/data/` 对应 JSON 文件，运行 `npm run check` 验证无重复键与冲突后提交 PR 即可。

# 隐私声明
本脚本不收集任何统计数据，所有设置与缓存均保存在本地。声明的油猴权限及用途如下：

| 声明权限 | 用途说明 |
| --- | --- |
| `GM_getValue` / `GM_setValue` | 保存汉化开关状态、自动补译开关及本地翻译缓存 |
| `GM_registerMenuCommand` / `GM_unregisterMenuCommand` | 在油猴扩展菜单中注册与动态更新控制项 |
| `GM_setClipboard` | 在未汉化扫描器中一键复制 JSON 词库模板 |
| `GM_xmlhttpRequest`（`@connect translate.googleapis.com`） | 仅用于按需翻译未收录的模型简介与悬浮提示词条，**绝不读取或发送用户的对话内容、文档正文、提示词或 API 密钥** |

# 开源许可

见 [LICENSE](./LICENSE).

# 第三方开源组件
- 构建阶段使用 [esbuild](https://esbuild.github.io/)（MIT License），最终产物零外部运行时依赖。
