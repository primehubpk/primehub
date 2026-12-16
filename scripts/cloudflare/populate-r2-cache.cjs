const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

const cacheRoot = path.resolve(process.env.OPEN_NEXT_CACHE_DIR || '.open-next/cache');
const bucket = process.env.PRIMEHUB_R2_CACHE_BUCKET || 'primehubmall-next-cache';
const prefix = String(process.env.NEXT_INC_CACHE_R2_PREFIX || 'incremental-cache').split('/').filter(Boolean).join('/');
const concurrency = Math.max(1, Math.min(8, Number(process.env.PRIMEHUB_R2_UPLOAD_CONCURRENCY || 4)));
const dryRun = process.argv.includes('--dry-run');
const wranglerEntry = path.resolve('node_modules/wrangler/bin/wrangler.js');

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(fullPath));
    else if (entry.isFile()) files.push(fullPath);
  }
  return files;
}

function describeCacheFile(file) {
  const relative = path.relative(cacheRoot, file).split(path.sep).join('/');
  let buildId;
  let key;
  let cacheType;

  if (relative.startsWith('__fetch/')) {
    const [, id, ...keyParts] = relative.split('/');
    buildId = id;
    key = '/' + keyParts.join('/');
    cacheType = 'fetch';
  } else if (relative.endsWith('.cache')) {
    const [id, ...keyParts] = relative.slice(0, -'.cache'.length).split('/');
    buildId = id;
    key = '/' + keyParts.join('/');
    cacheType = 'cache';
  } else {
    return null;
  }

  if (!buildId || key === '/') throw new Error('Invalid OpenNext cache path: ' + relative);
  const hash = createHash('sha256').update(key).digest('hex');
  return { file, buildId, cacheType, key: prefix + '/' + buildId + '/' + hash + '.' + cacheType };
}

function upload(asset) {
  return new Promise((resolve, reject) => {
    const args = [
      'r2', 'object', 'put', bucket + '/' + asset.key,
      '--file', asset.file,
      '--remote',
      '--force',
    ];
    const child = spawn(process.execPath, [wranglerEntry, ...args], {
      cwd: process.cwd(),
      env: process.env,
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.once('error', reject);
    child.once('close', code => {
      if (code === 0) resolve();
      else reject(new Error('Wrangler upload failed for ' + asset.key + ' (exit ' + code + '): ' + stderr.slice(-500)));
    });
  });
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  await fs.access(cacheRoot);
  await fs.access(wranglerEntry);
  const assets = (await walk(cacheRoot)).map(describeCacheFile).filter(Boolean);
  if (!assets.length) throw new Error('No OpenNext cache files found in ' + cacheRoot);
  const buildIds = [...new Set(assets.map(asset => asset.buildId))];
  if (buildIds.length !== 1) throw new Error('Expected one build ID in cache; found: ' + buildIds.join(', '));

  const buildIdPath = path.resolve('.next/BUILD_ID');
  try {
    const localBuildId = (await fs.readFile(buildIdPath, 'utf8')).trim();
    if (localBuildId !== buildIds[0]) {
      throw new Error('Cache build ID ' + buildIds[0] + ' does not match .next/BUILD_ID ' + localBuildId);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  console.log('OpenNext R2 cache: ' + assets.length + ' objects; build ' + buildIds[0] + '; bucket ' + bucket + '; prefix ' + prefix + '; concurrency ' + concurrency);
  if (dryRun) {
    for (const asset of assets.slice(0, 10)) console.log('DRY-RUN ' + asset.key + ' <= ' + path.relative(process.cwd(), asset.file));
    if (assets.length > 10) console.log('... ' + (assets.length - 10) + ' more objects');
    return;
  }

  let nextIndex = 0;
  let completed = 0;
  const failures = [];
  async function worker() {
    while (nextIndex < assets.length) {
      const asset = assets[nextIndex++];
      console.log('Uploading: ' + asset.key);
      let error;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await upload(asset);
          completed++;
          console.log('Uploaded ' + completed + '/' + assets.length + ': ' + asset.key);
          error = null;
          break;
        } catch (caught) {
          error = caught;
          if (attempt < 3) await delay(500 * attempt);
        }
      }
      if (error) failures.push(error.message);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, assets.length) }, worker));
  if (failures.length) {
    throw new Error(failures.length + ' of ' + assets.length + ' cache uploads failed:\n' + failures.join('\n'));
  }
  console.log('Successfully uploaded all ' + completed + ' OpenNext cache objects.');
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
