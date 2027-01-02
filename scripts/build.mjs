import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import {
  USER_SCRIPT_VERSION,
  buildUserScriptMeta,
  resolveBranchFromVersion,
} from '../src/meta.js';
import { DICTIONARY_FILES, REGEX_PATTERNS } from '../src/dictionaries/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const DICT_DIR = path.join(SRC_DIR, 'dictionaries');
const DICT_DATA_DIR = path.join(DICT_DIR, 'data');
const GLOSSARY_FILE = path.join(DICT_DIR, 'glossary.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OUTPUT_SCRIPT = path.join(DIST_DIR, 'google-ai-studio-zh-cn.user.js');
const OUTPUT_DICT = path.join(DIST_DIR, 'dictionaries.json');
const OUTPUT_DICT_JS = path.join(DIST_DIR, 'dictionaries.js');
const OUTPUT_MANIFEST = path.join(DIST_DIR, 'dict-manifest.json');

const IS_WATCH = process.argv.includes('--watch');

function validateVersionSync() {
  const pkgPath = path.join(ROOT_DIR, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!USER_SCRIPT_VERSION || USER_SCRIPT_VERSION !== pkg.version) {
    throw new Error(
      `Version mismatch: package.json (${pkg.version}) !== src/meta.js (${USER_SCRIPT_VERSION})`,
    );
  }
  return pkg.version;
}

function applyGlossaryPairs(text, pairs) {
  let out = String(text || '');
  for (const [from, to] of pairs) {
    if (out.includes(from)) {
      out = out.split(from).join(to);
    }
  }
  return out;
}

function loadAndValidateDictionaries() {
  const seen = new Map();
  const seenLower = new Map();
  const exact = {};
  const errors = [];

  const diskFiles = fs
    .readdirSync(DICT_DATA_DIR)
    .filter((file) => file.endsWith('.json'))
    .sort();

  const expectedFiles = [...DICTIONARY_FILES].sort();
  for (const file of diskFiles) {
    if (!expectedFiles.includes(file)) {
      errors.push(`Unregistered dictionary file in src/dictionaries/data/: ${file}`);
    }
  }
  for (const file of expectedFiles) {
    if (!diskFiles.includes(file)) {
      errors.push(`Missing registered dictionary file: src/dictionaries/data/${file}`);
    }
  }

  for (const file of DICTIONARY_FILES) {
    const absPath = path.join(DICT_DATA_DIR, file);
    if (!fs.existsSync(absPath)) {
      continue;
    }
    let dict;
    try {
      dict = JSON.parse(fs.readFileSync(absPath, 'utf8'));
    } catch (err) {
      errors.push(`[${file}] Invalid JSON: ${err.message}`);
      continue;
    }
    if (!dict || typeof dict !== 'object' || Array.isArray(dict)) {
      errors.push(`[${file}] Root value must be a JSON object`);
      continue;
    }

    for (const [key, value] of Object.entries(dict)) {
      if (key !== key.trim() || !key) {
        errors.push(`[${file}] Invalid or untrimmed key: ${JSON.stringify(key)}`);
      }
      if (typeof value !== 'string' || !value.trim()) {
        errors.push(`[${file}] Empty translation for key: ${JSON.stringify(key)}`);
      }
      if (seen.has(key)) {
        const prev = seen.get(key);
        errors.push(
          `Duplicate key ${JSON.stringify(key)} in [${file}] (already defined in [${prev.file}])`,
        );
      } else {
        seen.set(key, { file, value });
        exact[key] = value;
      }

      const lowerKey = key.replace(/\s+/g, ' ').trim().toLowerCase();
      if (seenLower.has(lowerKey)) {
        const prev = seenLower.get(lowerKey);
        if (prev.value !== value) {
          errors.push(
            `Case-insensitive conflict for ${JSON.stringify(key)} (${JSON.stringify(value)}) in [${file}] vs ${JSON.stringify(prev.key)} (${JSON.stringify(prev.value)}) in [${prev.file}]`,
          );
        }
      } else {
        seenLower.set(lowerKey, { file, key, value });
      }
    }
  }

  let glossary = {};
  if (!fs.existsSync(GLOSSARY_FILE)) {
    errors.push('Missing glossary file: src/dictionaries/glossary.json');
  } else {
    try {
      const parsedGlossary = JSON.parse(fs.readFileSync(GLOSSARY_FILE, 'utf8'));
      if (!parsedGlossary || typeof parsedGlossary !== 'object' || Array.isArray(parsedGlossary)) {
        errors.push('[glossary.json] Root value must be a JSON object');
      } else {
        glossary = parsedGlossary;
        const pairs = Object.entries(glossary).sort((a, b) => b[0].length - a[0].length);
        for (const [from, to] of pairs) {
          if (!from || from !== from.trim() || typeof to !== 'string' || !to.trim()) {
            errors.push(`[glossary.json] Invalid entry: ${JSON.stringify(from)} -> ${JSON.stringify(to)}`);
          } else {
            const once = applyGlossaryPairs(from, pairs);
            const twice = applyGlossaryPairs(once, pairs);
            if (once !== twice) {
              errors.push(
                `[glossary.json] Non-idempotent rule for ${JSON.stringify(from)}: ${JSON.stringify(once)} -> ${JSON.stringify(twice)}`,
              );
            }
          }
        }
      }
    } catch (err) {
      errors.push(`[glossary.json] Invalid JSON: ${err.message}`);
    }
  }

  for (const pattern of REGEX_PATTERNS) {
    if (!pattern.name || !(pattern.regex instanceof RegExp) || typeof pattern.replace !== 'function') {
      errors.push(`Invalid regex pattern entry: ${JSON.stringify(pattern?.name)}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Dictionary validation failed:\n- ${errors.join('\n- ')}`);
  }

  return {
    exact,
    glossary,
    stats: {
      moduleCount: DICTIONARY_FILES.length,
      entryCount: Object.keys(exact).length,
      glossaryCount: Object.keys(glossary).length,
      patternCount: REGEX_PATTERNS.length,
    },
  };
}

function emitDictionaryArtifacts(version, exact, glossary) {
  const canonical = JSON.stringify({ exact, glossary });
  const hash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex').slice(0, 12);

  let updatedAt = Date.now();
  if (fs.existsSync(OUTPUT_MANIFEST)) {
    try {
      const prev = JSON.parse(fs.readFileSync(OUTPUT_MANIFEST, 'utf8'));
      if (
        prev &&
        prev.hash === hash &&
        prev.version === version &&
        typeof prev.updatedAt === 'number' &&
        Number.isFinite(prev.updatedAt) &&
        prev.updatedAt > 0
      ) {
        updatedAt = prev.updatedAt;
      }
    } catch {
      // Regenerate timestamp if existing manifest is malformed
    }
  }

  const dictPayload = {
    version,
    hash,
    updatedAt,
    exact,
    glossary,
  };

  const manifestPayload = {
    version,
    hash,
    updatedAt,
    entryCount: Object.keys(exact).length,
    glossaryCount: Object.keys(glossary).length,
  };

  fs.mkdirSync(DIST_DIR, { recursive: true });
  const dictJson = JSON.stringify(dictPayload);
  fs.writeFileSync(OUTPUT_DICT, `${dictJson}\n`, 'utf8');
  fs.writeFileSync(OUTPUT_DICT_JS, `globalThis.__AISTUDIO_ZH_DICT__ = ${dictJson};\n`, 'utf8');
  fs.writeFileSync(OUTPUT_MANIFEST, `${JSON.stringify(manifestPayload, null, 2)}\n`, 'utf8');

  return manifestPayload;
}

function createBuildPlugin(version, branch) {
  let latestStats = null;
  let latestManifest = null;

  return {
    name: 'aistudio-zh-build',
    setup(build) {
      build.onStart(() => {
        try {
          validateVersionSync();
          const { exact, glossary, stats } = loadAndValidateDictionaries();
          latestManifest = emitDictionaryArtifacts(version, exact, glossary);
          latestStats = stats;
          return undefined;
        } catch (err) {
          return {
            errors: [{ text: err.message }],
          };
        }
      });

      build.onEnd((result) => {
        if (result.errors.length > 0) {
          console.error(`Build failed with ${result.errors.length} error(s):`);
          for (const err of result.errors) {
            console.error(`  - ${err.text}`);
          }
          return;
        }
        const metaHeader = `${buildUserScriptMeta(version, {
          branch,
          dictHash: latestManifest.hash,
        }).trim()}\n\n`;
        const bundledBody = fs.readFileSync(OUTPUT_SCRIPT, 'utf8');
        fs.writeFileSync(OUTPUT_SCRIPT, `${metaHeader}${bundledBody}`, 'utf8');

        const scriptKb = (fs.statSync(OUTPUT_SCRIPT).size / 1024).toFixed(2);
        const dictKb = (fs.statSync(OUTPUT_DICT).size / 1024).toFixed(2);
        console.log(
          `Built v${version} [${branch}] -> script ${scriptKb} KB + dict ${dictKb} KB (hash ${latestManifest.hash}) | ${latestStats.moduleCount} JSON dicts, ${latestStats.entryCount} entries, ${latestStats.glossaryCount} glossary rules, ${latestStats.patternCount} regex patterns`,
        );
      });
    },
  };
}

function createBuildOptions(version, branch) {
  return {
    entryPoints: [path.join(SRC_DIR, 'main.js')],
    outfile: OUTPUT_SCRIPT,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    charset: 'utf8',
    minify: false,
    legalComments: 'none',
    define: {
      __DICT_BRANCH__: JSON.stringify(branch),
    },
    logLevel: 'silent',
    plugins: [createBuildPlugin(version, branch)],
  };
}

async function run() {
  const version = validateVersionSync();
  const branch = resolveBranchFromVersion(version);
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const options = createBuildOptions(version, branch);

  if (IS_WATCH) {
    const ctx = await esbuild.context(options);
    await ctx.watch();

    let debounceTimer = null;
    const triggerRebuild = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        ctx.rebuild().catch((err) => console.error(err.message || err));
      }, 100);
    };

    fs.watch(DICT_DATA_DIR, { persistent: false }, triggerRebuild);
    fs.watch(DICT_DIR, { persistent: false }, (_event, filename) => {
      if (filename === 'glossary.json') {
        triggerRebuild();
      }
    });

    console.log('Watching src/ and dictionaries for changes (Ctrl+C to stop)...');
    return;
  }

  const result = await esbuild.build(options);
  if (result.errors.length > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
