import { MAX_TEXT_LENGTH } from '../config.js';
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
];

export const EXACT_DICT = new Map();
export const LOWER_DICT = new Map();
export const GLOSSARY_ENTRIES = [];

const currentMeta = {
  version: '',
  hash: '',
  updatedAt: 0,
};

function normalizeLookupKey(text) {
  return text.replace(/\s+/g, ' ').trim();
}

export function getDictionaryMeta() {
  return {
    version: currentMeta.version,
    hash: currentMeta.hash,
    updatedAt: currentMeta.updatedAt,
    entryCount: EXACT_DICT.size,
    glossaryCount: GLOSSARY_ENTRIES.length,
  };
}

export function loadDictionaryPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return false;
  }
  const { exact, glossary } = payload;
  if (!exact || typeof exact !== 'object' || Array.isArray(exact)) {
    return false;
  }
  const exactEntries = Object.entries(exact);
  if (exactEntries.length === 0) {
    return false;
  }

  EXACT_DICT.clear();
  LOWER_DICT.clear();
  for (const [key, value] of exactEntries) {
    if (typeof key !== 'string' || typeof value !== 'string') {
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
  if (glossary && typeof glossary === 'object' && !Array.isArray(glossary)) {
    const pairs = [];
    for (const [from, to] of Object.entries(glossary)) {
      if (typeof from === 'string' && typeof to === 'string' && from.trim() && to.trim()) {
        pairs.push([from, to]);
      }
    }
    pairs.sort((a, b) => b[0].length - a[0].length);
    for (const pair of pairs) {
      GLOSSARY_ENTRIES.push(pair);
    }
  }

  currentMeta.version = typeof payload.version === 'string' ? payload.version : '';
  currentMeta.hash = typeof payload.hash === 'string' ? payload.hash : '';
  currentMeta.updatedAt =
    typeof payload.updatedAt === 'number' && Number.isFinite(payload.updatedAt) ? payload.updatedAt : 0;

  return EXACT_DICT.size > 0;
}

export function applyGlossary(text) {
  let out = String(text || '');
  for (let i = 0; i < GLOSSARY_ENTRIES.length; i += 1) {
    const [from, to] = GLOSSARY_ENTRIES[i];
    if (out.includes(from)) {
      out = out.split(from).join(to);
    }
  }
  return out.replace(/\s+/g, ' ').trim();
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

export function isKnownTerm(text) {
  const normalized = normalizeLookupKey(String(text || ''));
  if (!normalized) {
    return false;
  }
  return EXACT_DICT.has(normalized) || LOWER_DICT.has(normalized.toLowerCase());
}

export function isIdentityTerm(text) {
  const normalized = normalizeLookupKey(String(text || ''));
  if (!normalized) {
    return false;
  }
  const hit = lookupExactOrLower(normalized);
  return hit !== null && hit.toLowerCase() === normalized.toLowerCase();
}

export function translateText(rawText) {
  if (typeof rawText !== 'string' || !rawText) {
    return { translated: rawText, matched: false };
  }

  const wsMatch = rawText.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const leading = wsMatch ? wsMatch[1] : '';
  const core = wsMatch ? wsMatch[2] : rawText;
  const trailing = wsMatch ? wsMatch[3] : '';

  if (!core) {
    return { translated: rawText, matched: false };
  }

  const translatedCore = translateTrimmed(core);
  if (translatedCore === null || translatedCore === core) {
    return { translated: rawText, matched: false };
  }

  return {
    translated: `${leading}${translatedCore}${trailing}`,
    matched: true,
  };
}

export { REGEX_PATTERNS };
