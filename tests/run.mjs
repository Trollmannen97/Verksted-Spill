import { build } from 'vite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const outDir = await mkdtemp(join(tmpdir(), 'verksted-tests-'));
try {
  await build({ configFile: false, logLevel: 'error', build: {
    ssr: resolve(process.argv[2] ?? 'tests/scenarios.mjs'), outDir,
    rolldownOptions: { output: { entryFileNames: 'scenarios.mjs' } },
  } });
  await import(pathToFileURL(join(outDir, 'scenarios.mjs')).href);
} finally { await rm(outDir, { recursive: true, force: true }); }
