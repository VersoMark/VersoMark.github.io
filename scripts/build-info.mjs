import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = String(packageJson.version || '').trim();

function readCommit() {
  const provided = String(
    process.env.GITHUB_SHA || process.env.VITE_BUILD_COMMIT || process.env.BUILD_COMMIT || '',
  ).trim();
  if (provided) return provided.slice(0, 6);
  try {
    const local = execFileSync('git', ['rev-parse', '--short=6', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return local.slice(0, 6);
  } catch {
    // Source archives and the local harness do not always include .git.
    return '';
  }
}

const commit = readCommit();
export const buildInfo = Object.freeze({
  version,
  commit,
  // The web build is always identified by its source revision when available.
  webVersion: commit ? `${version}-${commit}` : version,
});
