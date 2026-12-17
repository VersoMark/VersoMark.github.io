import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const version = String(process.argv[2] || packageJson.version || '').trim();
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error(`Invalid version "${version}", expected MAJOR.MINOR.PATCH or MAJOR.MINOR.PATCH-prerelease`);
}

async function setJsonVersion(relativePath) {
  const file = path.join(root, relativePath);
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  data.version = version;
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

await setJsonVersion('desktop/package.json');
await setJsonVersion('desktop/src-tauri/tauri.conf.json');

const cargoFile = path.join(root, 'desktop/src-tauri/Cargo.toml');
const cargo = await fs.readFile(cargoFile, 'utf8');
const nextCargo = cargo.replace(/^version = ".*"$/m, `version = "${version}"`);
if (nextCargo === cargo && !cargo.includes(`version = "${version}"`)) {
  throw new Error('Could not update desktop/src-tauri/Cargo.toml version');
}
await fs.writeFile(cargoFile, nextCargo);

console.log(`Synchronized desktop version to ${version}`);
