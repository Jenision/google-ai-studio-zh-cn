<div align="center"><a name="readme-top"></a>

# [Google AI Studio 中文化插件][github-project-link]

> 让 Google AI Studio (`aistudio.google.com`) 界面全面简体中文化（轻量解耦版）

**简体中文** · [发行版][github-releases-link] · [反馈问题][github-issues-link] · [开源许可](./LICENSE)

<!-- SHIELD GROUP -->

[![GitHub release][github-release-shield]][github-releases-link]
[![GitHub stars][github-stars-shield]][github-stars-link]
[![GitHub forks][github-forks-shield]][github-forks-link]
[![GitHub issues][github-issues-shield]][github-issues-link]
[![license MIT][github-license-shield]][github-license-link]

</div>

<details>
<summary><kbd>目录树</kbd></summary>

#### TOC
- [🌟 功能特性](#-功能特性)
- [🌐 兼容环境](#-兼容环境)
- [💻 安装指南](#-安装指南)
- [🔧 本地开发与构建](#-本地开发与构建)
- [🔄 更新日志](#-更新日志)
- [🔒 隐私声明](#-隐私声明)
- [🤝 参与贡献](#-参与贡献)
- [🙏 特别鸣谢](#-特别鸣谢)
- [📈 项目统计](#-项目统计)
</details>

## 🌟 功能特性

- [x] **核心逻辑与词库彻底解耦（`@require` 静态基线 + 本地缓存 + 每周静默热更新）**
  - 安装脚本时由脚本管理器通过 `@require` 预加载 `dictionaries.js` 静态基线词库，打开页面零网络依赖秒级生效、断网可用，完美兼容桌面端与 Android ChromeXt / PWA。
  - 每周在后台静默检查一次轻量清单 `dict-manifest.json`，词库有更新时自动热拉取 `dictionaries.json` 并持久化至本地缓存，无需频繁更新油猴脚本。
  - 零油猴菜单项、零弹窗干扰、零全局变量残留，极致轻便。
- [x] **10 大短词条 JSON 词库 + 60+ 通用动态模板正则**
  - 精准覆盖侧边栏导航、Playground 对话工作区、多模态运行设置、用户设置、模型选择弹窗、Build 应用构建与 IDE、开发者后台（API 密钥、用量、速率限制、计费、智能体、日志）及文档导航外壳。
  - 通用正则精准覆盖 Token 计数、价格行（`$X / $Y`）、发布日期、相对时间、思考时长、快捷键与中英混排模板，严格约束边界防止误伤长句。
  - **文档中心路由级隔离**：在 `/docs`、`/api-reference`、`/learn` 页面仅汉化侧边栏分类、网页标题与外壳导航，技术文档正文与 API 参数保持英文原貌。
- [x] **白名单长句自动补译 + 术语纠偏 + LRU 智能缓存**
  - 词库专注维护短词条，大段说明（悬浮提示、模型简介、设置说明、弹窗提示、更新公告、零状态模板与引导）交由 Google 免费翻译接口按需补译，内置失败负缓存与熔断保护。
  - 翻译结果读取时动态套用可热更新的术语纠偏表（`glossary.json`，如 `令牌 → Token`、`双子座 → Gemini`、`游乐场 → Playground`），并采用 LRU 持久化缓存（最多 500 条，30 天自动过期刷新）。
  - 严格屏蔽聊天记录、系统提示词、历史记录、下拉选项（项目名/提示词名）、输入框、代码编辑器（Monaco / CodeMirror）、`.notranslate`、图标字体及文档正文，绝不触碰隐私与代码内容。

## 🌐 兼容环境

浏览器类型 | 支持的脚本管理器
:---: | :---:
Chrome / Edge（Chromium 内核） | [Tampermonkey][Tampermonkey], [Violentmonkey][Violentmonkey], [ScriptCat][ScriptCat]
Android Chrome（Root / LSPatch） | [ChromeXt][ChromeXt]
Firefox（Gecko 内核） | [Tampermonkey][Tampermonkey], [Violentmonkey][Violentmonkey]
Safari（macOS / iOS） | [Tampermonkey][Tampermonkey], [Stay][Stay]

## 💻 安装指南

1. 安装用户脚本管理器：
   - 推荐：[Tampermonkey][Tampermonkey]、[Violentmonkey][Violentmonkey] 或 [ScriptCat][ScriptCat]
1. **基于 Chrome / Chromium 内核浏览器：**
   1. 务必开启“扩展程序”管理中的 **“开发者模式”**
   1. 务必开启“扩展程序”管理中脚本管理器扩展的 **“允许运行用户脚本”**
   1. 具体可参考 [Tampermonkey 官方指引](https://www.tampermonkey.net/faq.php#Q209)
1. 选择安装源（全平台与 ChromeXt 通用）：

| 版本通道 | GitHub 源 | jsDelivr 镜像源 |
| :--- | :---: | :---: |
| **正式版（`main`，推荐）** | [安装 `v1.0.0`][github-main-js] | [安装 `v1.0.0`][jsdelivr-main-js] |
| **开发版（`dev`）** | [预览 `dev`][github-dev-js] | — |

1. 访问或刷新 [https://aistudio.google.com/](https://aistudio.google.com/) 即可生效；如需临时关闭，直接在脚本管理器中关闭本脚本开关即可。
1. 必要时，重启浏览器或硬刷新（`Ctrl/⌘ + Shift + R`）。

> [!NOTE]
> **版本说明**：
> - 🛡️ **正式版（`main`）**：经过完整验收与自动化测试，推荐日常使用，并支持脚本管理器自动检查更新与每周词库热更新。
> - 🚀 **开发版（`dev`）**：包含最新实验性改进与词库补充，适合尝鲜与协助测试。

> [!TIP]
> **首次使用提示与排查**：
> - 脚本支持每周静默热更新词库及按需补译长段说明。首次请求外部域名（`raw.githubusercontent.com`、`translate.googleapis.com`）时，脚本管理器可能会提示“脚本试图访问跨域资源”，请选择 **“始终允许”**。
> - 若安装后未生效，请检查脚本管理器是否已正常拉取 `@require` 词库（`raw.githubusercontent.com`）；在 Tampermonkey 中可前往“设置 → 外部资源”确认允许更新外部资源后重装。

## 🔧 本地开发与构建

> 环境要求：Node.js `>= 20.0.0`

1. 克隆仓库并安装依赖：
   ```bash
   git clone https://github.com/Jenision/google-ai-studio-zh-cn.git
   cd google-ai-studio-zh-cn
   npm ci
   ```
1. 构建与测试：
   ```bash
   npm run build   # 构建 dist/google-ai-studio-zh-cn.user.js、dictionaries.js、dictionaries.json 与 dict-manifest.json
   npm run dev     # 监听 src/ 与词库变化实时增量构建
   npm test        # 运行 node:test 单元测试与产物沙盒测试
   npm run check   # 一键构建 + 全量校验
   ```

> [!NOTE]
> **分支与发版规范**：
> - 构建时自动根据版本号切换词库与更新通道分支：带 `-dev` 的测试版指向 `dev` 分支，正式版指向 `main` 分支。
> - 日常开发与修复均在 `dev` 分支进行；`main` 仅在确认稳定发版时合并更新并打 Tag。
> - 每次提交都会由 GitHub Actions 自动校验单元测试、产物语法以及 `dist/` 同步状态。

<details>
<summary><kbd>查看项目结构</kbd></summary>

```text
google-ai-studio-zh-cn/
├── .github/
│   ├── ISSUE_TEMPLATE/                 # Bug 反馈与功能建议模板
│   └── workflows/ci.yml                # GitHub Actions 自动构建、语法校验与测试流水线
├── src/
│   ├── meta.js                         # UserScript 元信息头（含自动更新与 @require 基线）
│   ├── config.js                       # 选择器白/黑名单与全局配置
│   ├── main.js                         # 入口、非 HTML 守卫、SPA 路由监听与词库热更新
│   ├── core/                           # 增量 DOM 汉化引擎、词库热更新加载器与白名单自动补译
│   └── dictionaries/
│       ├── data/
│       │   ├── common.json             # 通用按钮、状态与时间短词条
│       │   ├── navigation.json         # 侧边栏、顶部导航、底栏与资源库
│       │   ├── workspace.json          # Playground 工作区、指令弹窗与命令面板
│       │   ├── run-settings.json       # 运行设置、参数、工具与安全设置短词条
│       │   ├── explore-media.json      # 实时语音、图像/视频/音频生成
│       │   ├── build-ide.json          # Build 首页、我的应用、应用广场与 IDE
│       │   ├── user-settings.json      # 用户设置弹窗短词条
│       │   ├── dashboard-api.json      # 开发者后台、API 密钥、用量、计费、智能体与日志
│       │   ├── docs-nav.json           # 文档中心侧边栏分类、标题与外壳导航
│       │   └── models.json             # 模型选择弹窗短标签
│       ├── glossary.json               # 机翻术语纠偏表（随远程词典一起热更新）
│       ├── patterns.js                 # 动态文本与中英混排正则匹配规则
│       └── index.js                    # 运行时词典存储、术语纠偏与匹配管线
├── scripts/build.mjs                   # esbuild 打包脚本、冲突/幂等校验与词典清单生成
├── tests/run-tests.mjs                 # 单元测试与产物沙盒回归测试
├── dist/
│   ├── google-ai-studio-zh-cn.user.js  # 轻量可读核心油猴脚本
│   ├── dictionaries.js                 # @require 静态基线词典脚本（零网络依赖秒加载）
│   ├── dictionaries.json               # 合并压缩的独立总词典（供热更新拉取）
│   └── dict-manifest.json              # 词典版本与哈希清单（供每周检查更新）
├── LICENSE                             # MIT 开源协议
└── package.json
```

</details>

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🔄 更新日志

### 最新版本

#### v1.0.0 (2027-01-02)

1. 架构重构：
   - 引入 `esbuild` 构建管线，将核心脚本与词库彻底解耦为 `dictionaries.js`（`@require` 零网络基线）、`dictionaries.json` 与 `dict-manifest.json`，支持本地持久化缓存与每周静默热更新。
   - 精简冗余油猴菜单与扫描器弹窗，保持零 UI 侵入、零全局变量残留，全平台（含 Android ChromeXt / PWA）统一使用同一份主脚本。
1. 词库与补译引擎：
   - 完整覆盖 10 大模块化 JSON 短词库与 60+ 通用动态模板正则，支持文档中心路由级正文隔离与 `glossary.json` 可热更新术语纠偏。
   - 收紧白名单自动补译与正则匹配边界，保护连字符模型名与下拉选项（项目名/提示词名）不被误译或泄露。
1. 修复与加固：
   - 修复词库热更新在网络失败或 CDN 缓存延迟导致哈希不一致时提前写入检查时间戳、误锁 7 天的问题。
   - 修复沙盒环境下 SPA 路由切换未触发重扫的问题，补充非 HTML 文档守卫与启动异常兜底。
   - 优化大页面 DOM 扫描性能：对代码编辑器、Markdown 回复与文档正文子树做提前剪枝，分离属性变更队列并跳过已卸载节点。
   - 为自动补译引入真 LRU 缓存、防抖写盘、会话级失败负缓存与连续失败熔断机制。
1. 工程与质量：
   - 补充 `@homepageURL`、`@supportURL`、`@updateURL` 与 `@downloadURL` 元信息头，声明 Node.js `>= 20.0.0`。
   - 完善 `node:test` 核心与回归测试套件，加固 GitHub Actions CI（产物语法检查与 `dist/` 同步校验）。

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🔒 隐私声明

本脚本不收集任何统计数据，所有缓存均保存在浏览器本地。声明的外部资源与油猴权限用途如下：

| 声明项 | 用途说明 |
| :--- | :--- |
| `@require` | 安装或更新脚本时从 `raw.githubusercontent.com` 预加载静态基线词典 `dictionaries.js` |
| `GM_getValue` / `GM_setValue` | 缓存远程词典、上次检查时间戳及 30 天自动翻译缓存 |
| `GM_xmlhttpRequest` | 仅访问 `raw.githubusercontent.com` 每周静默检查并热更新词库，及访问 `translate.googleapis.com` 补译白名单区域的长段 UI 说明，**绝不读取或发送用户的对话内容、文档正文、下拉项目名、提示词或 API 密钥** |

## 🤝 参与贡献

欢迎通过以下方式维护与贡献词库：

1. 短词条、按钮、菜单直接编辑 `src/dictionaries/data/` 对应 JSON 文件
1. 如需修正机翻长句中的专业用词，编辑 `src/dictionaries/glossary.json`
1. 运行 `npm run check` 验证无重复键、无大小写冲突、术语表幂等且全部单测通过后提交 PR

[![][pr-welcome-shield]][pr-welcome-link]

## 🙏 特别鸣谢

### 核心团队

- [Jenision](https://github.com/Jenision) - 项目作者

### 贡献者墙

<a href="https://github.com/Jenision/google-ai-studio-zh-cn/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Jenision/google-ai-studio-zh-cn" alt="Contributors" />
</a>

### 开源许可与致谢

- 本项目基于 [MIT License](./LICENSE) 开源。
- 构建阶段使用 [esbuild](https://esbuild.github.io/)（MIT License），最终产物零外部运行时依赖。
- README 排版模板参考：[maboloshi/github-chinese](https://github.com/maboloshi/github-chinese)

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 📈 项目统计

<a href="https://star-history.dera.page/#Jenision/google-ai-studio-zh-cn&Timeline">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=Jenision/google-ai-studio-zh-cn&type=Timeline&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://star-history.dera.page/svg?repos=Jenision/google-ai-studio-zh-cn&type=Timeline" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=Jenision/google-ai-studio-zh-cn&type=Timeline" width="75%" />
  </picture>
</a>

<div align="right">

[![][back-to-top]](#readme-top)

</div>

<!-- LINK GROUP -->

[back-to-top]: https://img.shields.io/badge/-BACK_TO_TOP-151515?style=flat-square
[github-project-link]: https://github.com/Jenision/google-ai-studio-zh-cn "Google AI Studio 中文化插件"
[github-releases-link]: https://github.com/Jenision/google-ai-studio-zh-cn/releases "发行版"
[github-release-shield]: https://img.shields.io/github/v/release/Jenision/google-ai-studio-zh-cn?style=flat-square&logo=github&label=Release
[github-issues-link]: https://github.com/Jenision/google-ai-studio-zh-cn/issues "议题"
[github-issues-shield]: https://img.shields.io/github/issues/Jenision/google-ai-studio-zh-cn?style=flat-square&logo=github&label=Issue
[github-stars-link]: https://github.com/Jenision/google-ai-studio-zh-cn/stargazers "星标"
[github-stars-shield]: https://img.shields.io/github/stars/Jenision/google-ai-studio-zh-cn?style=flat-square&logo=github&label=Star
[github-forks-link]: https://github.com/Jenision/google-ai-studio-zh-cn/network "复刻"
[github-forks-shield]: https://img.shields.io/github/forks/Jenision/google-ai-studio-zh-cn?style=flat-square&logo=github&label=Fork
[github-license-link]: https://opensource.org/licenses/MIT "MIT 许可证"
[github-license-shield]: https://img.shields.io/github/license/Jenision/google-ai-studio-zh-cn?style=flat-square&logo=github&label=License
[pr-welcome-link]: https://github.com/Jenision/google-ai-studio-zh-cn/pulls
[pr-welcome-shield]: https://img.shields.io/badge/🤯_pr_welcome-%E2%86%92-ffcb47?labelColor=black&style=for-the-badge "欢迎提交 PR"
[Tampermonkey]: https://www.tampermonkey.net/ "篡改猴"
[Violentmonkey]: https://violentmonkey.github.io/ "暴力猴"
[ScriptCat]: https://docs.scriptcat.org/ "脚本猫"
[ChromeXt]: https://github.com/JingMatrix/ChromeXt "ChromeXt"
[Stay]: https://apps.apple.com/cn/app/stay-for-safari-%E6%B5%8F%E8%A7%88%E5%99%A8%E4%BC%B4%E4%BE%A3/id1591620171 "Stay"
[github-main-js]: https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/main/dist/google-ai-studio-zh-cn.user.js "GitHub 源（正式版）"
[jsdelivr-main-js]: https://cdn.jsdelivr.net/gh/Jenision/google-ai-studio-zh-cn@main/dist/google-ai-studio-zh-cn.user.js "jsDelivr 镜像源（正式版）"
[github-dev-js]: https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/dev/dist/google-ai-studio-zh-cn.user.js "GitHub 源（开发版）"
