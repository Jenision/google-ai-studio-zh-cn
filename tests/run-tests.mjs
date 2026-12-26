import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  DICTIONARY_FILES,
  DICTIONARY_MODULES,
  EXACT_DICT,
  REGEX_PATTERNS,
  translateText,
} from '../src/dictionaries/index.js';
import { AutoTranslator } from '../src/core/auto-translator.js';
import { TranslatorEngine } from '../src/core/translator.js';
import { UntranslatedScanner } from '../src/core/scanner.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_FILE = path.join(ROOT_DIR, 'dist', 'google-ai-studio-zh-cn.user.js');
const PKG_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')).version;

// --- Minimal Mock DOM for Engine & Scanner Tests ---
class MockNode {
  constructor(nodeType) {
    this.nodeType = nodeType;
    this.parentNode = null;
    this.parentElement = null;
    this.childNodes = [];
  }
}

class MockText extends MockNode {
  constructor(value) {
    super(3);
    this.nodeValue = value;
  }
}

class MockClassList {
  constructor(el) {
    this.el = el;
    this.set = new Set();
  }
  add(...names) {
    for (const n of names) {
      this.set.add(n);
    }
    this.sync();
  }
  remove(...names) {
    for (const n of names) {
      this.set.delete(n);
    }
    this.sync();
  }
  toggle(name, force) {
    if (force === true) {
      this.set.add(name);
    } else if (force === false) {
      this.set.delete(name);
    } else if (this.set.has(name)) {
      this.set.delete(name);
    } else {
      this.set.add(name);
    }
    this.sync();
  }
  contains(name) {
    return this.set.has(name);
  }
  sync() {
    this.el._attrs.set('class', Array.from(this.set).join(' '));
  }
}

function matchSimpleSelector(el, selector) {
  const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
  const tag = el.tagName.toLowerCase();
  const id = el.id;
  const classAttr = el.getAttribute('class') || '';
  const classes = classAttr.split(/\s+/).filter(Boolean);

  for (const part of parts) {
    if (part.startsWith('#')) {
      if (id === part.slice(1)) return true;
    } else if (part.startsWith('.')) {
      if (classes.includes(part.slice(1))) return true;
    } else if (part === '[contenteditable="true"]') {
      if (el.getAttribute('contenteditable') === 'true') return true;
    } else if (part === '[data-aistudio-zh-ignore]') {
      if (el.hasAttribute('data-aistudio-zh-ignore')) return true;
    } else if (part === '[data-file-path]') {
      if (el.hasAttribute('data-file-path')) return true;
    } else if (part === '[fonticon]') {
      if (el.hasAttribute('fonticon')) return true;
    } else if (part === '[class*="material-symbols"]') {
      if (classAttr.includes('material-symbols')) return true;
    } else if (part === '[class*="material-icons"]') {
      if (classAttr.includes('material-icons')) return true;
    } else if (/^\[class\*="([^"]+)"\]$/.test(part)) {
      const needle = part.match(/^\[class\*="([^"]+)"\]$/)[1];
      if (classAttr.includes(needle)) return true;
    } else if (/^\[([a-z-]+)="([^"]+)"\]$/.test(part)) {
      const [, attrName, attrVal] = part.match(/^\[([a-z-]+)="([^"]+)"\]$/);
      if (el.getAttribute(attrName) === attrVal) return true;
    } else if (part === 'select option[data-raw]') {
      if (tag === 'option' && el.hasAttribute('data-raw') && el.parentElement?.tagName?.toLowerCase() === 'select') {
        return true;
      }
    } else if (tag === part.toLowerCase()) {
      return true;
    }
  }
  return false;
}

