import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [platform, arch, target] = process.argv.slice(2);
const rootPackage = JSON.parse(
  await fs.readFile(path.join(root, '..', 'package.json'), 'utf8'),
);
const version = process.env.APP_VERSION || rootPackage.version || '1.0.0';
const labels = { linux: 'Linux', win: 'Windows', mac: 'macOS' };
const extensions = { linux: '.AppImage', win: '.exe', mac: '.dmg' };
// Tauri/linuxdeploy and NSIS leave their own executable tools next to the
// generated bundle. Never mistake the packaging tool for the application.
const toolNames = /(linuxdeploy|appimagetool|app-builder|makensis|rcedit|signtool)/i;

function fail(message) {
  throw new Error(message);
}

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

async function main() {
  const label = labels[platform];
  const extension = extensions[platform];
  if (!label || !extension) fail('Unknown desktop platform.');
  if (!target) fail('Missing Rust target.');

  const targetBase = path.join(root, 'src-tauri', 'target');
  const bundleCandidates = [
    path.join(targetBase, target, 'release', 'bundle'),
    path.join(targetBase, 'release', 'bundle'),
  ];
  let candidates = [];
  for (const bundleRoot of bundleCandidates) {
    try {
      const found = (await walk(bundleRoot))
        .filter((file) => file.toLowerCase().endsWith(extension.toLowerCase()))
        .filter((file) => !toolNames.test(path.basename(file)))
        .sort();
      if (found.length) {
        candidates = found;
        break;
      }
    } catch {
      // Try the next possible bundle location.
    }
  }
  if (!candidates.length) fail(`No ${extension} artifact found for ${target}.`);

  const namedCandidates = candidates.filter((file) => {
    const basename = path.basename(file);
    return basename.includes('VersoMark') || /versomark/i.test(basename);
  });
  const pool = namedCandidates.length ? namedCandidates : candidates;
  const preferred =
    platform === 'win'
      ? pool.find((file) => /setup/i.test(path.basename(file))) || pool[0]
      : pool[0];

  const destinationDir = path.join(root, 'release');
  await fs.mkdir(destinationDir, { recursive: true });
  const destination = path.join(
    destinationDir,
    `VersoMark-${version}-${label}-${arch}${extension}`,
  );
  await fs.copyFile(preferred, destination);
  console.log(destination);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
