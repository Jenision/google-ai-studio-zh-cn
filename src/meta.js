export const USER_SCRIPT_VERSION = '1.0.0-dev';

export function resolveBranchFromVersion(version = USER_SCRIPT_VERSION) {
  return String(version || '').includes('-dev') ? 'dev' : 'main';
}

export function buildUserScriptMeta(version = USER_SCRIPT_VERSION) {
  const branch = resolveBranchFromVersion(version);
  const resourceUrl = `https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/${branch}/dist/dictionaries.json`;

  return `// ==UserScript==
// @name         Google AI Studio 完整汉化
// @namespace    https://github.com/Jenision/google-ai-studio-zh-cn
// @version      ${version}
// @description  Google AI Studio (aistudio.google.com) 轻量简体中文界面汉化，核心脚本与远程词库解耦，内置保底词典并支持每周静默热更新，长段说明由翻译引擎按白名单自动补译并结合术语表纠偏。
// @author       AI Studio ZH-CN
// @license      MIT
// @match        https://aistudio.google.com/*
// @icon         https://www.gstatic.com/aistudio/ai_studio_favicon_2_32x32.png
// @resource     dictionaries ${resourceUrl}
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_getResourceText
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @connect      cdn.jsdelivr.net
// @connect      translate.googleapis.com
// @run-at       document-idle
// ==/UserScript==`;
}

export function buildChromeXtLoader(version = USER_SCRIPT_VERSION) {
  const branch = resolveBranchFromVersion(version);
  const resourceUrl = `https://raw.githubusercontent.com/Jenision/google-ai-studio-zh-cn/${branch}/dist/dictionaries.json`;
  const mainScriptUrl = `https://cdn.jsdelivr.net/gh/Jenision/google-ai-studio-zh-cn@${branch}/dist/google-ai-studio-zh-cn.user.js`;

  return `// ==UserScript==
// @name         Google AI Studio 完整汉化 (ChromeXt)
// @namespace    https://github.com/Jenision/google-ai-studio-zh-cn
// @version      ${version}
// @description  Google AI Studio (aistudio.google.com) 简体中文界面汉化（Android ChromeXt 轻量加载器）。
// @author       AI Studio ZH-CN
// @license      MIT
// @match        https://aistudio.google.com/*
// @icon         https://www.gstatic.com/aistudio/ai_studio_favicon_2_32x32.png
// @resource     dictionaries ${resourceUrl}
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_getResourceText
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @connect      cdn.jsdelivr.net
// @connect      translate.googleapis.com
// @run-at       document-idle
// @require      ${mainScriptUrl}
// ==/UserScript==

// ChromeXt lightweight loader
void 0;
`;
}
