import { readFileSync } from 'node:fs';

const packageFile = new URL('../package.json', import.meta.url);
const packageJson = JSON.parse(readFileSync(packageFile, 'utf8'));
const version = String(packageJson.version || '').trim();
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
if (!match) {
  throw new Error(`package.json version must be MAJOR.MINOR.PATCH, got "${version}"`);
}
const versionCode =
  Number(match[1]) * 1_000_000 + Number(match[2]) * 1_000 + Number(match[3]);
if (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 2_100_000_000) {
  throw new Error(`package.json version produces an invalid Android versionCode: ${versionCode}`);
}
console.log(`version=${version}`);
console.log(`version_code=${versionCode}`);
