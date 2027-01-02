import { DictionaryLoader } from './core/dict-loader.js';
import { AutoTranslator } from './core/auto-translator.js';
import { TranslatorEngine } from './core/translator.js';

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
    for (const method of ['pushState', 'replaceState']) {
      try {
        const original = historyObj[method];
        if (typeof original === 'function') {
          historyObj[method] = function wrappedHistoryMethod(...args) {
            const ret = original.apply(this, args);
            trigger();
            return ret;
          };
        }
      } catch {
        // Ignore read-only history methods in strict sandboxes
      }
    }
  }

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('popstate', trigger);
    globalThis.addEventListener('hashchange', trigger);
  }

  const navObj = globalThis.navigation;
  if (navObj && typeof navObj.addEventListener === 'function') {
    try {
      navObj.addEventListener('navigatesuccess', trigger);
    } catch {
      // Ignore if Navigation API is unavailable in sandbox
    }
  }
}

function bootstrap() {
  const doc = globalThis.document;
  if (doc?.contentType && !String(doc.contentType).toLowerCase().includes('html')) {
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

  dictLoader
    .checkRemoteUpdate(applyDictionaryUpdate, {
      force: initResult.source === 'none',
    })
    .catch(() => {});
}

try {
  bootstrap();
} catch {
  // Never break host page rendering if userscript initialization fails
}
