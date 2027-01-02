import { DictionaryLoader } from './core/dict-loader.js';
import { AutoTranslator } from './core/auto-translator.js';
import { TranslatorEngine } from './core/translator.js';

function hookSpaNavigation(onNavigate) {
  const historyObj = globalThis.history;
  if (!historyObj) {
    return;
  }

  let timer = null;
  const trigger = () => {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => onNavigate(), 150);
  };

  for (const method of ['pushState', 'replaceState']) {
    const original = historyObj[method];
    if (typeof original === 'function') {
      historyObj[method] = function wrappedHistoryMethod(...args) {
        const ret = original.apply(this, args);
        trigger();
        return ret;
      };
    }
  }

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('popstate', trigger);
  }
}

function bootstrap() {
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

bootstrap();