class MockElement extends MockNode {
  constructor(tagName, attrs = {}) {
    super(1);
    this.tagName = tagName.toUpperCase();
    this._attrs = new Map();
    this.classList = new MockClassList(this);
    this.hidden = false;
    this.shadowRoot = null;
    for (const [k, v] of Object.entries(attrs)) {
      this.setAttribute(k, v);
    }
  }
  get id() {
    return this.getAttribute('id') || '';
  }
  set id(val) {
    this.setAttribute('id', val);
  }
  hasAttribute(name) {
    return this._attrs.has(name);
  }
  getAttribute(name) {
    return this._attrs.has(name) ? this._attrs.get(name) : null;
  }
  setAttribute(name, value) {
    const str = String(value);
    this._attrs.set(name, str);
    if (name === 'class') {
      this.classList.set = new Set(str.split(/\s+/).filter(Boolean));
    }
  }
  appendChild(child) {
    child.parentNode = this;
    child.parentElement = this;
    this.childNodes.push(child);
    return child;
  }
  closest(selector) {
    let cur = this;
    while (cur && cur.nodeType === 1) {
      if (matchSimpleSelector(cur, selector)) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }
}

class MockShadowRoot extends MockNode {
  constructor(host) {
    super(11);
    this.host = host;
  }
  appendChild(child) {
    child.parentNode = this;
    child.parentElement = null;
    this.childNodes.push(child);
    return child;
  }
}

function createMockDoc(title = 'Dashboard | Google AI Studio', pathname = '/prompts/new_chat') {
  const doc = {
    nodeType: 9,
    title,
    location: { pathname },
    head: new MockElement('head'),
    body: new MockElement('body'),
    documentElement: null,
    createElement(tag) {
      return new MockElement(tag);
    },
    getElementById() {
      return null;
    },
  };
  doc.documentElement = new MockElement('html');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  return doc;
}

// --- Test Suites ---
test('JSON dictionaries have zero duplicates, zero empty values, and broad coverage', () => {
  assert.equal(DICTIONARY_FILES.length, 11);
  const seen = new Set();
  for (const [mod, dict] of Object.entries(DICTIONARY_MODULES)) {
    for (const [k, v] of Object.entries(dict)) {
      assert.ok(k.length > 0 && k === k.trim(), `Bad key in ${mod}: ${JSON.stringify(k)}`);
      assert.ok(typeof v === 'string' && v.trim().length > 0, `Bad value in ${mod} for ${k}`);
      assert.equal(seen.has(k), false, `Duplicate key ${JSON.stringify(k)} in ${mod}`);
      seen.add(k);
    }
  }
  assert.ok(EXACT_DICT.size >= 1400, `Expected >=1400 entries, got ${EXACT_DICT.size}`);
  assert.ok(REGEX_PATTERNS.length >= 46, `Expected >=46 regex patterns, got ${REGEX_PATTERNS.length}`);
});

test('translateText handles exact matches, subpages, hybrid mixed-language patterns, and exclusions', () => {
  assert.deepEqual(translateText('Run settings'), {
    translated: '运行设置',
    matched: true,
  });

  assert.deepEqual(translateText('  System instructions \n'), {
    translated: '  系统指令 \n',
    matched: true,
  });

  assert.deepEqual(translateText('run settings'), {
    translated: '运行设置',
    matched: true,
  });

  assert.deepEqual(translateText('1,234 / 1,048,576 tokens'), {
    translated: '1,234 / 1,048,576 Token',
    matched: true,
  });

  assert.deepEqual(translateText('Thought for 12.5 seconds'), {
    translated: '已思考 12.5 秒',
    matched: true,
  });

  assert.deepEqual(translateText('3 hours ago'), {
    translated: '3 小时前',
    matched: true,
  });

  assert.deepEqual(translateText('Knowledge cutoff: Mar 2025'), {
    translated: '知识截止日期：2025 年 3 月',
    matched: true,
  });

  assert.deepEqual(translateText('Showing 1 - 10 of 42'), {
    translated: '显示第 1 - 10 项，共 42 项',
    matched: true,
  });

  assert.deepEqual(translateText('Run (Ctrl+Enter)'), {
    translated: '运行 (Ctrl+Enter)',
    matched: true,
  });

  assert.deepEqual(translateText('API keys | Google AI Studio'), {
    translated: 'API 密钥 | Google AI Studio',
    matched: true,
  });

  // Live site audit coverage: Playground, Explore modalities, Build IDE, User Settings, Manage, Docs
  assert.equal(translateText('Prompts to try').translated, '试试这些提示词');
  assert.equal(translateText('Hide frozen lake').translated, '隐藏冰湖动效');
  assert.equal(translateText('No API key selected').translated, '未选择 API 密钥');
  assert.equal(translateText('Open tools menu').translated, '打开工具菜单');
  assert.equal(translateText('Speech to text').translated, '语音转文字');
  assert.equal(translateText('Reset default settings').translated, '恢复默认设置');
  assert.equal(translateText('Decisions').translated, '决策');
  assert.equal(translateText('Images & text').translated, '图像与文本');
  assert.equal(translateText('Transparent').translated, '透明');
  assert.equal(translateText('Video duration').translated, '视频时长');
  assert.equal(translateText('Automatic Function Response').translated, '自动函数响应');
  assert.equal(
    translateText('System instructions: Not supported for this model').translated,
    '系统指令：当前模型不支持',
  );

  // User Settings 4 tabs
  assert.equal(translateText('User settings').translated, '用户设置');
  assert.equal(translateText('Submit prompt').translated, '提交提示词快捷键');
  assert.equal(translateText('Chat layout').translated, '对话布局');
  assert.equal(translateText('Bubbles').translated, '气泡视图');
  assert.equal(translateText('Default framework').translated, '默认框架');
  assert.equal(translateText('Indentation guides').translated, '缩进参考线');
  assert.equal(translateText('Signed in as').translated, '当前登录账号');
  assert.equal(translateText('Hide email').translated, '隐藏邮箱地址');

  // Build & App IDE
  assert.equal(translateText('Build your ideas with Gemini').translated, '用 Gemini 将创意打造为应用');
  assert.equal(translateText('Default mode').translated, '默认模式');
  assert.equal(translateText('Make changes right away').translated, '立即应用更改');
  assert.equal(translateText('Back to start').translated, '返回起始页');
  assert.equal(translateText('Remix to make this app your own').translated, '二次创作，打造属于你的应用');
  assert.equal(translateText('File explorer').translated, '文件资源管理器');
  assert.equal(translateText('Open app debug panel').translated, '打开应用调试面板');
  assert.equal(translateText('Dismiss all').translated, '全部忽略');

  // Manage & Docs shell titles
  assert.equal(translateText('Projects | Google AI Studio').translated, '项目 | Google AI Studio');
  assert.equal(translateText('Rate Limit | Google AI Studio').translated, '速率限制 | Google AI Studio');
  assert.equal(translateText('Agents | Google AI Studio').translated, '智能体 | Google AI Studio');
  assert.equal(translateText('Logs | Google AI Studio').translated, '调用日志 | Google AI Studio');
  assert.equal(
    translateText('Docs - Gemini API | Google AI Studio').translated,
    '开发文档 - Gemini API | Google AI Studio',
  );
  assert.equal(translateText('No agents yet').translated, '暂无智能体');
  assert.equal(translateText('Core capabilities').translated, '核心能力');

  // Hybrid official i18n mixed-language templates & dynamic notices
  assert.equal(translateText('Insert images、videos、audio或files').translated, '插入图片、视频、音频或文件');
  assert.equal(translateText('Release date: 2026年11月18日').translated, '发布日期：2026 年 11 月 18 日');
  assert.equal(translateText('Release date: 9月 17, 2026').translated, '发布日期：2026 年 9 月 17 日');
  assert.equal(translateText('Release date: Sep 17, 2026').translated, '发布日期：2026 年 9 月 17 日');
  assert.equal(translateText('设置Disabled').translated, '设置：已禁用');
  assert.equal(translateText('项目: Free Tier').translated, '项目：免费层级');
  assert.equal(translateText('Try Gemini Helium today').translated, '立即体验 Gemini Helium');
  assert.equal(translateText('Try Gemini 4 Neon').translated, '体验 Gemini 4 Neon');
  assert.equal(translateText('Input: $3.00 / Output: $15.00').translated, '输入：$3.00 / 输出：$15.00');
  assert.equal(
    translateText('Input: $0.75 / Output: $3.75 through December 31, 2026').translated,
    '输入：$0.75 / 输出：$3.75（截至 2026 年 12 月 31 日）',
  );
  assert.equal(
    translateText(
      'Up to 1,048,576. Responses beyond 65,536 tokens continue automatically in multiple parts, so they take longer.',
    ).translated,
    '最高支持 1,048,576。超过 65,536 Token 的回复将自动分多段续写，耗时可能更长。',
  );
  assert.equal(
    translateText('Usage data may take up to 15 minutes to update and may not reflect real-time consumption.')
      .translated,
    '用量数据更新最多可能存在 15 分钟延迟，可能无法反映实时消耗情况。',
  );
  assert.equal(
    translateText('Usage data may take up to 30 minutes to update.').translated,
    '用量数据更新最多可能存在 30 分钟延迟。',
  );
  assert.equal(
    translateText('Grounding with Google Search · Source: Google Search').translated,
    'Google 搜索联网增强 · 来源：Google 搜索',
  );

  // Live DOM & screenshot audit fixes (main interface, tooltips, modals, model pricing & notices)
  assert.equal(translateText('Build with').translated, '使用');
  assert.equal(
    translateText('An efficient model with cutting-edge intelligence for fast, dependable execution across...')
      .translated,
    '高效且具备前沿智能的模型，可在编程、智能体工作流和多模态知识任务中实现快速、可靠的执行。',
  );
  assert.equal(translateText('Set the thinking level').translated, '设置思考等级');
  assert.equal(translateText('Adjust harmful response settings').translated, '调整有害回复的安全拦截设置');
  assert.equal(
    translateText('Truncate response including and after string').translated,
    '当回复生成该文本序列时立即截断并停止输出',
  );
  assert.equal(
    translateText('Maximum number of tokens in response').translated,
    '单次回复允许生成的最大 Token 数量',
  );
  assert.equal(translateText('Drive').translated, '云端硬盘');
  assert.equal(translateText('YouTube Video').translated, 'YouTube 视频');
  assert.equal(translateText('Add function declaration').translated, '添加函数声明');
  assert.equal(translateText('View All Libraries').translated, '查看全部客户端库');
  assert.equal(translateText('Used when starting a new app').translated, '新建应用时默认使用');
  assert.equal(translateText('Input: $0.10').translated, '输入：$0.10');
  assert.equal(
    translateText('<=200K tokens • Input: $2.00 / Output: $12.00').translated,
    '≤200K Token • 输入：$2.00 / 输出：$12.00',
  );
  assert.equal(
    translateText('Song generation (*Output per song) • Output: $0.10/req').translated,
    '歌曲生成（*按单首歌曲计费） • 输出：$0.10/次',
  );
  assert.equal(
    translateText(
      'Session: $0.09/min audio, $0.105/min audio + video. Thinking: $1.50 input / $7.50 output per 1M tokens.',
    ).translated,
    '会话：纯音频 $0.09/分钟，音视频 $0.105/分钟。思考：每百万 Token 输入 $1.50 / 输出 $7.50。',
  );
  assert.equal(
    translateText(
      'This model is deprecated and will be shut down on January 30, 2027; please switch to gemini-3.8-flash.',
    ).translated,
    '此模型已弃用，将于 2027 年 1 月 30 日下线，请切换至 gemini-3.8-flash。',
  );
  assert.equal(translateText('Points to gemini-4-hydrogen').translated, '指向 gemini-4-hydrogen');
  assert.equal(translateText('Gemini Live 1 is now available').translated, 'Gemini Live 1 现已上线');

  // Existing patterns regression checks
  assert.equal(translateText('EXPLORE').translated, '探索');
  assert.equal(translateText('New app').translated, '新建应用');
  assert.equal(translateText('Build with Gemini 4 Hydrogen').translated, '使用 Gemini 4 Hydrogen 开始构建');
  assert.equal(translateText('Source:').translated, '来源：');
  assert.equal(translateText('Add stop...').translated, '添加停止序列...');
  assert.equal(translateText('Edit structured output').translated, '编辑结构化输出');
  assert.equal(translateText('Remove Grounding with Google Search').translated, '移除 Google 搜索联网增强');
  assert.equal(translateText('Extra High').translated, '极高');
  assert.equal(translateText('+ Create new instruction').translated, '+ 创建新指令');
  assert.equal(translateText('Copy as Markdown').translated, '复制为 Markdown');
  assert.equal(translateText('Raw Mode').translated, '原始模式');
  assert.equal(
    translateText(
      'This model uses Gemini 3.1 Pro and Gemini 3 Flash pricing. Developers may see both items on their bill.',
    ).translated,
    '此模型按 Gemini 3.1 Pro 与 Gemini 3 Flash 计费，开发者账单中可能会同时显示这两项费用。',
  );

  // Idempotency checks
  assert.equal(translateText('API 密钥 | Google AI Studio').matched, false);
  assert.equal(translateText('1,234 Token').matched, false);
  assert.equal(translateText('发布日期：2026 年 11 月 18 日').matched, false);

  // Passthrough checks
  assert.equal(translateText('Edit my secret resume').matched, false);
  assert.equal(translateText('已经是中文').matched, false);
  assert.equal(translateText('https://aistudio.google.com/').matched, false);
  assert.equal(translateText('dev@example.com').matched, false);
  assert.equal(translateText('12345').matched, false);
  assert.equal(translateText('x'.repeat(550)).matched, false);
});

test('TranslatorEngine translates nodes/attributes including mattooltip, protects .notranslate/icons/code, and handles xap-inline-dialog immediately', () => {
  const doc = createMockDoc('API keys | Google AI Studio');

  const navBtn = new MockElement('button', {
    'aria-label': 'Collapse sidebar',
    title: 'Settings',
    mattooltip: 'Compare mode',
  });
  const navText = new MockText('Run settings');
  navBtn.appendChild(navText);

  const iconEl = new MockElement('mat-icon');
  const iconLigature = new MockText('settings');
  iconEl.appendChild(iconLigature);

  const notranslateEl = new MockElement('span', { class: 'notranslate' });
  const notranslateText = new MockText('Settings');
  notranslateEl.appendChild(notranslateText);

  const codeEl = new MockElement('code');
  const codeText = new MockText('Run settings');
  codeEl.appendChild(codeText);

  const chatMd = new MockElement('ms-cmark-node');
  const chatText = new MockText('System instructions');
  chatMd.appendChild(chatText);

  const textarea = new MockElement('textarea', { placeholder: 'Type something or tab to choose an example' });
  const textareaBody = new MockText('System instructions');
  textarea.appendChild(textareaBody);

  const shadowHost = new MockElement('div');
  shadowHost.shadowRoot = new MockShadowRoot(shadowHost);
  const shadowSpan = new MockElement('span');
  const shadowText = new MockText('Thinking budget');
  shadowSpan.appendChild(shadowText);
  shadowHost.shadowRoot.appendChild(shadowSpan);

  doc.body.appendChild(navBtn);
  doc.body.appendChild(iconEl);
  doc.body.appendChild(notranslateEl);
  doc.body.appendChild(codeEl);
  doc.body.appendChild(chatMd);
  doc.body.appendChild(textarea);
  doc.body.appendChild(shadowHost);

  const engine = new TranslatorEngine({ doc });
  engine.start();

  assert.equal(doc.title, 'API 密钥 | Google AI Studio');
  assert.equal(navText.nodeValue, '运行设置');
  assert.equal(navBtn.getAttribute('aria-label'), '收起侧边栏');
  assert.equal(navBtn.getAttribute('title'), '设置');
  assert.equal(navBtn.getAttribute('mattooltip'), '对比模式');
  assert.equal(textarea.getAttribute('placeholder'), '输入内容，或按 Tab 键选择示例');
  assert.equal(shadowText.nodeValue, '思考预算');

  // Protected regions must remain untouched
  assert.equal(iconLigature.nodeValue, 'settings');
  assert.equal(notranslateText.nodeValue, 'Settings');
  assert.equal(codeText.nodeValue, 'Run settings');
  assert.equal(chatText.nodeValue, 'System instructions');
  assert.equal(textareaBody.nodeValue, 'System instructions');

  // Synchronous immediate translation for xap-inline-dialog-container overlays
  const xapDialog = new MockElement('xap-inline-dialog-container');
  const xapOption = new MockElement('button');
  const xapOptionText = new MockText('Code execution');
  xapOption.appendChild(xapOptionText);
  xapDialog.appendChild(xapOption);
  doc.body.appendChild(xapDialog);
  engine.handleMutations([{ type: 'childList', addedNodes: [xapDialog] }]);
  assert.equal(xapOptionText.nodeValue, '代码执行');

  // Stopping restores original text and attributes
  engine.stop();
  assert.equal(doc.title, 'API keys | Google AI Studio');
  assert.equal(navText.nodeValue, 'Run settings');
  assert.equal(navBtn.getAttribute('aria-label'), 'Collapse sidebar');
  assert.equal(navBtn.getAttribute('title'), 'Settings');
  assert.equal(navBtn.getAttribute('mattooltip'), 'Compare mode');
  assert.equal(xapOptionText.nodeValue, 'Code execution');
});

test('Docs routes translate only shell/navigation/title and strictly skip article body content', () => {
  const doc = createMockDoc('Docs - Gemini API | Google AI Studio', '/docs/quickstart');

  const nav = new MockElement('nav');
  const navCategory = new MockElement('a');
  const navCategoryText = new MockText('Core capabilities');
  navCategory.appendChild(navCategoryText);
  const navUntranslated = new MockElement('a');
  navUntranslated.appendChild(new MockText('Unmapped docs nav label'));
  nav.appendChild(navCategory);
  nav.appendChild(navUntranslated);

  const article = new MockElement('article', { class: 'devsite-article-body' });
  const articleHeading = new MockElement('h1');
  const articleHeadingText = new MockText('Get started');
  articleHeading.appendChild(articleHeadingText);
  const articlePara = new MockElement('p');
  const articleParaText = new MockText('Untranslated technical documentation paragraph');
  articlePara.appendChild(articleParaText);
  article.appendChild(articleHeading);
  article.appendChild(articlePara);

  doc.body.appendChild(nav);
  doc.body.appendChild(article);

  const engine = new TranslatorEngine({ doc });
  engine.start();

  assert.equal(doc.title, '开发文档 - Gemini API | Google AI Studio');
  assert.equal(navCategoryText.nodeValue, '核心能力');
  // Article body must stay completely untouched in English
  assert.equal(articleHeadingText.nodeValue, 'Get started');
  assert.equal(articleParaText.nodeValue, 'Untranslated technical documentation paragraph');

  // Scanner must also skip docs article body and only report shell/nav items
  const scanner = new UntranslatedScanner({ doc, engine });
  const items = scanner.collect();
  assert.equal(items.length, 1);
  assert.equal(items[0].text, 'Unmapped docs nav label');
});

test('UntranslatedScanner collects only untranslated UI strings and ignores excluded areas, resolutions, and model IDs', () => {
  const doc = createMockDoc();

  const b1 = new MockElement('button');
  b1.appendChild(new MockText('Run settings'));

  const b2 = new MockElement('button', { title: 'Export workflow' });
  b2.appendChild(new MockText('Beta feature toggle'));

  const b3 = new MockElement('span');
  b3.appendChild(new MockText('Beta feature toggle'));

  const modelChip = new MockElement('span');
  modelChip.appendChild(new MockText('gemini-4-hydrogen'));

  const brandHeader = new MockElement('span');
  brandHeader.appendChild(new MockText('Google AI Studio'));

  const resolutionChip = new MockElement('span');
  resolutionChip.appendChild(new MockText('360p'));

  const fpsChip = new MockElement('span');
  fpsChip.appendChild(new MockText('24fps'));

  const twoKChip = new MockElement('span');
  twoKChip.appendChild(new MockText('2K'));

  const notranslateSpan = new MockElement('span', { class: 'notranslate' });
  notranslateSpan.appendChild(new MockText('keyboard_arrow_down'));

  const hiddenEl = new MockElement('div');
  hiddenEl.hidden = true;
  hiddenEl.appendChild(new MockText('Hidden untranslated label'));

  doc.body.appendChild(b1);
  doc.body.appendChild(b2);
  doc.body.appendChild(b3);
  doc.body.appendChild(modelChip);
  doc.body.appendChild(brandHeader);
  doc.body.appendChild(resolutionChip);
  doc.body.appendChild(fpsChip);
  doc.body.appendChild(twoKChip);
  doc.body.appendChild(notranslateSpan);
  doc.body.appendChild(hiddenEl);

  const engine = new TranslatorEngine({ doc });
  engine.start();
  const scanner = new UntranslatedScanner({ doc, engine });
  const results = scanner.collect();

  assert.equal(results.length, 2);
  assert.equal(results[0].text, 'Beta feature toggle');
  assert.equal(results[0].count, 2);
  assert.deepEqual(results[0].sources, ['text']);
  assert.equal(results[1].text, 'Export workflow');
  assert.equal(results[1].count, 1);
  assert.deepEqual(results[1].sources, ['title']);
});

test('AutoTranslator translates unseen model descriptions and hover tooltips with caching while blocking chat/editor/docs content', async () => {
  const store = new Map();
  let requests = 0;

  const autoTranslator = new AutoTranslator({
    getValue: (k, def) => (store.has(k) ? store.get(k) : def),
    setValue: (k, v) => store.set(k, v),
    requester: ({ url, onload }) => {
      requests += 1;
      const q = decodeURIComponent(new URL(url).searchParams.get('q'));
      const map = {
        'A brand new experimental model tuned for creative storytelling and dialogue.':
          '专为创意故事与对话调优的全新实验性模型。',
        'Enable experimental streaming compression to reduce latency.':
          '启用实验性流式压缩以降低延迟。',
      };
      const zh = map[q] || '模拟翻译结果';
      setTimeout(() => {
        onload({
          status: 200,
          responseText: JSON.stringify([[[zh, q]]]),
        });
      }, 0);
    },
  });

  const doc = createMockDoc();

  const modelCard = new MockElement('div', { class: 'model-card' });
  const modelDesc = new MockText(
    'A brand new experimental model tuned for creative storytelling and dialogue.',
  );
  modelCard.appendChild(modelDesc);

  const tooltip = new MockElement('mat-tooltip-component', { role: 'tooltip' });
  const tooltipText = new MockText('Enable experimental streaming compression to reduce latency.');
  tooltip.appendChild(tooltipText);

  const chatTurn = new MockElement('ms-chat-turn');
  const chatTurnText = new MockText(
    'This user message inside a chat turn should never be sent for auto translation.',
  );
  chatTurn.appendChild(chatTurnText);

  doc.body.appendChild(modelCard);
  doc.body.appendChild(tooltip);
  doc.body.appendChild(chatTurn);

  const engine = new TranslatorEngine({ doc, autoTranslator });
  engine.start();

  await new Promise((r) => setTimeout(r, 30));

  assert.equal(modelDesc.nodeValue, '专为创意故事与对话调优的全新实验性模型。');
  assert.equal(tooltipText.nodeValue, '启用实验性流式压缩以降低延迟。');
  assert.equal(
    chatTurnText.nodeValue,
    'This user message inside a chat turn should never be sent for auto translation.',
  );
  assert.equal(requests, 2);

  engine.stop();
  assert.equal(
    modelDesc.nodeValue,
    'A brand new experimental model tuned for creative storytelling and dialogue.',
  );
  assert.equal(tooltipText.nodeValue, 'Enable experimental streaming compression to reduce latency.');

  engine.start();
  assert.equal(modelDesc.nodeValue, '专为创意故事与对话调优的全新实验性模型。');
  assert.equal(tooltipText.nodeValue, '启用实验性流式压缩以降低延迟。');
  assert.equal(requests, 2);
});

test('Built esbuild userscript bundle parses and executes cleanly in a VM sandbox', () => {
  assert.ok(fs.existsSync(DIST_FILE), `Missing built bundle: ${DIST_FILE}`);
  const code = fs.readFileSync(DIST_FILE, 'utf8');

  assert.match(code, /==UserScript==/);
  assert.ok(code.includes(`@version      ${PKG_VERSION}`), `Bundle version should match ${PKG_VERSION}`);
  assert.match(code, /@match\s+https:\/\/aistudio\.google\.com\/\*/);
  assert.match(code, /@grant\s+GM_xmlhttpRequest/);
  assert.match(code, /@connect\s+translate\.googleapis\.com/);

  const script = new vm.Script(code, { filename: 'google-ai-studio-zh-cn.user.js' });

  const mockDoc = createMockDoc('Dashboard | Google AI Studio');
  const titleText = new MockText('Run settings');
  const btn = new MockElement('button');
  btn.appendChild(titleText);
  mockDoc.body.appendChild(btn);

  const registeredMenus = [];
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    URL,
    Blob,
    document: mockDoc,
    location: mockDoc.location,
    history: {
      pushState() {},
      replaceState() {},
    },
    addEventListener() {},
    GM_getValue: (_k, def) => def,
    GM_setValue: () => {},
    GM_registerMenuCommand: (label, fn) => {
      registeredMenus.push({ label, fn });
      return registeredMenus.length;
    },
    GM_unregisterMenuCommand: () => {},
    GM_setClipboard: () => {},
    GM_xmlhttpRequest: () => {},
  });
  context.globalThis = context;

  script.runInContext(context);

  assert.equal(mockDoc.title, '仪表盘 | Google AI Studio');
  assert.equal(titleText.nodeValue, '运行设置');
  assert.equal(registeredMenus.length, 6);
  assert.ok(context.__AIStudioZH, 'Expected __AIStudioZH debug hook to be exposed');
  assert.ok(context.__AIStudioZH.autoTranslator, 'Expected autoTranslator to be exposed');

  // Toggle OFF via menu command and verify restoration
  registeredMenus[0].fn();
  assert.equal(titleText.nodeValue, 'Run settings');
  assert.equal(mockDoc.title, 'Dashboard | Google AI Studio');
});
