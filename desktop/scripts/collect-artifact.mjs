import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [platform, arch, target] = process.argv.slice(2);
const labels = { linux: 'Linux', win: 'Windows', mac: 'macOS' };
const extensions = { linux: '.AppImage', win: '.exe', mac: '.dmg' };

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

  const preferred =
    platform === 'win'
      ? candidates.find((file) => /setup/i.test(path.basename(file))) || candidates[0]
      : candidates[0];

  const destinationDir = path.join(root, 'release');
  await fs.mkdir(destinationDir, { recursive: true });
  const destination = path.join(
    destinationDir,
    `落•款-${label}-${arch}${extension}`,
  );
  await fs.copyFile(preferred, destination);
  console.log(destination);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
