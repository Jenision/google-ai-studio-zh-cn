import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  DICTIONARY_FILES,
  EXACT_DICT,
  GLOSSARY_ENTRIES,
  REGEX_PATTERNS,
  applyGlossary,
  loadDictionaryPayload,
  translateText,
} from '../src/dictionaries/index.js';
import { DictionaryLoader } from '../src/core/dict-loader.js';
import { AutoTranslator } from '../src/core/auto-translator.js';
import { TranslatorEngine } from '../src/core/translator.js';
import { resolveBranchFromVersion } from '../src/meta.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DICT_DATA_DIR = path.join(ROOT_DIR, 'src', 'dictionaries', 'data');
const GLOSSARY_FILE = path.join(ROOT_DIR, 'src', 'dictionaries', 'glossary.json');
const DIST_SCRIPT = path.join(ROOT_DIR, 'dist', 'google-ai-studio-zh-cn.user.js');
const DIST_DICT = path.join(ROOT_DIR, 'dist', 'dictionaries.json');
const DIST_DICT_JS = path.join(ROOT_DIR, 'dist', 'dictionaries.js');
const DIST_MANIFEST = path.join(ROOT_DIR, 'dist', 'dict-manifest.json');
const PKG_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')).version;

const BUILT_DICT_RAW = fs.readFileSync(DIST_DICT, 'utf8');
const BUILT_DICT = JSON.parse(BUILT_DICT_RAW);
const BUILT_MANIFEST = JSON.parse(fs.readFileSync(DIST_MANIFEST, 'utf8'));

function resetBuiltDictionary() {
  assert.equal(loadDictionaryPayload(BUILT_DICT), true);
}

// --- Minimal Mock DOM for Engine Tests ---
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
test('Source JSON dictionaries, glossary, and built dist dictionary artifacts are valid and in sync', () => {
  assert.equal(DICTIONARY_FILES.length, 10);
  const diskFiles = fs.readdirSync(DICT_DATA_DIR).filter((f) => f.endsWith('.json')).sort();
  assert.deepEqual(diskFiles, [...DICTIONARY_FILES].sort());

  const seen = new Set();
  for (const file of DICTIONARY_FILES) {
    const dict = JSON.parse(fs.readFileSync(path.join(DICT_DATA_DIR, file), 'utf8'));
    for (const [k, v] of Object.entries(dict)) {
      assert.ok(k.length > 0 && k === k.trim(), `Bad key in ${file}: ${JSON.stringify(k)}`);
      assert.ok(typeof v === 'string' && v.trim().length > 0, `Bad value in ${file} for ${k}`);
      assert.equal(seen.has(k), false, `Duplicate key ${JSON.stringify(k)} in ${file}`);
      seen.add(k);
    }
  }

  const glossary = JSON.parse(fs.readFileSync(GLOSSARY_FILE, 'utf8'));
  assert.ok(Object.keys(glossary).length >= 20);

  assert.equal(BUILT_DICT.version, PKG_VERSION);
  assert.equal(BUILT_MANIFEST.version, PKG_VERSION);
  assert.equal(BUILT_DICT.hash, BUILT_MANIFEST.hash);
  assert.equal(BUILT_DICT.updatedAt, BUILT_MANIFEST.updatedAt);
  assert.equal(Object.keys(BUILT_DICT.exact).length, seen.size);
  assert.equal(BUILT_MANIFEST.entryCount, seen.size);
  assert.equal(BUILT_MANIFEST.glossaryCount, Object.keys(glossary).length);

  resetBuiltDictionary();
  assert.equal(EXACT_DICT.size, seen.size);
  assert.equal(GLOSSARY_ENTRIES.length, Object.keys(glossary).length);
  assert.ok(REGEX_PATTERNS.length >= 60, `Expected >=60 regex patterns, got ${REGEX_PATTERNS.length}`);
});

