import {
  DICT_BRANCH,
  DICT_CHECK_INTERVAL_MS,
  DICT_RESOURCE_NAME,
  STORAGE_KEYS,
  getDictRemoteBases,
} from '../config.js';
import { getDictionaryMeta, loadDictionaryPayload } from '../dictionaries/index.js';

function parsePayload(raw) {
  if (!raw) {
    return null;
  }
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return null;
  }
  if (!obj.exact || typeof obj.exact !== 'object' || Array.isArray(obj.exact)) {
    return null;
  }
  if (Object.keys(obj.exact).length === 0) {
    return null;
  }
  if (obj.glossary !== undefined && (typeof obj.glossary !== 'object' || obj.glossary === null || Array.isArray(obj.glossary))) {
    return null;
  }
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt >= 0
      ? obj.updatedAt
      : 0;
  return {
    version: typeof obj.version === 'string' ? obj.version : '',
    hash: typeof obj.hash === 'string' ? obj.hash : '',
    updatedAt,
    exact: obj.exact,
    glossary: obj.glossary || {},
  };
}

function parseManifest(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  if (typeof raw.hash !== 'string' || !raw.hash.trim()) {
    return null;
  }
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt >= 0
      ? raw.updatedAt
      : 0;
  return {
    version: typeof raw.version === 'string' ? raw.version : '',
    hash: raw.hash.trim(),
    updatedAt,
  };
}

function resolveGmFn(localFn, globalKey) {
  if (typeof localFn === 'function') {
    return localFn;
  }
  return typeof globalThis[globalKey] === 'function' ? globalThis[globalKey].bind(globalThis) : null;
}

export class DictionaryLoader {
  constructor(options = {}) {
    const gmGetValue = resolveGmFn(typeof GM_getValue === 'function' ? GM_getValue : null, 'GM_getValue');
    const gmSetValue = resolveGmFn(typeof GM_setValue === 'function' ? GM_setValue : null, 'GM_setValue');
    const gmGetResourceText = resolveGmFn(
      typeof GM_getResourceText === 'function' ? GM_getResourceText : null,
      'GM_getResourceText',
    );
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
    this.getResourceText = options.getResourceText !== undefined ? options.getResourceText : gmGetResourceText;
    this.requester = options.requester !== undefined ? options.requester : gmXhr;
    this.now = options.now || (() => Date.now());
    this.branch = options.branch || DICT_BRANCH;
    this.remoteBases = options.remoteBases || getDictRemoteBases(this.branch);
    this.checkIntervalMs = options.checkIntervalMs ?? DICT_CHECK_INTERVAL_MS;
    this.resourceName = options.resourceName || DICT_RESOURCE_NAME;
  }

  readResourcePayload() {
    if (typeof this.getResourceText !== 'function') {
      return null;
    }
    try {
      return parsePayload(this.getResourceText(this.resourceName));
    } catch {
      return null;
    }
  }

  readCachedPayload() {
    try {
      return parsePayload(this.getValue(STORAGE_KEYS.DICT_CACHE, ''));
    } catch {
      return null;
    }
  }

  initSync() {
    const resourcePayload = this.readResourcePayload();
    const cachedPayload = this.readCachedPayload();

    let chosen = null;
    let source = 'none';

    if (cachedPayload && resourcePayload) {
      if (cachedPayload.updatedAt > resourcePayload.updatedAt) {
        chosen = cachedPayload;
        source = 'cache';
      } else {
        chosen = resourcePayload;
        source = 'resource';
        // Built-in @resource is now newer or equal; clear stale remote cache
        this.setValue(STORAGE_KEYS.DICT_CACHE, '');
      }
    } else if (cachedPayload) {
      chosen = cachedPayload;
      source = 'cache';
    } else if (resourcePayload) {
      chosen = resourcePayload;
      source = 'resource';
    }

    if (chosen && loadDictionaryPayload(chosen)) {
      return { source, payload: chosen };
    }
    return { source: 'none', payload: null };
  }

  fetchJson(url) {
    return new Promise((resolve) => {
      if (typeof this.requester !== 'function') {
        resolve(null);
        return;
      }
      try {
        this.requester({
          method: 'GET',
          url,
          anonymous: true,
          timeout: 8000,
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
          ontimeout: () => resolve(null),
        });
      } catch {
        resolve(null);
      }
    });
  }

  async fetchJsonWithFallback(filename) {
    for (let i = 0; i < this.remoteBases.length; i += 1) {
      const base = this.remoteBases[i].replace(/\/+$/, '');
      const data = await this.fetchJson(`${base}/${filename}`);
      if (data !== null) {
        return data;
      }
    }
    return null;
  }

  async checkRemoteUpdate(onUpdated, options = {}) {
    if (typeof this.requester !== 'function') {
      return { updated: false, reason: 'no_requester' };
    }

    const nowMs = this.now();
    const lastCheck = Number(this.getValue(STORAGE_KEYS.DICT_LAST_CHECK, 0)) || 0;
    if (!options.force && lastCheck > 0 && nowMs - lastCheck < this.checkIntervalMs) {
      return { updated: false, reason: 'throttled' };
    }

    const manifestRaw = await this.fetchJsonWithFallback('dict-manifest.json');
    const manifest = parseManifest(manifestRaw);
    if (!manifest) {
      return { updated: false, reason: 'manifest_failed' };
    }

    this.setValue(STORAGE_KEYS.DICT_LAST_CHECK, nowMs);

    const current = getDictionaryMeta();
    if (current.hash && manifest.hash === current.hash) {
      return { updated: false, reason: 'up_to_date' };
    }
    if (current.updatedAt > 0 && manifest.updatedAt > 0 && manifest.updatedAt < current.updatedAt) {
      return { updated: false, reason: 'remote_older' };
    }

    const dictRaw = await this.fetchJsonWithFallback('dictionaries.json');
    const payload = parsePayload(dictRaw);
    if (!payload) {
      return { updated: false, reason: 'dict_failed' };
    }
    if (manifest.hash && payload.hash && payload.hash !== manifest.hash) {
      return { updated: false, reason: 'hash_mismatch' };
    }

    try {
      this.setValue(STORAGE_KEYS.DICT_CACHE, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }

    if (loadDictionaryPayload(payload)) {
      if (typeof onUpdated === 'function') {
        onUpdated(payload);
      }
      return { updated: true, payload };
    }

    return { updated: false, reason: 'load_failed' };
  }
}
