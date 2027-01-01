<div align="center"><a name="readme-top"></a>

# [Google AI Studio 中文化插件][github-project-link]

> 让 Google AI Studio (`aistudio.google.com`) 界面全面简体中文化（轻量解耦版）

**简体中文** · [反馈问题][github-issues-link] · [开源许可](./LICENSE)

<!-- SHIELD GROUP -->

[![GitHub stars][github-stars-shield]][github-stars-link]
[![GitHub forks][github-forks-shield]][github-forks-link]
[![GitHub issues][github-issues-shield]][github-issues-link]
[![license MIT][github-license-shield]][github-license-link]

</div>

> [!NOTE]
> 当前 `dev` 分支处于 **架构解耦与全站汉化测试阶段**（开发版本号冻结为 `1.0.0-dev`），所有功能优化、词库补充与问题修复均在 `dev` 分支迭代，待完整验收通过后统一合并至 `main` 并正式发版。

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

- [x] **核心逻辑与词库彻底解耦（保底 + 每周静默热更新）**
  - 安装脚本时通过 `@resource` 同步缓存本地保底词典，打开页面零闪烁、断网可用。
  - 每周在后台静默检查一次轻量清单 `dict-manifest.json`（优先 `GitHub Raw`，失败自动切换 `jsDelivr` 兜底），词库有更新时自动热拉取 `dictionaries.json` 生效，无需更新油猴脚本。
  - 零油猴菜单项、零弹窗干扰、零全局变量污染，极致轻便。
- [x] **10 大短词条 JSON 词库 + 60+ 通用动态模板正则**
  - 精准覆盖侧边栏导航、Playground 对话工作区、多模态运行设置、用户设置、模型选择弹窗、Build 应用构建与 IDE、开发者后台（API 密钥、用量、速率限制、结算、智能体、日志）及文档导航外壳。
  - 通用正则覆盖 Token 计数、价格行（`$X / $Y`）、发布日期、相对时间、思考时长、快捷键与中英混排模板。
  - **文档中心路由级隔离**：在 `/docs`、`/api-reference`、`/learn` 页面仅汉化侧边栏分类、网页标题与外壳导航，技术文档正文与 API 参数保持英文原貌。
- [x] **白名单长句自动补译 + 术语纠偏 + 智能缓存**
  - 词库专注维护短词条，大段说明（悬浮提示、模型简介、设置说明、弹窗提示、更新公告、空状态引导）交由 Google 免费翻译接口按需补译。
  - 翻译结果读取时动态套用可热更新的术语纠偏表（`glossary.json`，如 `令牌 → Token`、`双子座 → Gemini`、`游乐场 → Playground`），并缓存在本地（最多 500 条，30 天自动过期刷新）。
  - 严格屏蔽聊天记录、系统提示词、历史记录、输入框、代码编辑器（Monaco / CodeMirror）、`.notranslate`、图标字体及文档正文，绝不触碰隐私与代码内容。

## 🌐 兼容环境

浏览器类型 | 支持的脚本管理器
:---: | :---:
Chrome / Edge（Chromium 内核） | [Tampermonkey][Tampermonkey], [Violentmonkey][Violentmonkey], [ScriptCat][ScriptCat]
Android Chrome（Root / LSPatch） | [ChromeXt][ChromeXt]（请使用下方 ChromeXt 专用安装源）
Firefox（Gecko 内核） | [Tampermonkey][Tampermonkey], [Violentmonkey][Violentmonkey]
Safari（macOS / iOS） | [Tampermonkey][Tampermonkey], [Stay][Stay]

## 💻 安装指南

1. 安装用户脚本管理器：
   - 推荐：[Tampermonkey][Tampermonkey]、[Violentmonkey][Violentmonkey] 或 [ScriptCat][ScriptCat]
