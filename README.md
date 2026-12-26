<!-- spell-checker: disable -->

<div align="center"></div>
<br>
<div align="center">

「 Google AI Studio 轻量简体中文界面汉化油猴脚本 」

</div>

[📦 安装](#安装)

[📚 功能](#功能)

[👻 兼容性](#兼容性)

[🐛 版本历史](#版本历史)

[📖 参与开发](#参与项目)

# 安装
需要浏览器装有 [Tampermonkey](https://www.tampermonkey.net/)、[Violentmonkey](https://violentmonkey.github.io/) 或 [ScriptCat](https://docs.scriptcat.org/) 插件，下方表格中挑一个链接安装。

**注意事项**
- 安装完成后，访问或刷新 [https://aistudio.google.com/](https://aistudio.google.com/) 即可生效；如需临时关闭，直接在脚本管理器中关闭本脚本开关即可。
- 脚本通过 `@resource` 自带本地保底词典，并支持每周静默热更新词库与按需调用 Google 翻译接口补译长段说明。首次请求外部域名（`raw.githubusercontent.com`、`cdn.jsdelivr.net`、`translate.googleapis.com`）时，脚本管理器可能会提示“脚本试图访问跨域资源”，请选择“始终允许”。

| 正式版 (jsDelivr 源) | 正式版 (GitHub 源) | 预览版 (dev 分支) |
| --- | --- | --- |
| [安装](https://cdn.jsdelivr.net/gh/Jenision/google-ai-studio-zh-cn@main/dist/google-ai-studio-zh-cn.user.js) | [安装](https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/main/dist/google-ai-studio-zh-cn.user.js) | [安装](https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/dev/dist/google-ai-studio-zh-cn.user.js) |

# 功能
- **核心逻辑与词库彻底解耦（保底 + 每周静默热更新）**：
  - 安装脚本时通过 `@resource` 同步缓存保底词典，打开页面零闪烁、断网可用。
  - 每周在后台静默检查一次轻量清单 `dict-manifest.json`（优先 `GitHub Raw`，失败自动切换 `jsDelivr` 兜底），词库有更新时自动热拉取 `dictionaries.json` 生效，无需更新油猴脚本。
  - 零油猴菜单项、零弹窗干扰、零全局变量污染，极致轻便。
- **10 大短词条 JSON 词库 + 60+ 通用动态模板正则**：
  - 精准覆盖侧边栏导航、Playground 对话工作区、多模态运行设置、用户设置、模型选择弹窗、Build 应用构建与 IDE、开发者后台（API 密钥、用量、速率限制、结算、智能体、日志）及文档导航外壳。
  - 通用正则覆盖 Token 计数、价格行（`$X / $Y`）、发布日期、相对时间、思考时长、快捷键与中英混排模板。
  - **文档中心路由级隔离**：在 `/docs`、`/api-reference`、`/learn` 页面仅汉化侧边栏分类、网页标题与外壳导航，技术文档正文与 API 参数保持英文原貌。
- **白名单长句自动补译 + 术语纠偏 + 智能缓存**：
  - 词库专注维护短词条，大段说明（悬浮提示、模型简介、设置说明、弹窗提示、更新公告、空状态引导）交由 Google 免费翻译接口按需补译。
  - 翻译结果读取时动态套用可热更新的术语纠偏表（`glossary.json`，如 `令牌 → Token`、`双子座 → Gemini`、`游乐场 → Playground`），并缓存在本地（最多 500 条，30 天自动过期刷新）。
  - 严格屏蔽聊天记录、系统提示词、历史记录、输入框、代码编辑器（Monaco / CodeMirror）、`.notranslate`、图标字体及文档正文，绝不触碰隐私与代码内容。

# 兼容性

## 脚本管理器
- [Tampermonkey](https://www.tampermonkey.net/) / [Violentmonkey](https://violentmonkey.github.io/) / [ScriptCat](https://docs.scriptcat.org/)：完整支持。

# 版本历史

当前项目处于 **架构解耦与全站汉化测试阶段**（当前开发版本号冻结为 `1.0.0-dev`），所有功能优化、词库补充与问题修复均在 `dev` 分支迭代，待完整验收通过后统一合并至 `main` 并正式发版。

## 开发与发版规范
- **构建与测试**：修改 `src/` 源码或词库 JSON 后，运行 `npm ci && npm run build` 生成 `dist/google-ai-studio-zh-cn.user.js`、`dist/dictionaries.json` 与 `dist/dict-manifest.json`，运行 `npm test` 执行单元测试（或运行 `npm run check` 一键构建与校验）。
- **分支与词库地址自动绑定**：构建时自动根据版本号切换词库分支——带 `-dev` 的测试版指向 `dev` 分支，正式版指向 `main` 分支，发版时无需手动修改 URL。
- **分支策略**：日常开发与 Bug 修复均在 `dev` 分支进行；`main` 仅在确认稳定发版时合并更新。
- **版本号冻结**：开发期间保持 `1.0.0-dev` 不变，不递增版本号、不写入版本历史；仅在正式发版时统一更新版本号与变更日志并打 Tag。

# 开发者

<a href="https://github.com/Jenision/google-ai-studio-zh-cn/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Jenision/google-ai-studio-zh-cn" />
</a>

## 参与项目

### 本地开发与构建
项目采用 **ESM + 模块化 JSON 词库 + esbuild** 极简架构（仅 `esbuild` 一个开发依赖，零运行时依赖）：

```bash
# 安装开发依赖（esbuild）
npm ci

# 开发监听模式（修改源码或词库 JSON 后自动校验并重新打包）
npm run dev

# 构建核心脚本与独立词典产物到 dist/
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
│   ├── meta.js                         # UserScript 元信息头生成与分支解析
│   ├── config.js                       # 白/黑名单选择器、缓存周期与文档路由守卫
│   ├── main.js                         # 极简入口与 SPA 路由监听
│   ├── core/
│   │   ├── dict-loader.js              # @resource 保底 + 每周双源热更新加载器
│   │   ├── translator.js               # 增量 DOM 汉化引擎
│   │   └── auto-translator.js          # 白名单长句自动补译、30 天缓存与动态术语纠偏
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

### 维护与贡献词库
1. 短词条、按钮、菜单直接编辑 `src/dictionaries/data/` 对应 JSON 文件；
2. 如需修正机翻长句中的专业用词，编辑 `src/dictionaries/glossary.json`；
3. 运行 `npm run check` 验证无重复键、无大小写冲突、术语表幂等且全部单测通过后提交即可。

# 隐私声明
本脚本不收集任何统计数据，所有缓存均保存在浏览器本地。声明的油猴权限及用途如下：

| 声明权限 | 用途说明 |
| --- | --- |
| `GM_getValue` / `GM_setValue` | 缓存热更新词典、上次检查时间戳及 30 天自动翻译缓存 |
| `GM_getResourceText` | 同步读取安装脚本时自带的本地保底词典 |
| `GM_xmlhttpRequest` | 仅访问 `raw.githubusercontent.com` / `cdn.jsdelivr.net` 检查更新词库，及访问 `translate.googleapis.com` 补译白名单区域的长段 UI 说明，**绝不读取或发送用户的对话内容、文档正文、提示词或 API 密钥** |

# 开源许可

见 [LICENSE](./LICENSE).

# 第三方开源组件
- 构建阶段使用 [esbuild](https://esbuild.github.io/)（MIT License），最终产物零外部运行时依赖。
