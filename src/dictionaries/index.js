import { MAX_TEXT_LENGTH } from '../config.js';
import commonDict from './data/common.json' with { type: 'json' };
import navigationDict from './data/navigation.json' with { type: 'json' };
import workspaceDict from './data/workspace.json' with { type: 'json' };
import runSettingsDict from './data/run-settings.json' with { type: 'json' };
import exploreMediaDict from './data/explore-media.json' with { type: 'json' };
import buildIdeDict from './data/build-ide.json' with { type: 'json' };
import userSettingsDict from './data/user-settings.json' with { type: 'json' };
import dashboardApiDict from './data/dashboard-api.json' with { type: 'json' };
import docsNavDict from './data/docs-nav.json' with { type: 'json' };
import modelsDict from './data/models.json' with { type: 'json' };
import tooltipsDict from './data/tooltips.json' with { type: 'json' };
import { REGEX_PATTERNS } from './patterns.js';

export const DICTIONARY_FILES = [
  'common.json',
  'navigation.json',
  'workspace.json',
  'run-settings.json',
  'explore-media.json',
  'build-ide.json',
  'user-settings.json',
  'dashboard-api.json',
  'docs-nav.json',
  'models.json',
  'tooltips.json',
];

export const DICTIONARY_MODULES = {
  common: commonDict,
  navigation: navigationDict,
  workspace: workspaceDict,
  runSettings: runSettingsDict,
  exploreMedia: exploreMediaDict,
  buildIde: buildIdeDict,
  userSettings: userSettingsDict,
  dashboardApi: dashboardApiDict,
  docsNav: docsNavDict,
  models: modelsDict,
  tooltips: tooltipsDict,
};

export const EXACT_DICT = new Map();
export const LOWER_DICT = new Map();

function normalizeLookupKey(text) {
  return text.replace(/\s+/g, ' ').trim();
}

for (const dict of Object.values(DICTIONARY_MODULES)) {
  for (const [key, value] of Object.entries(dict)) {
    EXACT_DICT.set(key, value);
    const lowerKey = normalizeLookupKey(key).toLowerCase();
    if (!LOWER_DICT.has(lowerKey)) {
      LOWER_DICT.set(lowerKey, value);
    }
  }
}

const LATIN_RE = /[A-Za-z]/;
const URL_RE = /^(?:https?:\/\/|mailto:|wss?:\/\/|data:)/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUMERIC_PUNCT_RE = /^[\d\s.,:%+\-*/()[\]{}<>|\\=_#@!?&~`'"^]+$/;

export function shouldAttemptTranslate(trimmed) {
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

  // Trailing colon fallback: e.g. "Source:" -> "来源："
  if (normalized.endsWith(':')) {
    const stem = normalized.slice(0, -1).trim();
    const stemHit = lookupExactOrLower(stem);
    if (stemHit && stemHit.toLowerCase() !== stem.toLowerCase()) {
      return `${stemHit}：`;
    }
  }

  // Trailing ellipsis fallback: e.g. "Add stop..." -> "添加停止序列..."
  if (normalized.endsWith('...') || normalized.endsWith('…')) {
    const ellipsis = normalized.endsWith('...') ? '...' : '…';
    const stem = normalized.slice(0, -ellipsis.length).trim();
    const stemHit = lookupExactOrLower(stem);
    if (stemHit && stemHit.toLowerCase() !== stem.toLowerCase()) {
      return `${stemHit}${ellipsis}`;
    }
  }

  const helpers = {
    isKnownTerm,
    translateFragment(fragment) {
      const inner = translateTrimmed(String(fragment || '').trim());
      return inner !== null ? inner : fragment;
    },
  };

  for (const pattern of REGEX_PATTERNS) {
    const match = normalized.match(pattern.regex);
    if (match) {
      const replaced = pattern.replace(...match, helpers);
      if (replaced && replaced !== normalized) {
        return replaced;
      }
    }
  }

  return null;
}

export function isKnownTerm(fragment) {
  const normalized = normalizeLookupKey(String(fragment || ''));
  if (!normalized) {
    return false;
  }
  return EXACT_DICT.has(normalized) || LOWER_DICT.has(normalized.toLowerCase());
}

export function isIdentityTerm(trimmed) {
  const normalized = normalizeLookupKey(String(trimmed || ''));
  if (!normalized) {
    return false;
  }
  if (EXACT_DICT.has(normalized)) {
    return EXACT_DICT.get(normalized) === normalized;
  }
  const lower = normalized.toLowerCase();
  if (LOWER_DICT.has(lower)) {
    return LOWER_DICT.get(lower).toLowerCase() === lower;
  }
  return false;
}

export function translateText(rawText) {
  if (typeof rawText !== 'string' || !rawText) {
    return { translated: rawText, matched: false };
  }

  const match = rawText.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const leading = match ? match[1] : '';
  const core = match ? match[2] : rawText;
  const trailing = match ? match[3] : '';

  const hit = translateTrimmed(core);
  if (hit === null || hit === core) {
    return { translated: rawText, matched: false };
  }

  return {
    translated: `${leading}${hit}${trailing}`,
    matched: true,
  };
}

export { REGEX_PATTERNS };