2. **基于 Chrome / Chromium 内核浏览器：**
   1. 务必开启“扩展程序”管理中的 **“开发者模式”**
   2. 务必开启“扩展程序”管理中脚本管理器扩展的 **“允许运行用户脚本”**
   3. 具体可参考 [Tampermonkey 官方指引](https://www.tampermonkey.net/faq.php#Q209)
3. 选择安装源：
   - [jsDelivr 源【预览版 `dev`】][jsdelivr-dev-js]
   - [GitHub 源【预览版 `dev`】][github-dev-js]
   - [jsDelivr 源【正式版】][jsdelivr-main-js]
   - [GitHub 源【正式版】][github-main-js]
   - [ChromeXt 专用源【Android Chrome · 预览版 `dev`】][jsdelivr-dev-chromext-js]（[GitHub 源][github-dev-chromext-js]）
4. 访问或刷新 [https://aistudio.google.com/](https://aistudio.google.com/) 即可生效；如需临时关闭，直接在脚本管理器中关闭本脚本开关即可。

> [!NOTE]
> 脚本支持每周静默热更新词库及按需补译长段说明。首次请求外部域名（`raw.githubusercontent.com`、`cdn.jsdelivr.net`、`translate.googleapis.com`）时，脚本管理器可能会提示“脚本试图访问跨域资源”，请选择 **“始终允许”**。

## 🔧 本地开发与构建

```bash
# 安装依赖（构建阶段使用 esbuild，最终产物零外部运行时依赖）
npm ci

# 构建 dist/google-ai-studio-zh-cn.user.js、dictionaries.json 与 dict-manifest.json
npm run build

# 运行单元测试与产物沙盒测试
npm test

# 一键构建 + 校验
npm run check
```

> [!IMPORTANT]
> **分支与发版规范**：
> - 构建时自动根据版本号切换词库分支：带 `-dev` 的测试版指向 `dev` 分支，正式版指向 `main` 分支。
> - 日常开发与 Bug 修复均在 `dev` 分支进行；`main` 仅在确认稳定发版时合并更新。
> - 开发期间版本号保持 `1.0.0-dev` 不变；仅在正式发版时统一更新版本号、写入变更日志并打 Tag。

<details>
<summary><kbd>查看项目结构</kbd></summary>

```text
google-ai-studio-zh-cn/
├── .github/workflows/ci.yml            # GitHub Actions 自动构建与测试流水线
├── src/
│   ├── meta.js                         # UserScript 元信息头
│   ├── config.js                       # 选择器白/黑名单与全局配置
│   ├── main.js                         # 入口、SPA 路由监听与词库热更新
│   ├── core/                           # 增量 DOM 汉化引擎与白名单自动补译
│   └── dictionaries/
│       ├── data/
│       │   ├── common.json             # 通用按钮、状态与时间短词条
│       │   ├── navigation.json         # 侧边栏、顶部导航、底栏与资源库
│       │   ├── workspace.json          # Playground 工作区、指令弹窗与命令面板
│       │   ├── run-settings.json       # 运行设置、参数、工具与安全设置短词条
│       │   ├── explore-media.json      # 实时语音、图像/视频/音频生成
│       │   ├── build-ide.json          # Build 首页、我的应用、应用广场与 IDE
│       │   ├── user-settings.json      # 用户设置弹窗短词条
│       │   ├── dashboard-api.json      # 开发者后台、API 密钥、用量、智能体与日志
│       │   ├── docs-nav.json           # 文档中心侧边栏分类、标题与外壳导航
│       │   └── models.json             # 模型选择弹窗短标签
│       ├── glossary.json               # 机翻术语纠偏表（随远程词典一起热更新）
│       ├── patterns.js                 # 动态文本与中英混排正则匹配规则
│       └── index.js                    # 运行时词典存储、术语纠偏与匹配管线
├── scripts/build.mjs                   # esbuild 打包脚本、冲突/幂等校验与词典清单生成
├── tests/run-tests.mjs                 # 单元测试与产物沙盒测试
├── dist/
│   ├── google-ai-studio-zh-cn.user.js  # 轻量可读核心油猴脚本
│   ├── dictionaries.json               # 合并压缩的独立总词典（短词条 + 术语纠偏表）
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

#### v1.0.0-dev (开发中)

1. 架构重构：
   - 引入 `esbuild` 构建管线，将词库解耦为独立 `dictionaries.json` 与 `dict-manifest.json`，支持 `@resource` 本地保底与每周静默热更新。
   - 精简油猴菜单与扫描器弹窗，保持零 UI 侵入。
2. 词库与补译优化：
   - 扩展 10 大 JSON 词库与 60+ 正则模板，新增 `glossary.json` 术语纠偏与零状态模板卡片补译支持。

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🔒 隐私声明

本脚本不收集任何统计数据，所有缓存均保存在浏览器本地。声明的油猴权限及用途如下：

| 声明权限 | 用途说明 |
| :--- | :--- |
| `GM_getValue` / `GM_setValue` | 缓存热更新词典、上次检查时间戳及 30 天自动翻译缓存 |
| `GM_getResourceText` | 同步读取安装脚本时自带的本地保底词典 |
| `GM_xmlhttpRequest` | 仅访问 `raw.githubusercontent.com` / `cdn.jsdelivr.net` 检查更新词库，及访问 `translate.googleapis.com` 补译白名单区域的长段 UI 说明，**绝不读取或发送用户的对话内容、文档正文、提示词或 API 密钥** |

## 🤝 参与贡献

欢迎通过以下方式维护与贡献词库：

1. 短词条、按钮、菜单直接编辑 `src/dictionaries/data/` 对应 JSON 文件
2. 如需修正机翻长句中的专业用词，编辑 `src/dictionaries/glossary.json`
3. 运行 `npm run check` 验证无重复键、无大小写冲突、术语表幂等且全部单测通过后提交 PR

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
- README 排版参考：[maboloshi/github-chinese](https://github.com/maboloshi/github-chinese)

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
[jsdelivr-dev-js]: https://cdn.jsdelivr.net/gh/Jenision/google-ai-studio-zh-cn@dev/dist/google-ai-studio-zh-cn.user.js "jsDelivr 源（预览版）"
[github-dev-js]: https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/dev/dist/google-ai-studio-zh-cn.user.js "GitHub 源（预览版）"
[jsdelivr-dev-chromext-js]: https://cdn.jsdelivr.net/gh/Jenision/google-ai-studio-zh-cn@dev/dist/google-ai-studio-zh-cn-chromext.user.js "jsDelivr 源（ChromeXt 专用 · 预览版）"
[github-dev-chromext-js]: https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/dev/dist/google-ai-studio-zh-cn-chromext.user.js "GitHub 源（ChromeXt 专用 · 预览版）"
[jsdelivr-main-js]: https://cdn.jsdelivr.net/gh/Jenision/google-ai-studio-zh-cn@main/dist/google-ai-studio-zh-cn.user.js "jsDelivr 源（正式版）"
[github-main-js]: https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/main/dist/google-ai-studio-zh-cn.user.js "GitHub 源（正式版）"
