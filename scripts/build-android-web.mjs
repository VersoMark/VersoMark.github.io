import { build } from 'vite';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildInfo } from './build-info.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'versomark-android');
const temp = path.join(root, '.android-web-build');

function fail(message) {
  throw new Error(message);
}

async function buildAndroidWeb() {
  await fs.rm(temp, { recursive: true, force: true });

  // Standard Vite application build: CSS is emitted as a real stylesheet and
  // linked in <head>, before the deferred module script runs.
  await build({
    configFile: false,
    root,
    base: './',
    logLevel: 'warn',
    define: {
      __WEB_BUILD_VERSION__: JSON.stringify(buildInfo.webVersion),
    },
    build: {
      outDir: temp,
      emptyOutDir: true,
      assetsInlineLimit: 0,
    },
  });

  const indexfile = path.join(temp, 'index.html');
  let html = await fs.readFile(indexfile, 'utf8');
  const androidSourceAssets = path.join(root, 'android', 'app', 'src', 'main', 'assets');
  const androidOwnedAssets = new Set(await fs.readdir(androidSourceAssets));

  // The native shell uses WebViewAssetLoader (a local https origin), so the
  // normal ES module entry is safe and no classic-script rewrite is needed.
  html = html.replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_match, src) =>
      `<script>window.__VERSOMARK_ANDROID__=true;document.documentElement.classList.add("android-app","webview-runtime");</script>\n    <script type="module" crossorigin src="${src}"></script>`,
  );

  // Keep the stylesheet before the application script in the head.
  const stylesheet = html.match(/<link rel="stylesheet"[^>]*>/);
  if (stylesheet) {
    html = html.replace(stylesheet[0], '');
    html = html.replace(
      /(<script>window\.__VERSOMARK_ANDROID__=true;)/,
      `${stylesheet[0]}\n    $1`,
    );
  }

  html = html.replace(
    /<link rel="icon"[^>]*>/,
    '<link rel="icon" type="image/png" href="./icon.png" />',
  );
  html = html.replace(/<title>.*?<\/title>/, '<title>VersoMark</title>');
  html = html.replace(
    /content="VersoMark — 纯前端照片与视频水印工坊。/g,
    'content="VersoMark — 纯前端照片与视频水印工坊。',
  );

  if (!html.includes('__VERSOMARK_ANDROID__')) fail('Android runtime flag was not injected.');

  await fs.writeFile(indexfile, html, 'utf8');

  const assetsDir = path.join(temp, 'assets');
  for (const name of await fs.readdir(assetsDir)) {
    if (/^(lake|forest)-/i.test(name)) {
      await fs.rm(path.join(assetsDir, name), { force: true });
    }
  }

  // The whole folder is generated output. Android-only icons live in
  // android/app/src/main/assets and are merged by Gradle at APK build time.
  await fs.rm(target, { recursive: true, force: true });
  await fs.mkdir(target, { recursive: true });
  await fs.rename(assetsDir, path.join(target, 'assets'));
  // Vite copies public files that are not imported from JS to the build root.
  // Preserve those (for example shutter.wav) alongside index.html so the
  // WebView can load them with the same relative URLs as the web build.
  for (const name of await fs.readdir(temp)) {
    if (name === 'index.html' || name === 'assets') continue;
    // Android's own asset directory is merged by Gradle after this generated
    // root. If the web build emits the same root filename (for example
    // icon.png from public/), skip it here so the APK does not contain two
    // copies of the same asset.
    if (androidOwnedAssets.has(name)) continue;
    const source = path.join(temp, name);
    const info = await fs.stat(source);
    if (info.isDirectory()) {
      await fs.cp(source, path.join(target, name), { recursive: true });
    } else {
      await fs.copyFile(source, path.join(target, name));
    }
  }
  await fs.rename(indexfile, path.join(target, 'index.html'));
  await fs.rm(temp, { recursive: true, force: true });

  console.log('Android web assets rebuilt in versomark-android/.');
}

buildAndroidWeb().catch((error) => {
  console.error(error);
  process.exit(1);
});
