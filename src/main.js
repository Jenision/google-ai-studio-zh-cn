import { DictionaryLoader } from './core/dict-loader.js';
import { AutoTranslator } from './core/auto-translator.js';
import { TranslatorEngine } from './core/translator.js';

function hookSpaNavigation(onNavigate) {
  let timer = null;
  const trigger = () => {
    clearTimeout(timer);
    timer = setTimeout(onNavigate, 150);
  };

  for (const method of ['pushState', 'replaceState']) {
    const original = globalThis.history?.[method];
    if (typeof original === 'function') {
      try {
        globalThis.history[method] = function wrappedHistoryMethod(...args) {
          const ret = original.apply(this, args);
          trigger();
          return ret;
        };
      } catch {
        // Ignore read-only history in strict sandboxes
      }
    }
  }

  globalThis.addEventListener?.('popstate', trigger);
  globalThis.navigation?.addEventListener?.('navigatesuccess', trigger);
}

function bootstrap() {
  if (globalThis.document?.contentType && !globalThis.document.contentType.includes('html')) {
    return;
  }

  const dictLoader = new DictionaryLoader();
  const initResult = dictLoader.initSync();

  const autoTranslator = new AutoTranslator();
  const engine = new TranslatorEngine({ autoTranslator });
  engine.start();

  hookSpaNavigation(() => engine.rescan());

  dictLoader
    .checkRemoteUpdate(
      () => {
        engine.restoreAll();
        engine.rescan();
      },
      { force: initResult.source === 'none' },
    )
    .catch(() => {});
}

bootstrap();
