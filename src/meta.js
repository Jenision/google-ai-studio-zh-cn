export const USER_SCRIPT_META = `// ==UserScript==
// @name         Google AI Studio 完整汉化
// @namespace    https://github.com/Jenision/google-ai-studio-zh-cn
// @version      1.0.0-dev
// @description  Google AI Studio (aistudio.google.com) 界面完整简体中文汉化，覆盖侧边栏、Playground 对话与多模态（图像/视频/实时语音/决策）、用户设置、模型选择与简介、悬浮说明、Build 应用构建与 IDE、开发者后台（API 密钥/用量/速率/智能体/日志）及文档导航外壳，内置菜单开关、未汉化词条扫描与按需缓存补译。
// @author       AI Studio ZH-CN
// @license      MIT
// @match        https://aistudio.google.com/*
// @icon         https://www.gstatic.com/aistudio/ai_studio_favicon_2_32x32.png
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @connect      translate.googleapis.com
// @run-at       document-idle
// ==/UserScript==`;
