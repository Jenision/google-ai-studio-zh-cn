export const USER_SCRIPT_VERSION = '1.0.0-dev';

export function resolveBranchFromVersion(version = USER_SCRIPT_VERSION) {
  return String(version || '').includes('-dev') ? 'dev' : 'main';
}

export function buildUserScriptMeta(version = USER_SCRIPT_VERSION, options = {}) {
  const branch = options.branch || resolveBranchFromVersion(version);
  const dictVersionSuffix = options.dictHash ? `?v=${options.dictHash}` : '';
  const requireDictUrl = `https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/${branch}/dist/dictionaries.js${dictVersionSuffix}`;
  return `// ==UserScript==
// @name         Google AI Studio 完整汉化
// @namespace    https://github.com/Jenision/google-ai-studio-zh-cn
// @version      ${version}
// @description  Google AI Studio (aistudio.google.com) 轻量简体中文界面汉化，核心脚本与词库解耦，通过 @require 静态基线实现零网络依赖秒加载，支持本地缓存与每周静默热更新，长段说明由翻译引擎按白名单自动补译并结合术语表纠偏。
// @author       AI Studio ZH-CN
// @license      MIT
// @match        https://aistudio.google.com/*
// @icon         https://www.gstatic.com/aistudio/ai_studio_favicon_2_32x32.png
// @require      ${requireDictUrl}
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @connect      translate.googleapis.com
// @run-at       document-end
// ==/UserScript==`;
}
