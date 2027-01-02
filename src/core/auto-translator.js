import {
  AUTO_CACHE_TTL_MS,
  AUTO_TRANSLATE_BLOCK_SELECTOR,
  AUTO_TRANSLATE_WHITELIST_SELECTOR,
  EXCLUDE_TEXT_SELECTOR,
  MAX_TEXT_LENGTH,
  STORAGE_KEYS,
  TOOLTIP_SELECTOR,
  isExcludedElement,
  isSkippedDocsBodyElement,
} from '../config.js';
import { applyGlossary } from '../dictionaries/index.js';

const CJK_RE = /[\u4e00-\u9fff]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/g;
const URL_OR_EMAIL_RE = /(?:https?:\/\/|mailto:|wss?:\/\/|[^\s@]+@[^\s@]+\.[^\s@]+)/i;
const MODEL_ID_ONLY_RE = /^(?:gemini|gemma|imagen|veo|lyria|antigravity|deep-research)[a-z0-9._/-]*$/i;
const MODEL_DISPLAY_NAME_RE =
  /^(?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)(?:[\s-]+(?:[\d.]+|Pro|Flash|Ultra|Nano|Lite|Live|Thinking|Preview|Experimental|Exp|Audio|Native|TTS|Image|Video|Robotics|ER|Embedding|Fast|Generate|IT|E\d+B|3n|Computer|Use|Hydrogen|Helium|Neon|Carbon|Latest|\([^)]+\)))+$/i;

function normalizeRawText(zh) {
  return String(zh || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveGmFn(localFn, globalKey) {
  if (typeof localFn === 'function') {
    return localFn;
  }
  return typeof globalThis[globalKey] === 'function' ? globalThis[globalKey].bind(globalThis) : null;
}

export class AutoTranslator {
  constructor(options = {}) {
    const gmGetValue = resolveGmFn(typeof GM_getValue === 'function' ? GM_getValue : null, 'GM_getValue');
    const gmSetValue = resolveGmFn(typeof GM_setValue === 'function' ? GM_setValue : null, 'GM_setValue');
    const gmXhr = resolveGmFn(
      typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null,
      'GM_xmlhttpRequest',
    );
    this.getValue = options.getValue || ((key, def) => (gmGetValue ? gmGetValue(key, def) : def));
    this.setValue =
      options.setValue ||
      ((key, val) => {
        if (gmSetValue) {
          gmSetValue(key, val);
        }
      });
    this.requester = options.requester !== undefined ? options.requester : gmXhr;
    this.now = options.now || (() => Date.now());
    this.maxCacheEntries = options.maxCacheEntries || 500;
    this.cacheTtlMs = options.cacheTtlMs ?? AUTO_CACHE_TTL_MS;
    this.saveDebounceMs = options.saveDebounceMs ?? 500;
    this.saveTimer = null;
    this.cache = new Map();
    this.failedTexts = new Set();
    this.consecutiveFailures = 0;
    this.circuitOpenUntil = 0;
    this.inFlight = new Map();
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
      const raw = this.getValue(STORAGE_KEYS.AUTO_CACHE, '');
      if (!raw || typeof raw !== 'string') {
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return;
      }
      let pruned = false;
      for (const [k, entry] of Object.entries(parsed)) {
        if (typeof k !== 'string' || !entry || typeof entry !== 'object') {
          pruned = true;
          continue;
        }
        const rawText = typeof entry.raw === 'string' ? entry.raw.trim() : '';
        const ts = typeof entry.ts === 'number' && Number.isFinite(entry.ts) ? entry.ts : 0;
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
      // Ignore malformed cache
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
      // Ignore storage quota errors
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
    // Refresh recency for true LRU eviction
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
    if (
      URL_OR_EMAIL_RE.test(trimmed) ||
      MODEL_ID_ONLY_RE.test(trimmed) ||
      MODEL_DISPLAY_NAME_RE.test(trimmed)
    ) {
      return false;
    }
    if (
      isExcludedElement(el, EXCLUDE_TEXT_SELECTOR) ||
      isExcludedElement(el, AUTO_TRANSLATE_BLOCK_SELECTOR) ||
      isSkippedDocsBodyElement(el, doc)
    ) {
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

    if (typeof this.requester !== 'function') {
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

    waiters = new Set([onResolved]);
    this.inFlight.set(trimmed, waiters);
    this.queue.push(trimmed);
    this.drainQueue();
  }

  drainQueue() {
    while (this.activeCount < this.maxConcurrent && this.queue.length > 0) {
      const text = this.queue.shift();
      this.activeCount += 1;
      this.fetchGoogleTranslate(text)
        .then((rawTranslated) => {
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
                  // Ignore stale node callback errors
                }
              }
            }
          } else {
            this.markFailed(text);
            if (!rawTranslated) {
              this.consecutiveFailures += 1;
              if (this.consecutiveFailures >= 5) {
                this.circuitOpenUntil = this.now() + 60 * 1000;
                this.consecutiveFailures = 0;
              }
            } else {
              this.consecutiveFailures = 0;
            }
          }
        })
        .catch(() => {
          this.inFlight.delete(text);
          this.markFailed(text);
          this.consecutiveFailures += 1;
          if (this.consecutiveFailures >= 5) {
            this.circuitOpenUntil = this.now() + 60 * 1000;
            this.consecutiveFailures = 0;
          }
        })
        .finally(() => {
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
          method: 'GET',
          url,
          anonymous: true,
          forceCORS: true,
          timeout: 8000,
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
              const joined = data[0]
                .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
                .join('');
              const cleaned = normalizeRawText(joined);
              resolve(cleaned || null);
            } catch {
              resolve(null);
            }
          },
          onerror: () => resolve(null),
          ontimeout: () => resolve(null),
        });
      } catch {
        resolve(null);
      }
    });
  }
}
