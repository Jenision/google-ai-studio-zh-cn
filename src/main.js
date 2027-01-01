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

function scheduleResourceRetry(dictLoader, onLoaded) {
  let stopped = false;
  let attempts = 0;
  const maxAttempts = 10;
  let timer = null;

  const stop = () => {
    stopped = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const tryInit = () => {
    if (stopped || attempts >= maxAttempts) {
      return;
    }
    attempts += 1;
    const result = dictLoader.initSync();
    if (result.source !== 'none') {
      stop();
      onLoaded();
      return;
    }
    if (attempts < maxAttempts) {
      timer = setTimeout(tryInit, 300);
    }
  };

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener(
      'load',
      () => {
        tryInit();
      },
      { once: true },
    );
  }
  timer = setTimeout(tryInit, 100);
  return stop;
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

  let stopRetry = () => {};
  const applyDictionaryUpdate = () => {
    stopRetry();
    engine.restoreAll();
    engine.rescan();
  };

  if (initResult.source === 'none') {
    stopRetry = scheduleResourceRetry(dictLoader, applyDictionaryUpdate);
  }

  dictLoader
    .checkRemoteUpdate(applyDictionaryUpdate, {
      force: initResult.source === 'none',
    })
    .catch(() => {});
}

bootstrap();
