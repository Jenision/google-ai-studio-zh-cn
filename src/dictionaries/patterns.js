const MONTH_MAP = {
  jan: '1',
  january: '1',
  feb: '2',
  february: '2',
  mar: '3',
  march: '3',
  apr: '4',
  april: '4',
  may: '5',
  jun: '6',
  june: '6',
  jul: '7',
  july: '7',
  aug: '8',
  august: '8',
  sep: '9',
  sept: '9',
  september: '9',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const ACTION_VERB_MAP = {
  remove: '移除',
  disable: '禁用',
  enable: '启用',
  edit: '编辑',
  toggle: '切换',
  open: '打开',
  close: '关闭',
  clear: '清空',
  reset: '重置',
  select: '选择',
  search: '搜索',
  add: '添加',
  show: '显示',
  hide: '隐藏',
  expand: '展开',
  collapse: '收起',
  copy: '复制',
  delete: '删除',
  view: '查看',
  configure: '配置',
  manage: '管理',
  start: '开始',
  stop: '停止',
};

const TIME_EXPRESSION_RE =
  /^(?:just now|today|yesterday|this week|this month|\d+\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s+ago|(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:,?\s*\d{4})?|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}:\d{2}(?:\s*[AP]M)?|on\s+.+|at\s+\d{1,2}:\d{2}.*)$/i;

function isTimeLikeFragment(text) {
  return TIME_EXPRESSION_RE.test(String(text || '').trim());
}

function formatMonthYear(monthStr, yearStr) {
  const m = MONTH_MAP[monthStr.toLowerCase()];
  if (!m) {
    return `${monthStr} ${yearStr}`;
  }
  return `${yearStr} 年 ${m} 月`;
}

function formatMonthDayYear(monthStr, dayStr, yearStr) {
  const m = MONTH_MAP[monthStr.toLowerCase()];
  if (!m) {
    return `${monthStr} ${dayStr}, ${yearStr}`;
  }
  return `${yearStr} 年 ${m} 月 ${dayStr} 日`;
}

