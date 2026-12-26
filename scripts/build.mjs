import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { USER_SCRIPT_META } from '../src/meta.js';
import { DICTIONARY_FILES, REGEX_PATTERNS } from '../src/dictionaries/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const DICT_DATA_DIR = path.join(SRC_DIR, 'dictionaries', 'data');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OUTPUT_FILE = path.join(DIST_DIR, 'google-ai-studio-zh-cn.user.js');

const IS_WATCH = process.argv.includes('--watch');

function validateVersionSync() {
  const pkgPath = path.join(ROOT_DIR, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const metaPath = path.join(SRC_DIR, 'meta.js');
  const metaRaw = fs.readFileSync(metaPath, 'utf8');
  const metaMatch = metaRaw.match(/\/\/\s*@version\s+([^\s]+)/);
  const metaVersion = metaMatch ? metaMatch[1].trim() : '';

  if (!metaVersion || metaVersion !== pkg.version) {
    throw new Error(
      `Version mismatch: package.json (${pkg.version}) !== src/meta.js (@version ${metaVersion})`,
    );
  }
  return pkg.version;
}

function validateDictionariesFromDisk() {
  const seen = new Map();
  const seenLower = new Map();
  const errors = [];
  let totalEntries = 0;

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

  for (const file of expectedFiles) {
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
      totalEntries += 1;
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

  for (const pattern of REGEX_PATTERNS) {
    if (!pattern.name || !(pattern.regex instanceof RegExp) || typeof pattern.replace !== 'function') {
      errors.push(`Invalid regex pattern entry: ${JSON.stringify(pattern?.name)}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Dictionary validation failed:\n- ${errors.join('\n- ')}`);
  }

  return {
    moduleCount: expectedFiles.length,
    totalEntries,
    patternCount: REGEX_PATTERNS.length,
  };
}

function createValidationPlugin() {
  let latestStats = null;
  let latestVersion = '';

  return {
    name: 'aistudio-zh-validate',
    setup(build) {
      build.onStart(() => {
        try {
          latestVersion = validateVersionSync();
          latestStats = validateDictionariesFromDisk();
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
        const sizeKb = (fs.statSync(OUTPUT_FILE).size / 1024).toFixed(2);
        console.log(
          `Built v${latestVersion} -> ${OUTPUT_FILE} (${sizeKb} KB) | ${latestStats.moduleCount} JSON dicts, ${latestStats.totalEntries} exact entries, ${latestStats.patternCount} regex patterns`,
        );
      });
    },
  };
}

function createBuildOptions() {
  return {
    entryPoints: [path.join(SRC_DIR, 'main.js')],
    outfile: OUTPUT_FILE,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    charset: 'utf8',
    minify: false,
    legalComments: 'none',
    banner: {
      js: `${USER_SCRIPT_META.trim()}\n`,
    },
    logLevel: 'silent',
    plugins: [createValidationPlugin()],
  };
}

async function run() {
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const options = createBuildOptions();

  if (IS_WATCH) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
    console.log('Watching src/ for changes (Ctrl+C to stop)...');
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
