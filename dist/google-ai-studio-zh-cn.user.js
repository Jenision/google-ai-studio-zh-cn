// ==UserScript==
// @name         Google AI Studio 完整汉化
// @namespace    https://github.com/Jenision/google-ai-studio-zh-cn
// @version      1.0.0
// @description  Google AI Studio (aistudio.google.com) 轻量简体中文界面汉化，核心脚本与词库解耦，通过 @require 静态基线实现零网络依赖秒加载，支持本地缓存与每周静默热更新，长段说明由翻译引擎按白名单自动补译并结合术语表纠偏。
// @author       Jenision
// @license      MIT
// @homepageURL  https://github.com/Jenision/google-ai-studio-zh-cn
// @supportURL   https://github.com/Jenision/google-ai-studio-zh-cn/issues
// @updateURL    https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/main/dist/google-ai-studio-zh-cn.user.js
// @downloadURL  https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/main/dist/google-ai-studio-zh-cn.user.js
// @match        https://aistudio.google.com/*
// @icon         https://www.gstatic.com/aistudio/ai_studio_favicon_2_32x32.png
// @require      https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/main/dist/dictionaries.js?v=71294f0a32db
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @connect      translate.googleapis.com
// @run-at       document-end
// ==/UserScript==

(() => {
  // src/config.js
  var STORAGE_KEYS = {
    DICT_CACHE: "aistudio_zh_dict_cache_v1",
    DICT_LAST_CHECK: "aistudio_zh_dict_last_check_v1",
    AUTO_CACHE: "aistudio_zh_auto_cache_v2"
  };
  var DICT_CHECK_INTERVAL_MS = 7 * 24 * 60 * 60 * 1e3;
  var AUTO_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
  var DICT_BRANCH = true ? "main" : "dev";
  function getDictRemoteBases(branch = DICT_BRANCH) {
    return [
      `https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/${branch}/dist`
    ];
  }
  var NODE_TYPE_ELEMENT = 1;
  var NODE_TYPE_TEXT = 3;
  var NODE_TYPE_DOCUMENT = 9;
  var NODE_TYPE_FRAGMENT = 11;
  function isExcludedElement(el, selector) {
    if (!el || typeof el.closest !== "function") {
      return false;
    }
    try {
      return Boolean(el.closest(selector));
    } catch {
      return false;
    }
  }
  var TRANSLATABLE_ATTRS = ["placeholder", "title", "aria-label", "mattooltip"];
  var MAX_TEXT_LENGTH = 500;
  var DOCS_ROUTE_RE = /^\/(?:docs|api-reference|learn)(?:\/|$)/i;
  var DOCS_SHELL_ALLOWED_SELECTOR = [
    "header",
    "nav",
    "aside",
    '[role="navigation"]',
    '[role="banner"]',
    '[role="dialog"]',
    '[role="menu"]',
    '[role="tooltip"]',
    "ms-header",
    "ms-navbar-v2",
    "ms-nav-items-v2",
    "ms-docs-nav",
    "ms-settings-menu",
    "ms-updates",
    '[class*="sidenav"]',
    '[class*="sidebar"]',
    '[class*="nav"]',
    '[class*="toolbar"]',
    '[class*="toc"]',
    ".cdk-overlay-container",
    ".cdk-overlay-pane",
    "xap-inline-dialog-container",
    "mat-dialog-container",
    ".mat-mdc-dialog-container"
  ].join(", ");
  var DOCS_ARTICLE_BODY_SELECTOR = [
    "article",
    "devsite-content",
    ".devsite-article-body",
    "ms-docs-content",
    "ms-doc-content",
    '[class*="docs-article"]',
    '[class*="article-body"]',
    '[class*="api-reference-content"]'
  ].join(", ");
  function isDocsPathname(pathname) {
    return DOCS_ROUTE_RE.test(String(pathname || ""));
  }
  function isSkippedDocsBodyElement(el, doc) {
    if (!el || el.nodeType !== NODE_TYPE_ELEMENT) {
      return false;
    }
    const pathname = doc?.location?.pathname || globalThis.location?.pathname || "";
    if (!isDocsPathname(pathname)) {
      return false;
    }
    if (isExcludedElement(el, DOCS_ARTICLE_BODY_SELECTOR)) {
      return true;
    }
    return !isExcludedElement(el, DOCS_SHELL_ALLOWED_SELECTOR);
  }
  var OVERLAY_IMMEDIATE_SELECTOR = [
    ".cdk-overlay-container",
    ".cdk-overlay-pane",
    "xap-inline-dialog-container",
    "mat-tooltip-component",
    ".mdc-tooltip",
    ".mat-mdc-tooltip",
    '[role="tooltip"]',
    '[role="dialog"]',
    '[role="menu"]',
    ".mat-mdc-menu-panel",
    ".mat-mdc-select-panel",
    "mat-dialog-container",
    ".mat-mdc-dialog-container"
  ].join(", ");
  var TOOLTIP_SELECTOR = [
    "mat-tooltip-component",
    ".mdc-tooltip",
    ".mdc-tooltip__surface",
    ".mat-mdc-tooltip",
    '[role="tooltip"]'
  ].join(", ");
  var AUTO_TRANSLATE_WHITELIST_SELECTOR = [
    // Model selector & model cards
    "ms-model-selector",
    "ms-model-selector-v3",
    "ms-model-card",
    "ms-model-empty-state",
    '[class*="model-selector"]',
    '[class*="model-card"]',
    '[class*="model-description"]',
    '[class*="model-info"]',
    '[class*="model-list"]',
    '[class*="model-option"]',
    // Run settings, user settings & parameter/safety/schema explanations
    "ms-run-settings",
    "ms-user-settings",
    "ms-settings",
    "ms-settings-menu",
    "ms-safety-settings",
    '[class*="run-settings"]',
    '[class*="user-settings"]',
    '[class*="settings-dialog"]',
    '[class*="settings-panel"]',
    '[class*="setting-description"]',
    '[class*="safety-settings"]',
    '[class*="structured-output"]',
    '[class*="function-declarations"]',
    '[class*="helper-text"]',
    "mat-hint",
    ".mat-mdc-form-field-hint",
    // Dialogs & overlays
    "xap-inline-dialog-container",
    "mat-dialog-container",
    ".mat-mdc-dialog-container",
    '[role="dialog"]',
    '[role="alertdialog"]',
    // Updates / What's New / Promo / Zero-state / Template cards / Empty states / Notices
    "ms-updates",
    "ms-whats-new",
    "ms-navbar-promo-card",
    "ms-zero-state",
    "ms-zero-state-v2",
    "ms-prompt-gallery",
    "ms-template-card",
    '[class*="whats-new"]',
    '[class*="updates-drawer"]',
    '[class*="empty-state"]',
    '[class*="zero-state"]',
    '[class*="promo-card"]',
    '[class*="template"]',
    '[class*="suggestion"]',
    '[class*="starter"]',
    '[class*="showcase"]',
    '[class*="hero"]',
    '[class*="banner"]',
    '[class*="disclaimer"]',
    '[class*="notice"]'
  ].join(", ");
  var AUTO_TRANSLATE_BLOCK_SELECTOR = [
    "ms-chat-turn",
    "ms-cmark-node",
    "ms-code-block",
    "ms-system-instructions",
    "ms-prompt-history",
    "ms-library",
    "article",
    "devsite-content",
    ".devsite-article-body",
    "ms-docs-content",
    "ms-doc-content",
    "mat-option",
    ".mat-mdc-option",
    ".mat-mdc-select-panel",
    '[role="option"]',
    '[role="listbox"]',
    ".notranslate",
    "textarea",
    "input",
    '[contenteditable="true"]',
    ".monaco-editor",
    ".cm-editor",
    ".CodeMirror",
    ".ace_editor",
    "[data-file-path]",
    ".file-tree-node"
  ].join(", ");
  var EXCLUDE_TEXT_SELECTOR = [
    "script",
    "style",
    "noscript",
    "svg",
    "canvas",
    "pre",
    "code",
    "kbd",
    "var",
    "samp",
    "textarea",
    "input",
    "select option[data-raw]",
    // Material icons, Google symbols & explicit notranslate regions
    ".notranslate",
    "mat-icon",
    ".mat-icon",
    ".material-icons",
    ".material-icons-outlined",
    ".material-icons-round",
    ".material-icons-sharp",
    ".material-symbols-outlined",
    ".material-symbols-rounded",
    ".material-symbols-sharp",
    ".google-symbols",
    '[class*="material-symbols"]',
    '[class*="material-icons"]',
    "[fonticon]",
    // Code editors, editable surfaces & IDE file paths
    '[contenteditable="true"]',
    ".monaco-editor",
    ".cm-editor",
    ".CodeMirror",
    ".ace_editor",
    "[data-file-path]",
    ".file-tree-node",
    // User prompt bodies, model outputs, and rendered markdown
    "ms-cmark-node",
    "ms-code-block",
    ".cmark-node",
    ".rendered-markdown",
    ".markdown-content",
    ".code-block",
    ".user-chunk-content",
    ".model-response-text",
    "[data-aistudio-zh-ignore]"
  ].join(", ");
  var EXCLUDE_ATTR_SELECTOR = [
    "script",
    "style",
    "noscript",
    "svg",
    "canvas",
    "pre",
    "code",
    ".monaco-editor",
    ".cm-editor",
    ".CodeMirror",
    ".ace_editor",
    "ms-cmark-node",
    "ms-code-block",
    "[data-aistudio-zh-ignore]"
  ].join(", ");

  // src/dictionaries/patterns.js
  var MONTH_MAP = {
    jan: "1",
    january: "1",
    feb: "2",
    february: "2",
    mar: "3",
    march: "3",
    apr: "4",
    april: "4",
    may: "5",
    jun: "6",
    june: "6",
    jul: "7",
    july: "7",
    aug: "8",
    august: "8",
    sep: "9",
    sept: "9",
    september: "9",
    oct: "10",
    october: "10",
    nov: "11",
    november: "11",
    dec: "12",
    december: "12"
  };
  var ACTION_VERB_MAP = {
    remove: "移除",
    disable: "禁用",
    enable: "启用",
    edit: "编辑",
    toggle: "切换",
    open: "打开",
    close: "关闭",
    clear: "清空",
    reset: "重置",
    select: "选择",
    search: "搜索",
    add: "添加",
    show: "显示",
    hide: "隐藏",
    expand: "展开",
    collapse: "收起",
    copy: "复制",
    delete: "删除",
    view: "查看",
    configure: "配置",
    manage: "管理",
    start: "开始",
    stop: "停止"
  };
  var TIME_EXPRESSION_RE = /^(?:just now|today|yesterday|this week|this month|\d+\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s+ago|(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:,?\s*\d{4})?|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}:\d{2}(?:\s*[AP]M)?|on\s+.+|at\s+\d{1,2}:\d{2}.*)$/i;
  function isTimeLikeFragment(text) {
    return TIME_EXPRESSION_RE.test(String(text || "").trim());
  }
  function formatMonthYear(monthStr, yearStr) {
    const m = MONTH_MAP[monthStr.toLowerCase()];
    if (!m) {
      return `${monthStr} ${yearStr}`;
    }
    return `${yearStr} 年 ${m} 月`;
  }
  function formatMonthDayYear(monthStr, dayStr, yearStr) {
    const m = MONTH_MAP[monthStr.toLowerCase()];
    if (!m) {
      return `${monthStr} ${dayStr}, ${yearStr}`;
    }
    return `${yearStr} 年 ${m} 月 ${dayStr} 日`;
  }
  var REGEX_PATTERNS = [
    // Token counters: "1,234 / 1,048,576 tokens" or "1,234 tokens"
    {
      name: "token_ratio",
      regex: /^([\d,.]+)\s*\/\s*([\d,.]+)\s*tokens?$/i,
      replace: (_, used, total) => `${used} / ${total} Token`
    },
    {
      name: "token_count",
      regex: /^([\d,.]+)\s*tokens?$/i,
      replace: (_, count) => `${count} Token`
    },
    {
      name: "context_window_short",
      regex: /^([\d,.]+\s*[kKmMbB])\s*context$/i,
      replace: (_, size) => `${size} 上下文`
    },
    // Thinking & execution durations
    {
      name: "thought_for_seconds",
      regex: /^Thought for\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
      replace: (_, n) => `已思考 ${n} 秒`
    },
    {
      name: "thought_for_minutes",
      regex: /^Thought for\s+([\d.]+)\s*(?:minutes?|mins?|m)$/i,
      replace: (_, n) => `已思考 ${n} 分钟`
    },
    {
      name: "thinking_for_seconds",
      regex: /^Thinking for\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
      replace: (_, n) => `思考中 ${n} 秒`
    },
    {
      name: "ran_for_duration",
      regex: /^Ran for\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
      replace: (_, n) => `运行耗时 ${n} 秒`
    },
    {
      name: "generated_in_duration",
      regex: /^Generated in\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
      replace: (_, n) => `生成耗时 ${n} 秒`
    },
    // Relative times
    {
      name: "seconds_ago",
      regex: /^(\d+)\s+seconds?\s+ago$/i,
      replace: (_, n) => `${n} 秒前`
    },
    {
      name: "minutes_ago",
      regex: /^(\d+)\s+minutes?\s+ago$/i,
      replace: (_, n) => `${n} 分钟前`
    },
    {
      name: "hours_ago",
      regex: /^(\d+)\s+hours?\s+ago$/i,
      replace: (_, n) => `${n} 小时前`
    },
    {
      name: "days_ago",
      regex: /^(\d+)\s+days?\s+ago$/i,
      replace: (_, n) => `${n} 天前`
    },
    {
      name: "weeks_ago",
      regex: /^(\d+)\s+weeks?\s+ago$/i,
      replace: (_, n) => `${n} 周前`
    },
    {
      name: "months_ago",
      regex: /^(\d+)\s+months?\s+ago$/i,
      replace: (_, n) => `${n} 个月前`
    },
    {
      name: "years_ago",
      regex: /^(\d+)\s+years?\s+ago$/i,
      replace: (_, n) => `${n} 年前`
    },
    // Prefixed metadata & timestamps
    {
      name: "last_edited_prefix",
      regex: /^Last edited\s+(.+)$/i,
      replace: (_, rest, helpers) => {
        if (!isTimeLikeFragment(rest)) {
          return null;
        }
        return `上次编辑于 ${helpers.translateFragment(rest)}`;
      }
    },
    {
      name: "updated_prefix",
      regex: /^Updated\s+(.+)$/i,
      replace: (_, rest, helpers) => {
        if (!isTimeLikeFragment(rest)) {
          return null;
        }
        return `更新于 ${helpers.translateFragment(rest)}`;
      }
    },
    {
      name: "created_prefix",
      regex: /^Created\s+(.+)$/i,
      replace: (_, rest, helpers) => {
        if (!isTimeLikeFragment(rest)) {
          return null;
        }
        return `创建于 ${helpers.translateFragment(rest)}`;
      }
    },
    {
      name: "knowledge_cutoff_month_year",
      regex: /^Knowledge cutoff:\s*([A-Za-z]+)\s+(\d{4})$/i,
      replace: (_, mon, year) => `知识截止日期：${formatMonthYear(mon, year)}`
    },
    {
      name: "knowledge_cutoff_generic",
      regex: /^Knowledge cutoff:\s*(.+)$/i,
      replace: (_, val) => `知识截止日期：${val}`
    },
    {
      name: "input_token_limit",
      regex: /^Input token limit:\s*(.+)$/i,
      replace: (_, val) => `输入 Token 上限：${val}`
    },
    {
      name: "output_token_limit",
      regex: /^Output token limit:\s*(.+)$/i,
      replace: (_, val) => `输出 Token 上限：${val}`
    },
    // Selection, counts & pagination
    {
      name: "items_selected",
      regex: /^(\d+)\s+items?\s+selected$/i,
      replace: (_, n) => `已选择 ${n} 项`
    },
    {
      name: "files_attached",
      regex: /^(\d+)\s+files?\s+attached$/i,
      replace: (_, n) => `已附加 ${n} 个文件`
    },
    {
      name: "showing_pagination",
      regex: /^Showing\s+([\d,]+)\s*[-–]\s*([\d,]+)\s+of\s+([\d,]+)$/i,
      replace: (_, start, end, total) => `显示第 ${start} - ${end} 项，共 ${total} 项`
    },
    {
      name: "results_count",
      regex: /^([\d,]+)\s+results?$/i,
      replace: (_, n) => `${n} 条结果`
    },
    // Keyboard shortcut hints in labels / buttons
    {
      name: "run_with_shortcut",
      regex: /^Run\s*\(((?:Ctrl|Cmd|Alt|Shift|Meta|Option|Enter|Return|⌘|⌥|⌃|⏎)[^)]*)\)$/i,
      replace: (_, shortcut) => `运行 (${shortcut})`
    },
    {
      name: "save_with_shortcut",
      regex: /^Save\s*\(((?:Ctrl|Cmd|Alt|Shift|Meta|Option|Enter|Return|⌘|⌥|⌃|⏎)[^)]*)\)$/i,
      replace: (_, shortcut) => `保存 (${shortcut})`
    },
    // Delete confirmation prompt
    {
      name: "confirm_delete_named",
      regex: /^Are you sure you want to delete\s+"([^"]+)"\?$/i,
      replace: (_, name) => `确定要删除“${name}”吗？`
    },
    // Document title: "Page Name | Google AI Studio"
    {
      name: "page_title",
      regex: /^(.+?)\s*\|\s*Google AI Studio$/i,
      replace: (_, prefix, helpers) => `${helpers.translateFragment(prefix)} | Google AI Studio`
    },
    // Dynamic hero / promo / model callouts
    {
      name: "build_with_model",
      regex: /^Build with\s+((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)\b(?:[^.!?]|\.\d){0,40})$/i,
      replace: (_, model) => `使用 ${model} 开始构建`
    },
    {
      name: "try_model_today",
      regex: /^Try\s+((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)\b(?:[^.!?]|\.\d){0,40}?)\s+today$/i,
      replace: (_, model) => `立即体验 ${model}`
    },
    {
      name: "try_model",
      regex: /^Try\s+((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)(?:[\s-]+(?:[\d.]+|Pro|Flash|Ultra|Nano|Lite|Live|Thinking|Preview|Experimental|Exp|Audio|Native|TTS|Image|Video|Robotics|ER|Embedding|Fast|Hydrogen|Helium|Neon|Carbon|Latest|\([^)]+\)))*)$/i,
      replace: (_, model) => `体验 ${model}`
    },
    // Hybrid official i18n mixed-language templates
    {
      name: "mixed_insert_media",
      regex: /^Insert images[、,]\s*videos[、,]\s*audio(?:或|\s*,?\s*or\s*)files$/i,
      replace: () => "插入图片、视频、音频或文件"
    },
    {
      name: "mixed_logs_setting_state",
      regex: /^设置\s*(Disabled|Enabled)$/i,
      replace: (_, state) => state.toLowerCase() === "enabled" ? "设置：已启用" : "设置：已禁用"
    },
    {
      name: "mixed_project_colon_term",
      regex: /^项目[:：]\s*(.+)$/i,
      replace: (_, rest, helpers) => {
        if (!helpers.isKnownTerm(rest)) {
          return null;
        }
        return `项目：${helpers.translateFragment(rest)}`;
      }
    },
    {
      name: "tool_dot_source",
      regex: /^(.+?)\s*·\s*Source:\s*(.+)$/i,
      replace: (_, left, right, helpers) => {
        if (!helpers.isKnownTerm(left)) {
          return null;
        }
        return `${helpers.translateFragment(left)} · 来源：${helpers.translateFragment(right)}`;
      }
    },
    {
      name: "system_instructions_colon",
      regex: /^System instructions:\s*(.+)$/i,
      replace: (_, rest, helpers) => {
        if (!helpers.isKnownTerm(rest)) {
          return null;
        }
        return `系统指令：${helpers.translateFragment(rest)}`;
      }
    },
    // Output length & token limit notices (full, multi-part, or truncated)
    {
      name: "up_to_responses_beyond",
      regex: /^Up to\s+([\d,]+)\.\s*Responses beyond\s+([\d,]+)(?:\s*tokens?)?(.*)$/i,
      replace: (_, max, threshold, tail = "") => {
        const cleanTail = tail.trim();
        if (/multiple parts/i.test(cleanTail)) {
          return `最高支持 ${max}。超过 ${threshold} Token 的回复将自动分多段续写，耗时可能更长。`;
        }
        if (/longer|slow|delay/i.test(cleanTail)) {
          return `最高支持 ${max}。超过 ${threshold} Token 的回复可能需要更长时间生成。`;
        }
        if (!cleanTail || cleanTail === "..." || cleanTail === "…") {
          return `最高支持 ${max}。超过 ${threshold} 的回复可能耗时更长...`;
        }
        return null;
      }
    },
    {
      name: "up_to_tokens",
      regex: /^Up to\s+([\d,]+)\s*tokens?\.?$/i,
      replace: (_, max) => `最高支持 ${max} Token`
    },
    {
      name: "up_to_number",
      regex: /^Up to\s+([\d,]+)\.?$/i,
      replace: (_, max) => `最高支持 ${max}`
    },
    // Usage disclaimer with configurable minutes
    {
      name: "usage_data_delay",
      regex: /^Usage data may take up to\s+(\d+)\s+minutes?\s+to update\b.*$/i,
      replace: (_, mins) => `用量数据更新最多可能存在 ${mins} 分钟延迟。`
    },
    // Source prefix: "Source: Google Search"
    {
      name: "source_prefix",
      regex: /^Source:\s*(.+)$/i,
      replace: (_, rest, helpers) => `来源：${helpers.translateFragment(rest)}`
    },
    // Safe verb + known UI term (for aria-label/title like "Edit structured output", "Collapse Tools")
    {
      name: "safe_action_known_term",
      regex: /^(Remove|Disable|Enable|Edit|Toggle|Open|Close|Clear|Reset|Select|Search|Add|Show|Hide|Expand|Collapse|Copy|Delete|View|Configure|Manage|Start|Stop)\s+(.+)$/i,
      replace: (_, verb, target, helpers) => {
        if (!helpers.isKnownTerm(target)) {
          return null;
        }
        const verbZh = ACTION_VERB_MAP[verb.toLowerCase()];
        const targetZh = helpers.translateFragment(target);
        if (!verbZh || !targetZh) {
          return null;
        }
        const needsSpace = /^[A-Za-z0-9]/.test(targetZh);
        return needsSpace ? `${verbZh} ${targetZh}` : `${verbZh}${targetZh}`;
      }
    },
    // Carousel / slides
    {
      name: "slide_of",
      regex: /^Slide\s+(\d+)\s+of\s+(\d+)$/i,
      replace: (_, cur, total) => `第 ${cur} / ${total} 页`
    },
    {
      name: "go_to_slide",
      regex: /^Go to slide\s+(\d+)$/i,
      replace: (_, num) => `跳转到第 ${num} 页`
    },
    // Live duplex session pricing: "Session: $0.09/min audio, $0.105/min audio + video. Thinking: $1.50 input / $7.50 output per 1M tokens."
    {
      name: "live_duplex_session_pricing",
      regex: /^Session:\s*\$([\d.]+)\/min audio,\s*\$([\d.]+)\/min audio \+ video\.\s*Thinking:\s*\$([\d.]+)\s*input\s*\/\s*\$([\d.]+)\s*output per 1M tokens\.$/i,
      replace: (_, audioRate, avRate, thinkIn, thinkOut) => `会话：纯音频 $${audioRate}/分钟，音视频 $${avRate}/分钟。思考：每百万 Token 输入 $${thinkIn} / 输出 $${thinkOut}。`
    },
    // Prefixed modality or tiered token pricing: e.g. "<=200K tokens • Input: $2.00 / Output: $12.00" or "Video • Output: $12.00"
    {
      name: "prefixed_model_pricing_line",
      regex: /^(.+?)\s*([•·])\s*((?:Input|Output):\s*.+)$/i,
      replace: (_, prefix, sep, rest, helpers) => {
        const prefixMap = {
          "text in / audio out": "文本输入 / 音频输出",
          "audio in / text out": "音频输入 / 文本输出",
          "text, image and video": "文本、图像与视频",
          "text, image, video": "文本、图像、视频",
          "text, image input · text output": "文本与图像输入 · 文本输出",
          "image/video": "图像/视频",
          "image (*output per image)": "图像（*按单张图片计费）",
          "video with native audio output": "含原生音频的视频输出",
          "song generation (*output per song)": "歌曲生成（*按单首歌曲计费）",
          "text": "文本",
          "audio": "音频",
          "image": "图像",
          "video": "视频"
        };
        const cleanPrefix = prefix.trim();
        const lowerPrefix = cleanPrefix.toLowerCase();
        let prefixZh = prefixMap[lowerPrefix] || null;
        if (!prefixZh) {
          const tierMatch = cleanPrefix.match(/^([<>]=?)\s*([\d,.]+\s*[kKmMbB])\s*tokens?$/i);
          if (tierMatch) {
            const op = tierMatch[1] === "<=" ? "≤" : tierMatch[1] === ">=" ? "≥" : tierMatch[1];
            prefixZh = `${op}${tierMatch[2]} Token`;
          }
        }
        const restZh = helpers.translateFragment(rest.trim());
        if (!prefixZh && restZh === rest.trim()) {
          return null;
        }
        return `${prefixZh || cleanPrefix} ${sep} ${restZh}`;
      }
    },
    // Model pricing lines: "Input: $3.00 / Output: $15.00" or "... through December 31, 2026"
    {
      name: "input_output_pricing_line",
      regex: /^Input:\s*\$([\d.]+)(?:\/([a-z]+))?\s*\/\s*Output:\s*\$([\d.]+)(?:\/([a-z]+))?(?:\s+through\s+([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4}))?$/i,
      replace: (_, inPrice, inUnit, outPrice, outUnit, mon, day, year) => {
        const unitMap = { req: "次", min: "分钟", img: "张", image: "张", song: "首" };
        const inSuffix = inUnit ? `/${unitMap[inUnit.toLowerCase()] || inUnit}` : "";
        const outSuffix = outUnit ? `/${unitMap[outUnit.toLowerCase()] || outUnit}` : "";
        if (mon && day && year) {
          return `输入：$${inPrice}${inSuffix} / 输出：$${outPrice}${outSuffix}（截至 ${formatMonthDayYear(mon, day, year)}）`;
        }
        return `输入：$${inPrice}${inSuffix} / 输出：$${outPrice}${outSuffix}`;
      }
    },
    // Input-only or Output-only pricing lines: "Input: $0.10" / "Output: $0.10/req"
    {
      name: "single_side_pricing_line",
      regex: /^(Input|Output):\s*\$([\d.]+)(?:\/([a-z]+))?$/i,
      replace: (_, side, price, unit) => {
        const unitMap = { req: "次", min: "分钟", img: "张", image: "张", song: "首" };
        const sideZh = side.toLowerCase() === "input" ? "输入" : "输出";
        const suffix = unit ? `/${unitMap[unit.toLowerCase()] || unit}` : "";
        return `${sideZh}：$${price}${suffix}`;
      }
    },
    // Model alias & pointer descriptions
    {
      name: "model_points_to",
      regex: /^Points to\s+([a-z0-9][a-z0-9._/-]*)$/i,
      replace: (_, target) => `指向 ${target}`
    },
    {
      name: "model_alias_latest",
      regex: /^An alias to our latest\s+(.+?)\.?$/i,
      replace: (_, target) => `指向最新 ${target} 的别名。`
    },
    // Model deprecation notice
    {
      name: "model_deprecated_shutdown",
      regex: /^This model is deprecated and will be shut down on\s+([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4});\s*please switch to\s+(.+?)\.?$/i,
      replace: (_, mon, day, year, target) => `此模型已弃用，将于 ${formatMonthDayYear(mon, day, year)}下线，请切换至 ${target}。`
    },
    // What's new model launch headings: "Gemini Live 1 is now available"
    {
      name: "model_now_available",
      regex: /^((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)\b(?:[^.!?]|\.\d){0,45})\s+is now available\.?$/i,
      replace: (_, model) => `${model} 现已上线`
    },
    // Pricing per 1M tokens
    {
      name: "per_million_tokens",
      regex: /^\$([\d.]+)\s*\/\s*1M\s*(input|output)?\s*tokens?$/i,
      replace: (_, price, kind) => {
        const kindZh = kind ? kind.toLowerCase() === "input" ? "输入" : "输出" : "";
        return `$${price} / 百万${kindZh} Token`;
      }
    },
    // Generic button label with keyboard shortcut (only when base label is a known term)
    {
      name: "button_with_shortcut",
      regex: /^([A-Za-z][A-Za-z\s]{1,30}?)\s*\(((?:Ctrl|Cmd|Alt|Shift|Meta|Option|⌘|⌥|⌃)[^)]+)\)$/,
      replace: (_, label, shortcut, helpers) => {
        if (!helpers.isKnownTerm(label)) {
          return null;
        }
        return `${helpers.translateFragment(label)} (${shortcut})`;
      }
    },
    // Release dates (supports Chinese YYYY年M月D日, M月 D, YYYY, and English month)
    {
      name: "release_date_zh_ymd",
      regex: /^Release date:\s*(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日$/i,
      replace: (_, year, month, day) => `发布日期：${year} 年 ${month} 月 ${day} 日`
    },
    {
      name: "release_date_zh_month",
      regex: /^Release date:\s*(\d{1,2})月\s*(\d{1,2}),?\s*(\d{4})$/i,
      replace: (_, month, day, year) => `发布日期：${year} 年 ${month} 月 ${day} 日`
    },
    {
      name: "release_date_en_month",
      regex: /^Release date:\s*([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4})$/i,
      replace: (_, mon, day, year) => `发布日期：${formatMonthDayYear(mon, day, year)}`
    },
    {
      name: "release_date_generic",
      regex: /^Release date:\s*(.+)$/i,
      replace: (_, rest) => `发布日期：${rest}`
    },
    // Dual / single model billing notices
    {
      name: "dual_model_pricing_bill",
      regex: /^This model uses\s+(.+?)\s+and\s+(.+?)\s+pricing\.\s*Developers may see both items on their bill\.$/i,
      replace: (_, modelA, modelB) => `此模型按 ${modelA} 与 ${modelB} 计费，开发者账单中可能会同时显示这两项费用。`
    },
    {
      name: "single_model_pricing_bill",
      regex: /^This model uses\s+(.+?)\s+pricing\.$/i,
      replace: (_, model) => `此模型按 ${model} 计费。`
    },
    // Plus-prefixed known UI labels (e.g. "+ New app", "+ Create new instruction", "+ New chat prompt")
    {
      name: "plus_prefix_known",
      regex: /^\+\s+(.+)$/,
      replace: (_, rest, helpers) => {
        if (!helpers.isKnownTerm(rest)) {
          return null;
        }
        return `+ ${helpers.translateFragment(rest)}`;
      }
    }
  ];

  // src/dictionaries/index.js
  var EXACT_DICT = /* @__PURE__ */ new Map();
  var LOWER_DICT = /* @__PURE__ */ new Map();
  var GLOSSARY_ENTRIES = [];
  var currentMeta = {
    version: "",
    hash: "",
    updatedAt: 0
  };
  function normalizeLookupKey(text) {
    return text.replace(/\s+/g, " ").trim();
  }
  function getDictionaryMeta() {
    return {
      version: currentMeta.version,
      hash: currentMeta.hash,
      updatedAt: currentMeta.updatedAt,
      entryCount: EXACT_DICT.size,
      glossaryCount: GLOSSARY_ENTRIES.length
    };
  }
  function loadDictionaryPayload(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return false;
    }
    const { exact, glossary } = payload;
    if (!exact || typeof exact !== "object" || Array.isArray(exact)) {
      return false;
    }
    const exactEntries = Object.entries(exact);
    if (exactEntries.length === 0) {
      return false;
    }
    EXACT_DICT.clear();
    LOWER_DICT.clear();
    for (const [key, value] of exactEntries) {
      if (typeof key !== "string" || typeof value !== "string") {
        continue;
      }
      const cleanKey = key.trim();
      const cleanVal = value.trim();
      if (!cleanKey || !cleanVal) {
        continue;
      }
      EXACT_DICT.set(cleanKey, cleanVal);
      const lowerKey = normalizeLookupKey(cleanKey).toLowerCase();
      if (!LOWER_DICT.has(lowerKey)) {
        LOWER_DICT.set(lowerKey, cleanVal);
      }
    }
    GLOSSARY_ENTRIES.length = 0;
    if (glossary && typeof glossary === "object" && !Array.isArray(glossary)) {
      const pairs = [];
      for (const [from, to] of Object.entries(glossary)) {
        if (typeof from === "string" && typeof to === "string" && from.trim() && to.trim()) {
          pairs.push([from, to]);
        }
      }
      pairs.sort((a, b) => b[0].length - a[0].length);
      for (const pair of pairs) {
        GLOSSARY_ENTRIES.push(pair);
      }
    }
    currentMeta.version = typeof payload.version === "string" ? payload.version : "";
    currentMeta.hash = typeof payload.hash === "string" ? payload.hash : "";
    currentMeta.updatedAt = typeof payload.updatedAt === "number" && Number.isFinite(payload.updatedAt) ? payload.updatedAt : 0;
    return EXACT_DICT.size > 0;
  }
  function applyGlossary(text) {
    let out = String(text || "");
    for (let i = 0; i < GLOSSARY_ENTRIES.length; i += 1) {
      const [from, to] = GLOSSARY_ENTRIES[i];
      if (out.includes(from)) {
        out = out.split(from).join(to);
      }
    }
    return out.replace(/\s+/g, " ").trim();
  }
  var LATIN_RE = /[A-Za-z]/;
  var URL_RE = /^(?:https?:\/\/|mailto:|wss?:\/\/|data:)/i;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var NUMERIC_PUNCT_RE = /^[\d\s.,:%+\-*/()[\]{}<>|\\=_#@!?&~`'"^]+$/;
  function shouldAttemptTranslate(trimmed) {
    if (!trimmed || trimmed.length > MAX_TEXT_LENGTH) {
      return false;
    }
    if (!LATIN_RE.test(trimmed)) {
      return false;
    }
    if (URL_RE.test(trimmed) || EMAIL_RE.test(trimmed)) {
      return false;
    }
    if (NUMERIC_PUNCT_RE.test(trimmed)) {
      return false;
    }
    return true;
  }
  function lookupExactOrLower(text) {
    if (!text) {
      return null;
    }
    const normalized = normalizeLookupKey(text);
    if (EXACT_DICT.has(normalized)) {
      return EXACT_DICT.get(normalized);
    }
    const lower = normalized.toLowerCase();
    if (LOWER_DICT.has(lower)) {
      return LOWER_DICT.get(lower);
    }
    return null;
  }
  function translateTrimmed(trimmed) {
    if (!shouldAttemptTranslate(trimmed)) {
      return null;
    }
    if (EXACT_DICT.has(trimmed)) {
      return EXACT_DICT.get(trimmed);
    }
    const normalized = normalizeLookupKey(trimmed);
    if (EXACT_DICT.has(normalized)) {
      return EXACT_DICT.get(normalized);
    }
    const lower = normalized.toLowerCase();
    if (LOWER_DICT.has(lower)) {
      return LOWER_DICT.get(lower);
    }
    if (normalized.endsWith(":")) {
      const stem = normalized.slice(0, -1).trim();
      const stemHit = lookupExactOrLower(stem);
      if (stemHit && stemHit.toLowerCase() !== stem.toLowerCase()) {
        return `${stemHit}：`;
      }
    }
    if (normalized.endsWith("...") || normalized.endsWith("…")) {
      const ellipsis = normalized.endsWith("...") ? "..." : "…";
      const stem = normalized.slice(0, -ellipsis.length).trim();
      const stemHit = lookupExactOrLower(stem);
      if (stemHit && stemHit.toLowerCase() !== stem.toLowerCase()) {
        return `${stemHit}${ellipsis}`;
      }
    }
    for (const pattern of REGEX_PATTERNS) {
      const match = normalized.match(pattern.regex);
      if (match) {
        const replaced = pattern.replace(...match, PATTERN_HELPERS);
        if (replaced && replaced !== normalized) {
          return replaced;
        }
      }
    }
    return null;
  }
  function isKnownTerm(text) {
    const normalized = normalizeLookupKey(String(text || ""));
    if (!normalized) {
      return false;
    }
    return EXACT_DICT.has(normalized) || LOWER_DICT.has(normalized.toLowerCase());
  }
  var PATTERN_HELPERS = {
    isKnownTerm,
    translateFragment(fragment) {
      const inner = translateTrimmed(String(fragment || "").trim());
      return inner !== null ? inner : fragment;
    }
  };
  function translateText(rawText) {
    if (typeof rawText !== "string" || !rawText) {
      return { translated: rawText, matched: false };
    }
    const wsMatch = rawText.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const leading = wsMatch ? wsMatch[1] : "";
    const core = wsMatch ? wsMatch[2] : rawText;
    const trailing = wsMatch ? wsMatch[3] : "";
    if (!core) {
      return { translated: rawText, matched: false };
    }
    const translatedCore = translateTrimmed(core);
    if (translatedCore === null || translatedCore === core) {
      return { translated: rawText, matched: false };
    }
    return {
      translated: `${leading}${translatedCore}${trailing}`,
      matched: true
    };
  }

  // src/core/dict-loader.js
  function parsePayload(raw) {
    if (!raw) {
      return null;
    }
    let obj = raw;
    if (typeof raw === "string") {
      try {
        obj = JSON.parse(raw);
      } catch {
        return null;
      }
    }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return null;
    }
    if (!obj.exact || typeof obj.exact !== "object" || Array.isArray(obj.exact)) {
      return null;
    }
    if (Object.keys(obj.exact).length === 0) {
      return null;
    }
    if (obj.glossary !== void 0 && (typeof obj.glossary !== "object" || obj.glossary === null || Array.isArray(obj.glossary))) {
      return null;
    }
    const updatedAt = typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt) && obj.updatedAt >= 0 ? obj.updatedAt : 0;
    return {
      version: typeof obj.version === "string" ? obj.version : "",
      hash: typeof obj.hash === "string" ? obj.hash : "",
      updatedAt,
      exact: obj.exact,
      glossary: obj.glossary || {}
    };
  }
  function parseManifest(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return null;
    }
    if (typeof raw.hash !== "string" || !raw.hash.trim()) {
      return null;
    }
    const updatedAt = typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) && raw.updatedAt >= 0 ? raw.updatedAt : 0;
    return {
      version: typeof raw.version === "string" ? raw.version : "",
      hash: raw.hash.trim(),
      updatedAt
    };
  }
  function resolveGmFn(localFn, globalKey) {
    if (typeof localFn === "function") {
      return localFn;
    }
    return typeof globalThis[globalKey] === "function" ? globalThis[globalKey].bind(globalThis) : null;
  }
  var DictionaryLoader = class {
    constructor(options = {}) {
      const gmGetValue = resolveGmFn(typeof GM_getValue === "function" ? GM_getValue : null, "GM_getValue");
      const gmSetValue = resolveGmFn(typeof GM_setValue === "function" ? GM_setValue : null, "GM_setValue");
      const gmXhr = resolveGmFn(
        typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null,
        "GM_xmlhttpRequest"
      );
      this.getValue = options.getValue || ((key, def) => gmGetValue ? gmGetValue(key, def) : def);
      this.setValue = options.setValue || ((key, val) => {
        if (gmSetValue) {
          gmSetValue(key, val);
        }
      });
      this.requester = options.requester !== void 0 ? options.requester : gmXhr;
      this.requirePayload = options.requirePayload !== void 0 ? options.requirePayload : null;
      this.now = options.now || (() => Date.now());
      this.branch = options.branch || DICT_BRANCH;
      this.remoteBases = options.remoteBases || getDictRemoteBases(this.branch);
      this.checkIntervalMs = options.checkIntervalMs ?? DICT_CHECK_INTERVAL_MS;
    }
    readCachedPayload() {
      try {
        return parsePayload(this.getValue(STORAGE_KEYS.DICT_CACHE, ""));
      } catch {
        return null;
      }
    }
    readRequirePayload() {
      try {
        const raw = this.requirePayload !== null ? this.requirePayload : globalThis.__AISTUDIO_ZH_DICT__;
        return parsePayload(raw);
      } catch {
        return null;
      }
    }
    initSync() {
      const cachedPayload = this.readCachedPayload();
      const requirePayload = this.readRequirePayload();
      if (this.requirePayload === null && "__AISTUDIO_ZH_DICT__" in globalThis) {
        try {
          delete globalThis.__AISTUDIO_ZH_DICT__;
        } catch {
          globalThis.__AISTUDIO_ZH_DICT__ = void 0;
        }
      }
      if (cachedPayload && requirePayload) {
        const preferCache = cachedPayload.updatedAt > 0 && cachedPayload.updatedAt >= requirePayload.updatedAt;
        const chosen = preferCache ? cachedPayload : requirePayload;
        const source = preferCache ? "cache" : "require";
        if (loadDictionaryPayload(chosen)) {
          return { source, payload: chosen };
        }
      }
      if (cachedPayload && loadDictionaryPayload(cachedPayload)) {
        return { source: "cache", payload: cachedPayload };
      }
      if (requirePayload && loadDictionaryPayload(requirePayload)) {
        return { source: "require", payload: requirePayload };
      }
      return { source: "none", payload: null };
    }
    fetchJson(url) {
      return new Promise((resolve) => {
        if (typeof this.requester !== "function") {
          resolve(null);
          return;
        }
        try {
          this.requester({
            method: "GET",
            url,
            anonymous: true,
            forceCORS: true,
            timeout: 8e3,
            onload: (res) => {
              try {
                if (res.status < 200 || res.status >= 300) {
                  resolve(null);
                  return;
                }
                resolve(JSON.parse(res.responseText));
              } catch {
                resolve(null);
              }
            },
            onerror: () => resolve(null),
            ontimeout: () => resolve(null)
          });
        } catch {
          resolve(null);
        }
      });
    }
    async fetchJsonWithFallback(filename) {
      for (let i = 0; i < this.remoteBases.length; i += 1) {
        const base = this.remoteBases[i].replace(/\/+$/, "");
        const data = await this.fetchJson(`${base}/${filename}`);
        if (data !== null) {
          return data;
        }
      }
      return null;
    }
    async checkRemoteUpdate(onUpdated, options = {}) {
      if (typeof this.requester !== "function") {
        return { updated: false, reason: "no_requester" };
      }
      const nowMs = this.now();
      const lastCheck = Number(this.getValue(STORAGE_KEYS.DICT_LAST_CHECK, 0)) || 0;
      if (!options.force && lastCheck > 0 && nowMs - lastCheck < this.checkIntervalMs) {
        return { updated: false, reason: "throttled" };
      }
      const manifestRaw = await this.fetchJsonWithFallback("dict-manifest.json");
      const manifest = parseManifest(manifestRaw);
      if (!manifest) {
        return { updated: false, reason: "manifest_failed" };
      }
      const current = getDictionaryMeta();
      if (current.hash && manifest.hash === current.hash) {
        this.setValue(STORAGE_KEYS.DICT_LAST_CHECK, nowMs);
        return { updated: false, reason: "up_to_date" };
      }
      if (current.updatedAt > 0 && manifest.updatedAt > 0 && manifest.updatedAt < current.updatedAt) {
        this.setValue(STORAGE_KEYS.DICT_LAST_CHECK, nowMs);
        return { updated: false, reason: "remote_older" };
      }
      const dictRaw = await this.fetchJsonWithFallback("dictionaries.json");
      const payload = parsePayload(dictRaw);
      if (!payload) {
        return { updated: false, reason: "dict_failed" };
      }
      if (manifest.hash && payload.hash && payload.hash !== manifest.hash) {
        return { updated: false, reason: "hash_mismatch" };
      }
      if (loadDictionaryPayload(payload)) {
        this.setValue(STORAGE_KEYS.DICT_LAST_CHECK, nowMs);
        try {
          this.setValue(STORAGE_KEYS.DICT_CACHE, JSON.stringify(payload));
        } catch {
        }
        if (typeof onUpdated === "function") {
          onUpdated(payload);
        }
        return { updated: true, payload };
      }
      return { updated: false, reason: "load_failed" };
    }
  };

  // src/core/auto-translator.js
  var CJK_RE = /[\u4e00-\u9fff]/;
  var LATIN_WORD_RE = /[A-Za-z]{2,}/g;
  var URL_OR_EMAIL_RE = /(?:https?:\/\/|mailto:|wss?:\/\/|[^\s@]+@[^\s@]+\.[^\s@]+)/i;
  var MODEL_ID_ONLY_RE = /^(?:gemini|gemma|imagen|veo|lyria|antigravity|deep-research)[a-z0-9._/-]*$/i;
  var MODEL_DISPLAY_NAME_RE = /^(?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)(?:[\s-]+(?:[\d.]+|Pro|Flash|Ultra|Nano|Lite|Live|Thinking|Preview|Experimental|Exp|Audio|Native|TTS|Image|Video|Robotics|ER|Embedding|Fast|Generate|IT|E\d+B|3n|Computer|Use|Hydrogen|Helium|Neon|Carbon|Latest|\([^)]+\)))+$/i;
  function normalizeRawText(zh) {
    return String(zh || "").replace(/\s+/g, " ").trim();
  }
  function resolveGmFn2(localFn, globalKey) {
    if (typeof localFn === "function") {
      return localFn;
    }
    return typeof globalThis[globalKey] === "function" ? globalThis[globalKey].bind(globalThis) : null;
  }
  var AutoTranslator = class {
    constructor(options = {}) {
      const gmGetValue = resolveGmFn2(typeof GM_getValue === "function" ? GM_getValue : null, "GM_getValue");
      const gmSetValue = resolveGmFn2(typeof GM_setValue === "function" ? GM_setValue : null, "GM_setValue");
      const gmXhr = resolveGmFn2(
        typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null,
        "GM_xmlhttpRequest"
      );
      this.getValue = options.getValue || ((key, def) => gmGetValue ? gmGetValue(key, def) : def);
      this.setValue = options.setValue || ((key, val) => {
        if (gmSetValue) {
          gmSetValue(key, val);
        }
      });
      this.requester = options.requester !== void 0 ? options.requester : gmXhr;
      this.now = options.now || (() => Date.now());
      this.maxCacheEntries = options.maxCacheEntries || 500;
      this.cacheTtlMs = options.cacheTtlMs ?? AUTO_CACHE_TTL_MS;
      this.saveDebounceMs = options.saveDebounceMs ?? 500;
      this.saveTimer = null;
      this.cache = /* @__PURE__ */ new Map();
      this.failedTexts = /* @__PURE__ */ new Set();
      this.consecutiveFailures = 0;
      this.circuitOpenUntil = 0;
      this.inFlight = /* @__PURE__ */ new Map();
      this.queue = [];
      this.activeCount = 0;
      this.maxConcurrent = 4;
      this.loadCache();
    }
    isExpired(ts) {
      if (this.cacheTtlMs <= 0) {
        return false;
      }
      return this.now() - ts > this.cacheTtlMs;
    }
    loadCache() {
      try {
        const raw = this.getValue(STORAGE_KEYS.AUTO_CACHE, "");
        if (!raw || typeof raw !== "string") {
          return;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return;
        }
        let pruned = false;
        for (const [k, entry] of Object.entries(parsed)) {
          if (typeof k !== "string" || !entry || typeof entry !== "object") {
            pruned = true;
            continue;
          }
          const rawText = typeof entry.raw === "string" ? entry.raw.trim() : "";
          const ts = typeof entry.ts === "number" && Number.isFinite(entry.ts) ? entry.ts : 0;
          if (!rawText || !ts || this.isExpired(ts)) {
            pruned = true;
            continue;
          }
          this.cache.set(k, { raw: rawText, ts });
        }
        if (pruned) {
          this.saveCache();
        }
      } catch {
      }
    }
    scheduleSaveCache() {
      if (this.saveDebounceMs <= 0) {
        this.saveCache();
        return;
      }
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
      }
      this.saveTimer = setTimeout(() => {
        this.saveTimer = null;
        this.saveCache();
      }, this.saveDebounceMs);
    }
    saveCache() {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
      }
      try {
        while (this.cache.size > this.maxCacheEntries) {
          const oldestKey = this.cache.keys().next().value;
          this.cache.delete(oldestKey);
        }
        const obj = Object.fromEntries(this.cache.entries());
        this.setValue(STORAGE_KEYS.AUTO_CACHE, JSON.stringify(obj));
      } catch {
      }
    }
    getCached(trimmed) {
      const entry = this.cache.get(trimmed);
      if (!entry) {
        return null;
      }
      if (this.isExpired(entry.ts)) {
        this.cache.delete(trimmed);
        this.scheduleSaveCache();
        return null;
      }
      this.cache.delete(trimmed);
      this.cache.set(trimmed, entry);
      return applyGlossary(entry.raw);
    }
    isEligibleContext(el, trimmed, doc) {
      if (!el || !trimmed || trimmed.length < 12 || trimmed.length > MAX_TEXT_LENGTH) {
        return false;
      }
      if (CJK_RE.test(trimmed)) {
        return false;
      }
      if (URL_OR_EMAIL_RE.test(trimmed) || MODEL_ID_ONLY_RE.test(trimmed) || MODEL_DISPLAY_NAME_RE.test(trimmed)) {
        return false;
      }
      if (isExcludedElement(el, EXCLUDE_TEXT_SELECTOR) || isExcludedElement(el, AUTO_TRANSLATE_BLOCK_SELECTOR) || isSkippedDocsBodyElement(el, doc)) {
        return false;
      }
      const words = trimmed.match(LATIN_WORD_RE) || [];
      if (words.length < 3) {
        return false;
      }
      if (isExcludedElement(el, TOOLTIP_SELECTOR)) {
        return true;
      }
      if (isExcludedElement(el, AUTO_TRANSLATE_WHITELIST_SELECTOR)) {
        return words.length >= 4 && /^[A-Z]/.test(trimmed);
      }
      return false;
    }
    markFailed(text) {
      if (this.failedTexts.size >= this.maxCacheEntries) {
        const oldest = this.failedTexts.values().next().value;
        this.failedTexts.delete(oldest);
      }
      this.failedTexts.add(text);
    }
    requestTranslation(trimmed, onResolved) {
      if (!trimmed) {
        return;
      }
      const cached = this.getCached(trimmed);
      if (cached) {
        onResolved(cached);
        return;
      }
      if (typeof this.requester !== "function") {
        return;
      }
      if (this.failedTexts.has(trimmed)) {
        return;
      }
      if (this.circuitOpenUntil > 0 && this.now() < this.circuitOpenUntil) {
        return;
      }
      let waiters = this.inFlight.get(trimmed);
      if (waiters) {
        waiters.add(onResolved);
        return;
      }
      waiters = /* @__PURE__ */ new Set([onResolved]);
      this.inFlight.set(trimmed, waiters);
      this.queue.push(trimmed);
      this.drainQueue();
    }
    drainQueue() {
      while (this.activeCount < this.maxConcurrent && this.queue.length > 0) {
        const text = this.queue.shift();
        this.activeCount += 1;
        this.fetchGoogleTranslate(text).then((rawTranslated) => {
          const waiters = this.inFlight.get(text);
          this.inFlight.delete(text);
          if (rawTranslated && rawTranslated !== text) {
            this.consecutiveFailures = 0;
            this.circuitOpenUntil = 0;
            this.cache.delete(text);
            this.cache.set(text, { raw: rawTranslated, ts: this.now() });
            this.scheduleSaveCache();
            const finalText = applyGlossary(rawTranslated);
            if (waiters) {
              for (const cb of waiters) {
                try {
                  cb(finalText);
                } catch {
                }
              }
            }
          } else {
            this.markFailed(text);
            if (!rawTranslated) {
              this.consecutiveFailures += 1;
              if (this.consecutiveFailures >= 5) {
                this.circuitOpenUntil = this.now() + 60 * 1e3;
                this.consecutiveFailures = 0;
              }
            } else {
              this.consecutiveFailures = 0;
            }
          }
        }).catch(() => {
          this.inFlight.delete(text);
          this.markFailed(text);
          this.consecutiveFailures += 1;
          if (this.consecutiveFailures >= 5) {
            this.circuitOpenUntil = this.now() + 60 * 1e3;
            this.consecutiveFailures = 0;
          }
        }).finally(() => {
          this.activeCount -= 1;
          this.drainQueue();
        });
      }
    }
    fetchGoogleTranslate(text) {
      return new Promise((resolve) => {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=${encodeURIComponent(text)}`;
        try {
          this.requester({
            method: "GET",
            url,
            anonymous: true,
            forceCORS: true,
            timeout: 8e3,
            onload: (res) => {
              try {
                if (res.status < 200 || res.status >= 300) {
                  resolve(null);
                  return;
                }
                const data = JSON.parse(res.responseText);
                if (!Array.isArray(data) || !Array.isArray(data[0])) {
                  resolve(null);
                  return;
                }
                const joined = data[0].map((seg) => Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : "").join("");
                const cleaned = normalizeRawText(joined);
                resolve(cleaned || null);
              } catch {
                resolve(null);
              }
            },
            onerror: () => resolve(null),
            ontimeout: () => resolve(null)
          });
        } catch {
          resolve(null);
        }
      });
    }
  };

  // src/core/translator.js
  function scheduleFrame(callback) {
    if (typeof globalThis.requestAnimationFrame === "function") {
      return globalThis.requestAnimationFrame(callback);
    }
    return setTimeout(callback, 0);
  }
  function isNodeDisconnected(node) {
    return Boolean(node && "isConnected" in node && node.isConnected === false);
  }
  var TranslatorEngine = class {
    constructor(options = {}) {
      this.doc = options.doc || globalThis.document;
      this.autoTranslator = options.autoTranslator || null;
      this.enabled = false;
      this.isApplying = false;
      this.observer = null;
      this.titleObserver = null;
      this.flushScheduled = false;
      this.pendingNodes = /* @__PURE__ */ new Set();
      this.pendingAttrNodes = /* @__PURE__ */ new Set();
      this.originalTextMap = /* @__PURE__ */ new WeakMap();
      this.originalAttrMap = /* @__PURE__ */ new WeakMap();
      this.originalTitle = null;
      this.translatedTitle = null;
      this.lastPathname = this.getCurrentPathname();
      this.routeRescanTimer = null;
    }
    getCurrentPathname() {
      return this.doc?.location?.pathname || globalThis.location?.pathname || "";
    }
    checkRouteChange() {
      const currentPath = this.getCurrentPathname();
      if (currentPath && currentPath !== this.lastPathname) {
        this.lastPathname = currentPath;
        if (this.routeRescanTimer) {
          clearTimeout(this.routeRescanTimer);
        }
        this.routeRescanTimer = setTimeout(() => {
          this.routeRescanTimer = null;
          this.rescan();
        }, 150);
      }
    }
    translateTextNode(node, skipExcludeCheck = false) {
      if (!node || node.nodeType !== NODE_TYPE_TEXT) {
        return false;
      }
      const parent = node.parentElement || node.parentNode;
      if (!parent || parent.nodeType !== NODE_TYPE_ELEMENT) {
        return false;
      }
      if (!skipExcludeCheck && (isExcludedElement(parent, EXCLUDE_TEXT_SELECTOR) || isSkippedDocsBodyElement(parent, this.doc))) {
        return false;
      }
      const current = node.nodeValue;
      if (!current || !current.trim()) {
        return false;
      }
      const existing = this.originalTextMap.get(node);
      if (existing && current === existing.translated) {
        return false;
      }
      const result = translateText(current);
      if (result.matched) {
        this.originalTextMap.set(node, {
          original: current,
          translated: result.translated
        });
        node.nodeValue = result.translated;
        return true;
      }
      if (this.autoTranslator) {
        const wsMatch = current.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const leading = wsMatch ? wsMatch[1] : "";
        const core = wsMatch ? wsMatch[2] : current;
        const trailing = wsMatch ? wsMatch[3] : "";
        const trimmed = core.replace(/\s+/g, " ").trim();
        if (this.autoTranslator.isEligibleContext(parent, trimmed, this.doc)) {
          const cached = this.autoTranslator.getCached(trimmed);
          if (cached) {
            const translated = `${leading}${cached}${trailing}`;
            this.originalTextMap.set(node, {
              original: current,
              translated
            });
            node.nodeValue = translated;
            return true;
          }
          this.autoTranslator.requestTranslation(trimmed, (zh) => {
            if (!this.enabled || isNodeDisconnected(node) || node.nodeValue !== current) {
              return;
            }
            const translated = `${leading}${zh}${trailing}`;
            this.runWithGuard(() => {
              this.originalTextMap.set(node, {
                original: current,
                translated
              });
              node.nodeValue = translated;
            });
          });
        }
      }
      return false;
    }
    translateAttributes(el, skipExcludeCheck = false) {
      if (!el || el.nodeType !== NODE_TYPE_ELEMENT) {
        return false;
      }
      if (!skipExcludeCheck && (isExcludedElement(el, EXCLUDE_ATTR_SELECTOR) || isSkippedDocsBodyElement(el, this.doc))) {
        return false;
      }
      let changed = false;
      let attrMap = this.originalAttrMap.get(el);
      for (const attr of TRANSLATABLE_ATTRS) {
        if (typeof el.hasAttribute === "function" && !el.hasAttribute(attr)) {
          continue;
        }
        const current = typeof el.getAttribute === "function" ? el.getAttribute(attr) : null;
        if (!current || !current.trim()) {
          continue;
        }
        const existing = attrMap ? attrMap.get(attr) : null;
        if (existing && current === existing.translated) {
          continue;
        }
        const result = translateText(current);
        if (!result.matched) {
          continue;
        }
        if (!attrMap) {
          attrMap = /* @__PURE__ */ new Map();
          this.originalAttrMap.set(el, attrMap);
        }
        attrMap.set(attr, {
          original: current,
          translated: result.translated
        });
        el.setAttribute(attr, result.translated);
        changed = true;
      }
      return changed;
    }
    translateDocumentTitle() {
      if (!this.doc || typeof this.doc.title !== "string") {
        return false;
      }
      const current = this.doc.title;
      if (!current) {
        return false;
      }
      if (this.translatedTitle !== null && current === this.translatedTitle) {
        return false;
      }
      const result = translateText(current);
      if (!result.matched) {
        return false;
      }
      this.originalTitle = current;
      this.translatedTitle = result.translated;
      this.doc.title = result.translated;
      return true;
    }
    translateSubtree(root) {
      if (!root) {
        return;
      }
      if (root.nodeType === NODE_TYPE_TEXT) {
        this.translateTextNode(root);
        return;
      }
      if (root.nodeType === NODE_TYPE_ELEMENT) {
        if (isExcludedElement(root, EXCLUDE_ATTR_SELECTOR)) {
          return;
        }
        if (isDocsPathname(this.getCurrentPathname()) && isExcludedElement(root, DOCS_ARTICLE_BODY_SELECTOR)) {
          return;
        }
        const skippedDocs = isSkippedDocsBodyElement(root, this.doc);
        if (!skippedDocs) {
          this.translateAttributes(root, true);
        }
        const skipChildrenText = skippedDocs || isExcludedElement(root, EXCLUDE_TEXT_SELECTOR);
        const children = root.childNodes || [];
        for (let i = 0; i < children.length; i += 1) {
          const child = children[i];
          if (child.nodeType === NODE_TYPE_TEXT) {
            if (!skipChildrenText) {
              this.translateTextNode(child, true);
            }
          } else if (child.nodeType === NODE_TYPE_ELEMENT) {
            this.translateSubtree(child);
          }
        }
        if (root.shadowRoot) {
          this.translateSubtree(root.shadowRoot);
        }
        return;
      }
      if (root.nodeType === NODE_TYPE_DOCUMENT || root.nodeType === NODE_TYPE_FRAGMENT) {
        const children = root.childNodes || [];
        for (let i = 0; i < children.length; i += 1) {
          this.translateSubtree(children[i]);
        }
      }
    }
    restoreSubtree(root) {
      if (!root) {
        return;
      }
      if (root.nodeType === NODE_TYPE_TEXT) {
        const record = this.originalTextMap.get(root);
        if (record) {
          if (root.nodeValue === record.translated) {
            root.nodeValue = record.original;
          }
          this.originalTextMap.delete(root);
        }
        return;
      }
      if (root.nodeType === NODE_TYPE_ELEMENT) {
        const attrMap = this.originalAttrMap.get(root);
        if (attrMap) {
          for (const [attr, record] of attrMap.entries()) {
            if (root.getAttribute(attr) === record.translated) {
              root.setAttribute(attr, record.original);
            }
          }
          this.originalAttrMap.delete(root);
        }
        const children = root.childNodes || [];
        for (let i = 0; i < children.length; i += 1) {
          this.restoreSubtree(children[i]);
        }
        if (root.shadowRoot) {
          this.restoreSubtree(root.shadowRoot);
        }
        return;
      }
      if (root.nodeType === NODE_TYPE_DOCUMENT || root.nodeType === NODE_TYPE_FRAGMENT) {
        const children = root.childNodes || [];
        for (let i = 0; i < children.length; i += 1) {
          this.restoreSubtree(children[i]);
        }
      }
    }
    runWithGuard(fn) {
      const prev = this.isApplying;
      this.isApplying = true;
      try {
        fn();
      } finally {
        this.isApplying = prev;
      }
    }
    rescan(root) {
      if (!this.enabled) {
        return;
      }
      this.lastPathname = this.getCurrentPathname();
      const target = root || this.doc?.body || this.doc?.documentElement;
      this.runWithGuard(() => {
        this.translateDocumentTitle();
        if (target) {
          this.translateSubtree(target);
        }
      });
    }
    restoreAll(root) {
      const target = root || this.doc?.body || this.doc?.documentElement;
      this.runWithGuard(() => {
        if (this.doc && this.originalTitle !== null && this.doc.title === this.translatedTitle) {
          this.doc.title = this.originalTitle;
        }
        this.originalTitle = null;
        this.translatedTitle = null;
        if (target) {
          this.restoreSubtree(target);
        }
      });
    }
    scheduleFlush() {
      if (!this.flushScheduled) {
        this.flushScheduled = true;
        scheduleFrame(() => this.flushPending());
      }
    }
    queueNode(node) {
      if (!node || !this.enabled) {
        return;
      }
      this.pendingNodes.add(node);
      this.scheduleFlush();
    }
    queueAttrNode(node) {
      if (!node || !this.enabled) {
        return;
      }
      this.pendingAttrNodes.add(node);
      this.scheduleFlush();
    }
    flushPending() {
      this.flushScheduled = false;
      if (!this.enabled || this.pendingNodes.size === 0 && this.pendingAttrNodes.size === 0) {
        this.pendingNodes.clear();
        this.pendingAttrNodes.clear();
        return;
      }
      this.checkRouteChange();
      const batch = Array.from(this.pendingNodes);
      const attrBatch = Array.from(this.pendingAttrNodes);
      this.pendingNodes.clear();
      this.pendingAttrNodes.clear();
      this.runWithGuard(() => {
        this.translateDocumentTitle();
        for (const node of batch) {
          if (!isNodeDisconnected(node)) {
            this.translateSubtree(node);
          }
        }
        for (const node of attrBatch) {
          if (!isNodeDisconnected(node)) {
            this.translateAttributes(node);
          }
        }
      });
    }
    handleMutations(mutations) {
      if (!this.enabled || this.isApplying) {
        return;
      }
      this.checkRouteChange();
      const immediateNodes = [];
      for (const mutation of mutations) {
        if (mutation.type === "characterData") {
          const parent = mutation.target?.parentElement || mutation.target?.parentNode;
          if (parent && isExcludedElement(parent, OVERLAY_IMMEDIATE_SELECTOR)) {
            immediateNodes.push(mutation.target);
          } else {
            this.queueNode(mutation.target);
          }
        } else if (mutation.type === "attributes") {
          this.queueAttrNode(mutation.target);
        } else if (mutation.type === "childList") {
          const added = mutation.addedNodes || [];
          for (let i = 0; i < added.length; i += 1) {
            const addedNode = added[i];
            const anchor = addedNode.nodeType === NODE_TYPE_ELEMENT ? addedNode : addedNode.parentElement || addedNode.parentNode;
            if (anchor && isExcludedElement(anchor, OVERLAY_IMMEDIATE_SELECTOR)) {
              immediateNodes.push(addedNode);
            } else {
              this.queueNode(addedNode);
            }
          }
        }
      }
      if (immediateNodes.length > 0) {
        this.runWithGuard(() => {
          for (const node of immediateNodes) {
            if (!isNodeDisconnected(node)) {
              this.translateSubtree(node);
            }
          }
        });
      }
    }
    start() {
      if (this.enabled) {
        this.rescan();
        return;
      }
      this.enabled = true;
      this.rescan();
      const target = this.doc?.body || this.doc?.documentElement;
      const ObserverCtor = globalThis.MutationObserver;
      if (target && typeof ObserverCtor === "function") {
        this.observer = new ObserverCtor((mutations) => this.handleMutations(mutations));
        this.observer.observe(target, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: TRANSLATABLE_ATTRS
        });
        const titleEl = typeof this.doc?.querySelector === "function" ? this.doc.querySelector("title") : null;
        if (titleEl) {
          this.titleObserver = new ObserverCtor(() => {
            if (this.enabled && !this.isApplying) {
              this.runWithGuard(() => this.translateDocumentTitle());
            }
          });
          this.titleObserver.observe(titleEl, {
            childList: true,
            characterData: true,
            subtree: true
          });
        }
      }
    }
    stop() {
      this.enabled = false;
      this.pendingNodes.clear();
      this.pendingAttrNodes.clear();
      this.flushScheduled = false;
      if (this.routeRescanTimer) {
        clearTimeout(this.routeRescanTimer);
        this.routeRescanTimer = null;
      }
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      if (this.titleObserver) {
        this.titleObserver.disconnect();
        this.titleObserver = null;
      }
      this.restoreAll();
    }
  };

  // src/main.js
  function hookSpaNavigation(onNavigate) {
    let timer = null;
    const trigger = () => {
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => onNavigate(), 150);
    };
    const historyObj = globalThis.history;
    if (historyObj) {
      for (const method of ["pushState", "replaceState"]) {
        try {
          const original = historyObj[method];
          if (typeof original === "function") {
            historyObj[method] = function wrappedHistoryMethod(...args) {
              const ret = original.apply(this, args);
              trigger();
              return ret;
            };
          }
        } catch {
        }
      }
    }
    if (typeof globalThis.addEventListener === "function") {
      globalThis.addEventListener("popstate", trigger);
      globalThis.addEventListener("hashchange", trigger);
    }
    const navObj = globalThis.navigation;
    if (navObj && typeof navObj.addEventListener === "function") {
      try {
        navObj.addEventListener("navigatesuccess", trigger);
      } catch {
      }
    }
  }
  function bootstrap() {
    const doc = globalThis.document;
    if (doc?.contentType && !String(doc.contentType).toLowerCase().includes("html")) {
      return;
    }
    const dictLoader = new DictionaryLoader();
    const initResult = dictLoader.initSync();
    const autoTranslator = new AutoTranslator();
    const engine = new TranslatorEngine({ autoTranslator });
    engine.start();
    hookSpaNavigation(() => {
      engine.rescan();
    });
    const applyDictionaryUpdate = () => {
      engine.restoreAll();
      engine.rescan();
    };
    dictLoader.checkRemoteUpdate(applyDictionaryUpdate, {
      force: initResult.source === "none"
    }).catch(() => {
    });
  }
  try {
    bootstrap();
  } catch {
  }
})();