export const REGEX_PATTERNS = [
  // Token counters: "1,234 / 1,048,576 tokens" or "1,234 tokens"
  {
    name: 'token_ratio',
    regex: /^([\d,.]+)\s*\/\s*([\d,.]+)\s*tokens?$/i,
    replace: (_, used, total) => `${used} / ${total} Token`,
  },
  {
    name: 'token_count',
    regex: /^([\d,.]+)\s*tokens?$/i,
    replace: (_, count) => `${count} Token`,
  },
  {
    name: 'context_window_short',
    regex: /^([\d,.]+\s*[kKmMbB])\s*context$/i,
    replace: (_, size) => `${size} 上下文`,
  },

  // Thinking & execution durations
  {
    name: 'thought_for_seconds',
    regex: /^Thought for\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
    replace: (_, n) => `已思考 ${n} 秒`,
  },
  {
    name: 'thought_for_minutes',
    regex: /^Thought for\s+([\d.]+)\s*(?:minutes?|mins?|m)$/i,
    replace: (_, n) => `已思考 ${n} 分钟`,
  },
  {
    name: 'thinking_for_seconds',
    regex: /^Thinking for\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
    replace: (_, n) => `思考中 ${n} 秒`,
  },
  {
    name: 'ran_for_duration',
    regex: /^Ran for\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
    replace: (_, n) => `运行耗时 ${n} 秒`,
  },
  {
    name: 'generated_in_duration',
    regex: /^Generated in\s+([\d.]+)\s*(?:seconds?|secs?|s)$/i,
    replace: (_, n) => `生成耗时 ${n} 秒`,
  },

  // Relative times
  {
    name: 'seconds_ago',
    regex: /^(\d+)\s+seconds?\s+ago$/i,
    replace: (_, n) => `${n} 秒前`,
  },
  {
    name: 'minutes_ago',
    regex: /^(\d+)\s+minutes?\s+ago$/i,
    replace: (_, n) => `${n} 分钟前`,
  },
  {
    name: 'hours_ago',
    regex: /^(\d+)\s+hours?\s+ago$/i,
    replace: (_, n) => `${n} 小时前`,
  },
  {
    name: 'days_ago',
    regex: /^(\d+)\s+days?\s+ago$/i,
    replace: (_, n) => `${n} 天前`,
  },
  {
    name: 'weeks_ago',
    regex: /^(\d+)\s+weeks?\s+ago$/i,
    replace: (_, n) => `${n} 周前`,
  },
  {
    name: 'months_ago',
    regex: /^(\d+)\s+months?\s+ago$/i,
    replace: (_, n) => `${n} 个月前`,
  },
  {
    name: 'years_ago',
    regex: /^(\d+)\s+years?\s+ago$/i,
    replace: (_, n) => `${n} 年前`,
  },

  // Prefixed metadata & timestamps
  {
    name: 'last_edited_prefix',
    regex: /^Last edited\s+(.+)$/i,
    replace: (_, rest, helpers) => {
      if (!isTimeLikeFragment(rest)) {
        return null;
      }
      return `上次编辑于 ${helpers.translateFragment(rest)}`;
    },
  },
  {
    name: 'updated_prefix',
    regex: /^Updated\s+(.+)$/i,
    replace: (_, rest, helpers) => {
      if (!isTimeLikeFragment(rest)) {
        return null;
      }
      return `更新于 ${helpers.translateFragment(rest)}`;
    },
  },
  {
    name: 'created_prefix',
    regex: /^Created\s+(.+)$/i,
    replace: (_, rest, helpers) => {
      if (!isTimeLikeFragment(rest)) {
        return null;
      }
      return `创建于 ${helpers.translateFragment(rest)}`;
    },
  },
  {
    name: 'knowledge_cutoff_month_year',
    regex: /^Knowledge cutoff:\s*([A-Za-z]+)\s+(\d{4})$/i,
    replace: (_, mon, year) => `知识截止日期：${formatMonthYear(mon, year)}`,
  },
  {
    name: 'knowledge_cutoff_generic',
    regex: /^Knowledge cutoff:\s*(.+)$/i,
    replace: (_, val) => `知识截止日期：${val}`,
  },
  {
    name: 'input_token_limit',
    regex: /^Input token limit:\s*(.+)$/i,
    replace: (_, val) => `输入 Token 上限：${val}`,
  },
  {
    name: 'output_token_limit',
    regex: /^Output token limit:\s*(.+)$/i,
    replace: (_, val) => `输出 Token 上限：${val}`,
  },

  // Selection, counts & pagination
  {
    name: 'items_selected',
    regex: /^(\d+)\s+items?\s+selected$/i,
    replace: (_, n) => `已选择 ${n} 项`,
  },
  {
    name: 'files_attached',
    regex: /^(\d+)\s+files?\s+attached$/i,
    replace: (_, n) => `已附加 ${n} 个文件`,
  },
  {
    name: 'showing_pagination',
    regex: /^Showing\s+([\d,]+)\s*[-–]\s*([\d,]+)\s+of\s+([\d,]+)$/i,
    replace: (_, start, end, total) => `显示第 ${start} - ${end} 项，共 ${total} 项`,
  },
  {
    name: 'results_count',
    regex: /^([\d,]+)\s+results?$/i,
    replace: (_, n) => `${n} 条结果`,
  },

  // Keyboard shortcut hints in labels / buttons
  {
    name: 'run_with_shortcut',
    regex: /^Run\s*\(((?:Ctrl|Cmd|Alt|Shift|Meta|Option|Enter|Return|⌘|⌥|⌃|⏎)[^)]*)\)$/i,
    replace: (_, shortcut) => `运行 (${shortcut})`,
  },
  {
    name: 'save_with_shortcut',
    regex: /^Save\s*\(((?:Ctrl|Cmd|Alt|Shift|Meta|Option|Enter|Return|⌘|⌥|⌃|⏎)[^)]*)\)$/i,
    replace: (_, shortcut) => `保存 (${shortcut})`,
  },

  // Delete confirmation prompt
  {
    name: 'confirm_delete_named',
    regex: /^Are you sure you want to delete\s+"([^"]+)"\?$/i,
    replace: (_, name) => `确定要删除“${name}”吗？`,
  },

  // Document title: "Page Name | Google AI Studio"
  {
    name: 'page_title',
    regex: /^(.+?)\s*\|\s*Google AI Studio$/i,
    replace: (_, prefix, helpers) => `${helpers.translateFragment(prefix)} | Google AI Studio`,
  },

  // Dynamic hero / promo / model callouts
  {
    name: 'build_with_model',
    regex: /^Build with\s+((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)\b(?:[^.!?]|\.\d){0,40})$/i,
    replace: (_, model) => `使用 ${model} 开始构建`,
  },
  {
    name: 'try_model_today',
    regex: /^Try\s+((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)\b(?:[^.!?]|\.\d){0,40}?)\s+today$/i,
    replace: (_, model) => `立即体验 ${model}`,
  },
  {
    name: 'try_model',
    regex:
      /^Try\s+((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)(?:[\s-]+(?:[\d.]+|Pro|Flash|Ultra|Nano|Lite|Live|Thinking|Preview|Experimental|Exp|Audio|Native|TTS|Image|Video|Robotics|ER|Embedding|Fast|Hydrogen|Helium|Neon|Carbon|Latest|\([^)]+\)))*)$/i,
    replace: (_, model) => `体验 ${model}`,
  },

  // Hybrid official i18n mixed-language templates
  {
    name: 'mixed_insert_media',
    regex: /^Insert images[、,]\s*videos[、,]\s*audio(?:或|\s*,?\s*or\s*)files$/i,
    replace: () => '插入图片、视频、音频或文件',
  },
  {
    name: 'mixed_logs_setting_state',
    regex: /^设置\s*(Disabled|Enabled)$/i,
    replace: (_, state) => (state.toLowerCase() === 'enabled' ? '设置：已启用' : '设置：已禁用'),
  },
  {
    name: 'mixed_project_colon_term',
    regex: /^项目[:：]\s*(.+)$/i,
    replace: (_, rest, helpers) => {
      if (!helpers.isKnownTerm(rest)) {
        return null;
      }
      return `项目：${helpers.translateFragment(rest)}`;
    },
  },
  {
    name: 'tool_dot_source',
    regex: /^(.+?)\s*·\s*Source:\s*(.+)$/i,
    replace: (_, left, right, helpers) => {
      if (!helpers.isKnownTerm(left)) {
        return null;
      }
      return `${helpers.translateFragment(left)} · 来源：${helpers.translateFragment(right)}`;
    },
  },
  {
    name: 'system_instructions_colon',
    regex: /^System instructions:\s*(.+)$/i,
    replace: (_, rest, helpers) => {
      if (!helpers.isKnownTerm(rest)) {
        return null;
      }
      return `系统指令：${helpers.translateFragment(rest)}`;
    },
  },

  // Output length & token limit notices (full, multi-part, or truncated)
  {
    name: 'up_to_responses_beyond',
    regex: /^Up to\s+([\d,]+)\.\s*Responses beyond\s+([\d,]+)(?:\s*tokens?)?(.*)$/i,
    replace: (_, max, threshold, tail = '') => {
      const cleanTail = tail.trim();
      if (/multiple parts/i.test(cleanTail)) {
        return `最高支持 ${max}。超过 ${threshold} Token 的回复将自动分多段续写，耗时可能更长。`;
      }
      if (/longer|slow|delay/i.test(cleanTail)) {
        return `最高支持 ${max}。超过 ${threshold} Token 的回复可能需要更长时间生成。`;
      }
      if (!cleanTail || cleanTail === '...' || cleanTail === '…') {
        return `最高支持 ${max}。超过 ${threshold} 的回复可能耗时更长...`;
      }
      return null;
    },
  },
  {
    name: 'up_to_tokens',
    regex: /^Up to\s+([\d,]+)\s*tokens?\.?$/i,
    replace: (_, max) => `最高支持 ${max} Token`,
  },
  {
    name: 'up_to_number',
    regex: /^Up to\s+([\d,]+)\.?$/i,
    replace: (_, max) => `最高支持 ${max}`,
  },

  // Usage disclaimer with configurable minutes
  {
    name: 'usage_data_delay',
    regex: /^Usage data may take up to\s+(\d+)\s+minutes?\s+to update\b.*$/i,
    replace: (_, mins) => `用量数据更新最多可能存在 ${mins} 分钟延迟。`,
  },

  // Source prefix: "Source: Google Search"
  {
    name: 'source_prefix',
    regex: /^Source:\s*(.+)$/i,
    replace: (_, rest, helpers) => `来源：${helpers.translateFragment(rest)}`,
  },

  // Safe verb + known UI term (for aria-label/title like "Edit structured output", "Collapse Tools")
  {
    name: 'safe_action_known_term',
    regex:
      /^(Remove|Disable|Enable|Edit|Toggle|Open|Close|Clear|Reset|Select|Search|Add|Show|Hide|Expand|Collapse|Copy|Delete|View|Configure|Manage|Start|Stop)\s+(.+)$/i,
    replace: (_, verb, target, helpers) => {
      if (!helpers.isKnownTerm(target)) {
        return null;
      }
      const verbZh = ACTION_VERB_MAP[verb.toLowerCase()];
      const targetZh = helpers.translateFragment(target);
      if (!verbZh || !targetZh) {
        return null;
      }
      const needsSpace = /^[A-Za-z0-9]/.test(targetZh);
      return needsSpace ? `${verbZh} ${targetZh}` : `${verbZh}${targetZh}`;
    },
  },

  // Carousel / slides
  {
    name: 'slide_of',
    regex: /^Slide\s+(\d+)\s+of\s+(\d+)$/i,
    replace: (_, cur, total) => `第 ${cur} / ${total} 页`,
  },
  {
    name: 'go_to_slide',
    regex: /^Go to slide\s+(\d+)$/i,
    replace: (_, num) => `跳转到第 ${num} 页`,
  },

  // Live duplex session pricing: "Session: $0.09/min audio, $0.105/min audio + video. Thinking: $1.50 input / $7.50 output per 1M tokens."
  {
    name: 'live_duplex_session_pricing',
    regex:
      /^Session:\s*\$([\d.]+)\/min audio,\s*\$([\d.]+)\/min audio \+ video\.\s*Thinking:\s*\$([\d.]+)\s*input\s*\/\s*\$([\d.]+)\s*output per 1M tokens\.$/i,
    replace: (_, audioRate, avRate, thinkIn, thinkOut) =>
      `会话：纯音频 $${audioRate}/分钟，音视频 $${avRate}/分钟。思考：每百万 Token 输入 $${thinkIn} / 输出 $${thinkOut}。`,
  },

  // Prefixed modality or tiered token pricing: e.g. "<=200K tokens • Input: $2.00 / Output: $12.00" or "Video • Output: $12.00"
  {
    name: 'prefixed_model_pricing_line',
    regex: /^(.+?)\s*([•·])\s*((?:Input|Output):\s*.+)$/i,
    replace: (_, prefix, sep, rest, helpers) => {
      const prefixMap = {
        'text in / audio out': '文本输入 / 音频输出',
        'audio in / text out': '音频输入 / 文本输出',
        'text, image and video': '文本、图像与视频',
        'text, image, video': '文本、图像、视频',
        'text, image input · text output': '文本与图像输入 · 文本输出',
        'image/video': '图像/视频',
        'image (*output per image)': '图像（*按单张图片计费）',
        'video with native audio output': '含原生音频的视频输出',
        'song generation (*output per song)': '歌曲生成（*按单首歌曲计费）',
        'text': '文本',
        'audio': '音频',
        'image': '图像',
        'video': '视频',
      };
      const cleanPrefix = prefix.trim();
      const lowerPrefix = cleanPrefix.toLowerCase();
      let prefixZh = prefixMap[lowerPrefix] || null;
      if (!prefixZh) {
        const tierMatch = cleanPrefix.match(/^([<>]=?)\s*([\d,.]+\s*[kKmMbB])\s*tokens?$/i);
        if (tierMatch) {
          const op = tierMatch[1] === '<=' ? '≤' : tierMatch[1] === '>=' ? '≥' : tierMatch[1];
          prefixZh = `${op}${tierMatch[2]} Token`;
        }
      }
      const restZh = helpers.translateFragment(rest.trim());
      if (!prefixZh && restZh === rest.trim()) {
        return null;
      }
      return `${prefixZh || cleanPrefix} ${sep} ${restZh}`;
    },
  },

  // Model pricing lines: "Input: $3.00 / Output: $15.00" or "... through December 31, 2026"
  {
    name: 'input_output_pricing_line',
    regex:
      /^Input:\s*\$([\d.]+)(?:\/([a-z]+))?\s*\/\s*Output:\s*\$([\d.]+)(?:\/([a-z]+))?(?:\s+through\s+([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4}))?$/i,
    replace: (_, inPrice, inUnit, outPrice, outUnit, mon, day, year) => {
      const unitMap = { req: '次', min: '分钟', img: '张', image: '张', song: '首' };
      const inSuffix = inUnit ? `/${unitMap[inUnit.toLowerCase()] || inUnit}` : '';
      const outSuffix = outUnit ? `/${unitMap[outUnit.toLowerCase()] || outUnit}` : '';
      if (mon && day && year) {
        return `输入：$${inPrice}${inSuffix} / 输出：$${outPrice}${outSuffix}（截至 ${formatMonthDayYear(mon, day, year)}）`;
      }
      return `输入：$${inPrice}${inSuffix} / 输出：$${outPrice}${outSuffix}`;
    },
  },

  // Input-only or Output-only pricing lines: "Input: $0.10" / "Output: $0.10/req"
  {
    name: 'single_side_pricing_line',
    regex: /^(Input|Output):\s*\$([\d.]+)(?:\/([a-z]+))?$/i,
    replace: (_, side, price, unit) => {
      const unitMap = { req: '次', min: '分钟', img: '张', image: '张', song: '首' };
      const sideZh = side.toLowerCase() === 'input' ? '输入' : '输出';
      const suffix = unit ? `/${unitMap[unit.toLowerCase()] || unit}` : '';
      return `${sideZh}：$${price}${suffix}`;
    },
  },

  // Model alias & pointer descriptions
  {
    name: 'model_points_to',
    regex: /^Points to\s+([a-z0-9][a-z0-9._/-]*)$/i,
    replace: (_, target) => `指向 ${target}`,
  },
  {
    name: 'model_alias_latest',
    regex: /^An alias to our latest\s+(.+?)\.?$/i,
    replace: (_, target) => `指向最新 ${target} 的别名。`,
  },

  // Model deprecation notice
  {
    name: 'model_deprecated_shutdown',
    regex:
      /^This model is deprecated and will be shut down on\s+([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4});\s*please switch to\s+(.+?)\.?$/i,
    replace: (_, mon, day, year, target) =>
      `此模型已弃用，将于 ${formatMonthDayYear(mon, day, year)}下线，请切换至 ${target}。`,
  },

  // What's new model launch headings: "Gemini Live 1 is now available"
  {
    name: 'model_now_available',
    regex: /^((?:Gemini|Gemma|Imagen|Veo|Lyria|LearnLM|Antigravity)\b(?:[^.!?]|\.\d){0,45})\s+is now available\.?$/i,
    replace: (_, model) => `${model} 现已上线`,
  },

  // Pricing per 1M tokens
  {
    name: 'per_million_tokens',
    regex: /^\$([\d.]+)\s*\/\s*1M\s*(input|output)?\s*tokens?$/i,
    replace: (_, price, kind) => {
      const kindZh = kind ? (kind.toLowerCase() === 'input' ? '输入' : '输出') : '';
      return `$${price} / 百万${kindZh} Token`;
    },
  },

  // Generic button label with keyboard shortcut (only when base label is a known term)
  {
    name: 'button_with_shortcut',
    regex: /^([A-Za-z][A-Za-z\s]{1,30}?)\s*\(((?:Ctrl|Cmd|Alt|Shift|Meta|Option|⌘|⌥|⌃)[^)]+)\)$/,
    replace: (_, label, shortcut, helpers) => {
      if (!helpers.isKnownTerm(label)) {
        return null;
      }
      return `${helpers.translateFragment(label)} (${shortcut})`;
    },
  },

  // Release dates (supports Chinese YYYY年M月D日, M月 D, YYYY, and English month)
  {
    name: 'release_date_zh_ymd',
    regex: /^Release date:\s*(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日$/i,
    replace: (_, year, month, day) => `发布日期：${year} 年 ${month} 月 ${day} 日`,
  },
  {
    name: 'release_date_zh_month',
    regex: /^Release date:\s*(\d{1,2})月\s*(\d{1,2}),?\s*(\d{4})$/i,
    replace: (_, month, day, year) => `发布日期：${year} 年 ${month} 月 ${day} 日`,
  },
  {
    name: 'release_date_en_month',
    regex: /^Release date:\s*([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4})$/i,
    replace: (_, mon, day, year) => `发布日期：${formatMonthDayYear(mon, day, year)}`,
  },
  {
    name: 'release_date_generic',
    regex: /^Release date:\s*(.+)$/i,
    replace: (_, rest) => `发布日期：${rest}`,
  },

  // Dual / single model billing notices
  {
    name: 'dual_model_pricing_bill',
    regex:
      /^This model uses\s+(.+?)\s+and\s+(.+?)\s+pricing\.\s*Developers may see both items on their bill\.$/i,
    replace: (_, modelA, modelB) =>
      `此模型按 ${modelA} 与 ${modelB} 计费，开发者账单中可能会同时显示这两项费用。`,
  },
  {
    name: 'single_model_pricing_bill',
    regex: /^This model uses\s+(.+?)\s+pricing\.$/i,
    replace: (_, model) => `此模型按 ${model} 计费。`,
  },

  // Plus-prefixed known UI labels (e.g. "+ New app", "+ Create new instruction", "+ New chat prompt")
  {
    name: 'plus_prefix_known',
    regex: /^\+\s+(.+)$/,
    replace: (_, rest, helpers) => {
      if (!helpers.isKnownTerm(rest)) {
        return null;
      }
      return `+ ${helpers.translateFragment(rest)}`;
    },
  },
];