test('applyGlossary normalizes machine-translation terminology idempotently', () => {
  resetBuiltDictionary();
  const raw = '双子座在游乐场中消耗更多令牌，支持多式联运、功能声明与 JSON 架构，系统说明可在免费套餐中使用。';
  const once = applyGlossary(raw);
  assert.equal(
    once,
    'Gemini在Playground中消耗更多Token，支持多模态、函数声明与 JSON Schema，系统指令可在免费层级中使用。',
  );
  assert.equal(applyGlossary(once), once);
});

test('translateText handles short UI terms, dynamic templates, hybrid patterns, and exclusions', () => {
  resetBuiltDictionary();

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

  // Dynamic numeric, time, pagination, shortcut & title templates
  assert.equal(translateText('1,234 / 1,048,576 tokens').translated, '1,234 / 1,048,576 Token');
  assert.equal(translateText('Thought for 12.5 seconds').translated, '已思考 12.5 秒');
  assert.equal(translateText('3 hours ago').translated, '3 小时前');
  assert.equal(translateText('Knowledge cutoff: Mar 2025').translated, '知识截止日期：2025 年 3 月');
  assert.equal(translateText('Showing 1 - 10 of 42').translated, '显示第 1 - 10 项，共 42 项');
  assert.equal(translateText('Run (Ctrl+Enter)').translated, '运行 (Ctrl+Enter)');
  assert.equal(translateText('API keys | Google AI Studio').translated, 'API 密钥 | Google AI Studio');

  // Short UI terms across Playground, Settings, Build IDE, Manage & Docs nav
  assert.equal(translateText('Build with').translated, '使用');
  assert.equal(translateText('Drive').translated, '云端硬盘');
  assert.equal(translateText('YouTube Video').translated, 'YouTube 视频');
  assert.equal(translateText('Set the thinking level').translated, '设置思考等级');
  assert.equal(translateText('Use Google Search').translated, '使用 Google 搜索');
  assert.equal(translateText('Adjust harmful response settings').translated, '调整有害回复的安全拦截设置');
  assert.equal(translateText('Add function declaration').translated, '添加函数声明');
  assert.equal(translateText('View All Libraries').translated, '查看全部客户端库');
  assert.equal(translateText('User settings').translated, '用户设置');
  assert.equal(translateText('Default framework').translated, '默认框架');
  assert.equal(translateText('Core capabilities').translated, '核心能力');

  // Pricing, deprecation & mixed-language dynamic patterns
  assert.equal(translateText('Insert images、videos、audio或files').translated, '插入图片、视频、音频或文件');
  assert.equal(translateText('Release date: 2026年11月18日').translated, '发布日期：2026 年 11 月 18 日');
  assert.equal(translateText('Input: $0.10').translated, '输入：$0.10');
  assert.equal(
    translateText('<=200K tokens • Input: $2.00 / Output: $12.00').translated,
    '≤200K Token • 输入：$2.00 / 输出：$12.00',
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
  assert.equal(
    translateText('Usage data may take up to 30 minutes to update.').translated,
    '用量数据更新最多可能存在 30 分钟延迟。',
  );

  // Suffixes, actions & passthrough checks
  assert.equal(translateText('Source:').translated, '来源：');
  assert.equal(translateText('Add stop...').translated, '添加停止序列...');
  assert.equal(translateText('Edit structured output').translated, '编辑结构化输出');
  assert.equal(translateText('+ Create new instruction').translated, '+ 创建新指令');
  assert.equal(translateText('Updated 3 hours ago').translated, '更新于 3 小时前');
  assert.equal(translateText('Build with Gemini 2.5 Pro').translated, '使用 Gemini 2.5 Pro 开始构建');
  assert.equal(translateText('Edit my secret resume').matched, false);
  assert.equal(translateText('已经是中文').matched, false);
  assert.equal(translateText('https://aistudio.google.com/').matched, false);
  assert.equal(translateText('dev@example.com').matched, false);
  assert.equal(translateText('12345').matched, false);

  // Over-matching guards: prose sentences must pass through instead of half-translated Chinglish
  assert.equal(translateText('Build with React and TypeScript for enterprise apps').matched, false);
  assert.equal(translateText('Try Gemini 2.5 Pro with a custom prompt to see how well it works').matched, false);
  assert.equal(translateText('Updated the user profile yesterday').matched, false);
  assert.equal(translateText('Created by John Doe').matched, false);
  assert.equal(translateText('Points to consider before buying').matched, false);
  assert.equal(translateText('A faster way to debug your prompts is now available.').matched, false);
  assert.equal(translateText('Run (fast)').matched, false);
  assert.equal(translateText('of').matched, false);
});

test('DictionaryLoader fetches remote dict on cold start, caches locally, throttles weekly checks, and hot-updates from GitHub Raw', async () => {
  const store = new Map();
  let currentNow = 1_700_000_000_000;
  const requestedUrls = [];

  const baseUpdatedAt = BUILT_DICT.updatedAt + 1_000;
  let activeRemote = {
    version: '1.0.0',
    hash: 'hash_v1',
    updatedAt: baseUpdatedAt,
    exact: { 'Run settings': '运行设置' },
    glossary: { '令牌': 'Token' },
  };
  const remotePayloadV2 = {
    version: '1.0.0',
    hash: 'hash_v2',
    updatedAt: baseUpdatedAt + 1_000,
    exact: { 'Run settings': '运行设置', 'New remote term': '远程新增词条' },
    glossary: { '令牌': 'Token', '双子座': 'Gemini' },
  };

  const loader = new DictionaryLoader({
    getValue: (k, def) => (store.has(k) ? store.get(k) : def),
    setValue: (k, v) => store.set(k, v),
    now: () => currentNow,
    branch: 'dev',
    requester: ({ url, onload }) => {
      requestedUrls.push(url);
      if (url.endsWith('/dict-manifest.json')) {
        setTimeout(
          () =>
            onload({
              status: 200,
              responseText: JSON.stringify({
                version: activeRemote.version,
                hash: activeRemote.hash,
                updatedAt: activeRemote.updatedAt,
              }),
            }),
          0,
        );
        return;
      }
      if (url.endsWith('/dictionaries.json')) {
        setTimeout(
          () =>
            onload({
              status: 200,
              responseText: JSON.stringify(activeRemote),
            }),
          0,
        );
      }
    },
  });

  // 1. Cold start without cache returns none
  const initRes = loader.initSync();
  assert.equal(initRes.source, 'none');

  // 2. First remote check (forced) fetches from GitHub Raw and populates local cache
  let updatedCount = 0;
  const check1 = await loader.checkRemoteUpdate(
    () => {
      updatedCount += 1;
    },
    { force: true },
  );
  assert.equal(check1.updated, true);
  assert.equal(updatedCount, 1);
  assert.equal(translateText('Run settings').translated, '运行设置');
  assert.ok(requestedUrls.some((u) => u.includes('raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/dev/dist/dict-manifest.json')));
  assert.ok(requestedUrls.some((u) => u.includes('raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/dev/dist/dictionaries.json')));

  // 3. Checking again 3 days later is throttled (no network requests)
  const countBeforeThrottle = requestedUrls.length;
  currentNow += 3 * 24 * 60 * 60 * 1000;
  const check2 = await loader.checkRemoteUpdate();
  assert.equal(check2.updated, false);
  assert.equal(check2.reason, 'throttled');
  assert.equal(requestedUrls.length, countBeforeThrottle);

  // 4. Next cold start loads synchronously from local cache
  const initRes2 = loader.initSync();
  assert.equal(initRes2.source, 'cache');
  assert.equal(translateText('Run settings').translated, '运行设置');

  // 5. After 8 days, new remote version hot-updates and refreshes cache
  activeRemote = remotePayloadV2;
  currentNow += 5 * 24 * 60 * 60 * 1000;
  const check3 = await loader.checkRemoteUpdate(() => {
    updatedCount += 1;
  });
  assert.equal(check3.updated, true);
  assert.equal(updatedCount, 2);
  assert.equal(translateText('New remote term').translated, '远程新增词条');

  // Restore full built dictionary for subsequent tests
  resetBuiltDictionary();
});

test('DictionaryLoader does not throttle for 7 days when dictionaries.json fails or hash mismatches', async () => {
  resetBuiltDictionary();
  const store = new Map();
  let currentNow = 1_800_000_000_000;
  let dictAttempts = 0;

  const loader = new DictionaryLoader({
    getValue: (k, def) => (store.has(k) ? store.get(k) : def),
    setValue: (k, v) => store.set(k, v),
    now: () => currentNow,
    branch: 'main',
    requester: ({ url, onload }) => {
      if (url.endsWith('/dict-manifest.json')) {
        onload({
          status: 200,
          responseText: JSON.stringify({
            version: '1.0.0',
            hash: 'new_hash_999',
            updatedAt: currentNow,
          }),
        });
        return;
      }
      dictAttempts += 1;
      if (dictAttempts === 1) {
        onload({ status: 500, responseText: 'Server Error' });
      } else {
        onload({
          status: 200,
          responseText: JSON.stringify({
            version: '1.0.0',
            hash: 'new_hash_999',
            updatedAt: currentNow,
            exact: { 'Run settings': '运行设置' },
            glossary: {},
          }),
        });
      }
    },
  });

  const failAttempt = await loader.checkRemoteUpdate();
  assert.equal(failAttempt.updated, false);
  assert.equal(failAttempt.reason, 'dict_failed');

  // 1 minute later should retry rather than being throttled for 7 days
  currentNow += 60_000;
  const retryAttempt = await loader.checkRemoteUpdate();
  assert.equal(retryAttempt.updated, true);
  assert.equal(dictAttempts, 2);

  resetBuiltDictionary();
});

test('AutoTranslator covers expanded whitelist zones, protects dropdowns & hyphenated models, supports LRU & negative cache, and expires cache after 30 days', async () => {
  resetBuiltDictionary();
  const store = new Map();
  let currentNow = 1_700_000_000_000;
  let requests = 0;

  const autoTranslator = new AutoTranslator({
    getValue: (k, def) => (store.has(k) ? store.get(k) : def),
    setValue: (k, v) => store.set(k, v),
    now: () => currentNow,
    saveDebounceMs: 0,
    requester: ({ url, onload }) => {
      requests += 1;
      const q = decodeURIComponent(new URL(url).searchParams.get('q'));
      const rawMap = {
        'A brand new experimental model tuned for creative storytelling and dialogue.':
          '双子座全新实验性模型，消耗更少令牌。',
        'Show a compact overview beside the scrollbar':
          '在滚动条旁显示紧凑概览',
        'Build a helium balloon lift simulator':
          '构建氦气球升力模拟器',
        'SaaS Admin Dashboard Template':
          'SaaS 管理仪表板模板',
        'Enable experimental streaming compression to reduce latency.':
          '启用实验性流式压缩以降低延迟。',
      };
      const zh = rawMap[q] || '模拟原始译文';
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
  const modelDisplayName = new MockText('Gemini 3.1 Pro Preview');
  const hyphenatedModelName = new MockText('Gemini 2.5 Flash-Lite Preview 06-17');
  const roboticsModelName = new MockText('Gemini Robotics-ER 1.5 Preview');
  modelCard.appendChild(modelDesc);
  modelCard.appendChild(modelDisplayName);
  modelCard.appendChild(hyphenatedModelName);
  modelCard.appendChild(roboticsModelName);

  // User settings helper description without trailing punctuation
  const userSettings = new MockElement('ms-user-settings');
  const helperDesc = new MockText('Show a compact overview beside the scrollbar');
  userSettings.appendChild(helperDesc);

  // Zero-state 5-word prompt suggestion & 4-word template card title (no period)
  const zeroState = new MockElement('ms-zero-state');
  const promptSuggestion = new MockText('Build a helium balloon lift simulator');
  const templateTitle = new MockText('SaaS Admin Dashboard Template');
  zeroState.appendChild(promptSuggestion);
  zeroState.appendChild(templateTitle);

  const tooltip = new MockElement('mat-tooltip-component', { role: 'tooltip' });
  const tooltipText = new MockText('Enable experimental streaming compression to reduce latency.');
  tooltip.appendChild(tooltipText);

  // Blocked select dropdown inside .cdk-overlay-pane (must NOT leak user project/prompt names)
  const overlayPane = new MockElement('div', { class: 'cdk-overlay-pane' });
  const selectPanel = new MockElement('div', { class: 'mat-mdc-select-panel', role: 'listbox' });
  const selectOption = new MockElement('mat-option', { role: 'option' });
  const userProjectName = new MockText('My Secret Customer Billing Project');
  selectOption.appendChild(userProjectName);
  selectPanel.appendChild(selectOption);
  overlayPane.appendChild(selectPanel);

  // Blocked private chat turn
  const chatTurn = new MockElement('ms-chat-turn');
  const chatTurnText = new MockText(
    'This user message inside a chat turn should never be sent for auto translation.',
  );
  chatTurn.appendChild(chatTurnText);

  doc.body.appendChild(modelCard);
  doc.body.appendChild(userSettings);
  doc.body.appendChild(zeroState);
  doc.body.appendChild(tooltip);
  doc.body.appendChild(overlayPane);
  doc.body.appendChild(chatTurn);

  const engine = new TranslatorEngine({ doc, autoTranslator });
  engine.start();
  await new Promise((r) => setTimeout(r, 40));

  // Glossary normalized '双子座' -> 'Gemini' and '令牌' -> 'Token'
  assert.equal(modelDesc.nodeValue, 'Gemini全新实验性模型，消耗更少Token。');
  assert.equal(modelDisplayName.nodeValue, 'Gemini 3.1 Pro Preview');
  assert.equal(hyphenatedModelName.nodeValue, 'Gemini 2.5 Flash-Lite Preview 06-17');
  assert.equal(roboticsModelName.nodeValue, 'Gemini Robotics-ER 1.5 Preview');
  assert.equal(helperDesc.nodeValue, '在滚动条旁显示紧凑概览');
  assert.equal(promptSuggestion.nodeValue, '构建氦气球升力模拟器');
  assert.equal(templateTitle.nodeValue, 'SaaS 管理仪表板模板');
  assert.equal(tooltipText.nodeValue, '启用实验性流式压缩以降低延迟。');
  assert.equal(userProjectName.nodeValue, 'My Secret Customer Billing Project');
  assert.equal(
    chatTurnText.nodeValue,
    'This user message inside a chat turn should never be sent for auto translation.',
  );
  assert.equal(requests, 5);

  // Dynamic glossary hot-update re-normalizes already-cached raw translation with 0 network calls!
  loadDictionaryPayload({
    ...BUILT_DICT,
    glossary: { ...BUILT_DICT.glossary, '实验性': '测试版' },
  });
  engine.restoreAll();
  engine.rescan();
  assert.equal(modelDesc.nodeValue, 'Gemini全新测试版模型，消耗更少Token。');
  assert.equal(requests, 5);

  // Advance clock by 31 days -> cache expires and re-fetches
  currentNow += 31 * 24 * 60 * 60 * 1000;
  engine.restoreAll();
  engine.rescan();
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(requests, 10);

  // Negative cache prevents infinite retry storms on failing network calls
  let failCalls = 0;
  const failTranslator = new AutoTranslator({
    getValue: () => '',
    setValue: () => {},
    saveDebounceMs: 0,
    requester: ({ onload }) => {
      failCalls += 1;
      onload({ status: 429, responseText: 'Too Many Requests' });
    },
  });
  failTranslator.requestTranslation('Temporary failing translation text here.', () => {});
  await new Promise((r) => setTimeout(r, 10));
  failTranslator.requestTranslation('Temporary failing translation text here.', () => {});
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(failCalls, 1);

  // True LRU eviction preserves recently read entries
  const lruTranslator = new AutoTranslator({
    getValue: () => '',
    setValue: () => {},
    maxCacheEntries: 2,
    saveDebounceMs: 0,
    requester: null,
  });
  lruTranslator.cache.set('first', { raw: '第一条', ts: Date.now() });
  lruTranslator.cache.set('second', { raw: '第二条', ts: Date.now() });
  assert.equal(lruTranslator.getCached('first'), '第一条');
  lruTranslator.cache.set('third', { raw: '第三条', ts: Date.now() });
  lruTranslator.saveCache();
  assert.equal(lruTranslator.getCached('first'), '第一条');
  assert.equal(lruTranslator.getCached('second'), null);

  resetBuiltDictionary();
});

test('TranslatorEngine protects icons/code/.notranslate, prunes excluded subtrees, and docs routes skip article bodies', () => {
  resetBuiltDictionary();

  const doc = createMockDoc('Docs - Gemini API | Google AI Studio', '/docs/quickstart');
  const nav = new MockElement('nav');
  const navLink = new MockElement('a', { title: 'Settings', mattooltip: 'Compare mode' });
  const navText = new MockText('Core capabilities');
  navLink.appendChild(navText);
  nav.appendChild(navLink);

  const iconEl = new MockElement('mat-icon');
  const iconText = new MockText('settings');
  iconEl.appendChild(iconText);
  nav.appendChild(iconEl);

  const editorEl = new MockElement('div', { class: 'monaco-editor' });
  const editorToken = new MockElement('span', { title: 'Settings' });
  const editorText = new MockText('Run settings');
  editorToken.appendChild(editorText);
  editorEl.appendChild(editorToken);
  nav.appendChild(editorEl);

  const article = new MockElement('article', { class: 'devsite-article-body' });
  const articleHeading = new MockElement('h1');
  const articleHeadingText = new MockText('Get started');
  articleHeading.appendChild(articleHeadingText);
  article.appendChild(articleHeading);

  doc.body.appendChild(nav);
  doc.body.appendChild(article);

  const engine = new TranslatorEngine({ doc });
  engine.start();

  assert.equal(doc.title, '开发文档 - Gemini API | Google AI Studio');
  assert.equal(navText.nodeValue, '核心能力');
  assert.equal(navLink.getAttribute('title'), '设置');
  assert.equal(navLink.getAttribute('mattooltip'), '对比模式');
  assert.equal(iconText.nodeValue, 'settings');
  assert.equal(editorText.nodeValue, 'Run settings');
  assert.equal(editorToken.getAttribute('title'), 'Settings');
  assert.equal(articleHeadingText.nodeValue, 'Get started');

  // Immediate overlay translation
  const xapDialog = new MockElement('xap-inline-dialog-container');
  const xapBtn = new MockElement('button');
  const xapText = new MockText('Code execution');
  xapBtn.appendChild(xapText);
  xapDialog.appendChild(xapBtn);
  doc.body.appendChild(xapDialog);
  engine.handleMutations([{ type: 'childList', addedNodes: [xapDialog] }]);
  assert.equal(xapText.nodeValue, '代码执行');

  engine.stop();
  assert.equal(navText.nodeValue, 'Core capabilities');
  assert.equal(xapText.nodeValue, 'Code execution');
});

test('Built userscript bundle has minimal grants, update URLs, @require baseline dict, zero menus/globals, and translates without GM_xmlhttpRequest', () => {
  assert.ok(fs.existsSync(DIST_SCRIPT), `Missing built bundle: ${DIST_SCRIPT}`);
  assert.ok(fs.existsSync(DIST_DICT_JS), `Missing built @require dict: ${DIST_DICT_JS}`);
  const code = fs.readFileSync(DIST_SCRIPT, 'utf8');
  const dictJsCode = fs.readFileSync(DIST_DICT_JS, 'utf8');
  const expectedBranch = resolveBranchFromVersion(PKG_VERSION);

  assert.match(code, /==UserScript==/);
  assert.ok(code.includes(`@version      ${PKG_VERSION}`));
  assert.ok(code.includes(`"${expectedBranch}"`));
  assert.match(
    code,
    new RegExp(
      `@homepageURL\\s+https://github\\.com/Jenision/google-ai-studio-zh-cn`,
    ),
  );
  assert.match(
    code,
    new RegExp(
      `@supportURL\\s+https://github\\.com/Jenision/google-ai-studio-zh-cn/issues`,
    ),
  );
  assert.match(
    code,
    new RegExp(
      `@updateURL\\s+https://raw\\.githubusercontent\\.com/Jenision/google-ai-studio-zh-cn/${expectedBranch}/dist/google-ai-studio-zh-cn\\.user\\.js`,
    ),
  );
  assert.match(
    code,
    new RegExp(
      `@downloadURL\\s+https://raw\\.githubusercontent\\.com/Jenision/google-ai-studio-zh-cn/${expectedBranch}/dist/google-ai-studio-zh-cn\\.user\\.js`,
    ),
  );
  assert.match(
    code,
    new RegExp(
      `@require\\s+https://raw\\.githubusercontent\\.com/Jenision/google-ai-studio-zh-cn/${expectedBranch}/dist/dictionaries\\.js\\?v=${BUILT_MANIFEST.hash}`,
    ),
  );
  assert.match(code, /@run-at\s+document-end/);
  assert.doesNotMatch(code, /@resource\s+/);
  assert.doesNotMatch(code, /GM_getResourceText/);
  assert.match(code, /@grant\s+GM_getValue/);
  assert.match(code, /@grant\s+GM_setValue/);
  assert.match(code, /@grant\s+GM_xmlhttpRequest/);
  assert.match(code, /@connect\s+raw\.githubusercontent\.com/);
  assert.doesNotMatch(code, /cdn\.jsdelivr\.net/);
  assert.match(code, /@connect\s+translate\.googleapis\.com/);

  // Must not contain menu or scanner grants
  assert.doesNotMatch(code, /GM_registerMenuCommand/);
  assert.doesNotMatch(code, /GM_setClipboard/);

  const dictScript = new vm.Script(dictJsCode, { filename: 'dictionaries.js' });
  const script = new vm.Script(code, { filename: 'google-ai-studio-zh-cn.user.js' });

  const mockDoc = createMockDoc('Dashboard | Google AI Studio');
  const titleText = new MockText('Run settings');
  const btn = new MockElement('button');
  btn.appendChild(titleText);
  mockDoc.body.appendChild(btn);

  const store = new Map();
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    URL,
    document: mockDoc,
    location: mockDoc.location,
    history: {
      pushState() {},
      replaceState() {},
    },
    addEventListener() {},
    GM_getValue: (k, def) => (store.has(k) ? store.get(k) : def),
    GM_setValue: (k, v) => store.set(k, v),
    GM_xmlhttpRequest: () => {},
  });
  context.globalThis = context;

  // Simulate ChromeXt/Tampermonkey loading @require dictionaries.js before main script with empty cache and no network
  dictScript.runInContext(context);
  script.runInContext(context);

  assert.equal(mockDoc.title, '仪表盘 | Google AI Studio');
  assert.equal(titleText.nodeValue, '运行设置');
  assert.equal(context.__AIStudioZH, undefined, 'Must not expose global debug hook');
  assert.equal(context.__AISTUDIO_ZH_DICT__, undefined, 'Must clean up @require baseline global after initSync');
});
