# VersoMark — 本地照片与视频水印工坊

> 为每一帧，留下署名。

一款**纯前端**的照片与视频水印 Web App。

![VersoMark 网页端首页](docs/screenshots/landing.png)

![VersoMark 网页端工作台](docs/screenshots/workspace.png)

VersoMark 支持**自动 / 浅色 / 深色**三种主题，可在网页端 / 桌面端头部或 Android 首页的主题图标之间轮换切换。页面会显式声明 `color-scheme: only light` 并提供 `darkreader-lock`，同时 Android WebView 关闭算法反色；浅色与深色配色完全由 VersoMark 自己绘制，避免浏览器在深色模式下二次反色。

## 支持的格式

- 照片输入：JPG、PNG、WebP、AVIF、HEIC/HEIF（解码能力取决于浏览器）
- 视频输入：MP4、MOV、M4V
- 照片导出：JPG、PNG、WebP
- 视频导出：MP4: H.264 / H.256 (HEVC)

## 自定义水印
本项目有较为健全的自定义功能，可配置出无数种水印样式；预设支持 JSON 导入与导出，导入时可一次选择多个 JSON 文件，也支持在一个文件中包含多个预设。以下是内置的几种预设：

| 预设 | 图片 |
| --- | --- |
| 白场手记 | <img src="docs/presets/white-editorial.jpg" width="520" alt="白场手记"> |
| 墨夜画廊 | <img src="docs/presets/noir-gallery.jpg" width="520" alt="墨夜画廊"> |
| 胶片浮字 | <img src="docs/presets/film-overlay.jpg" width="520" alt="胶片浮字"> |
| 松墨侧签 | <img src="docs/presets/pine-side.jpg" width="520" alt="松墨侧签"> |
| 雾面方册 | <img src="docs/presets/fog-square.jpg" width="520" alt="雾面方册"> |
| 雾林双签 | <img src="docs/presets/forest-signature.jpg" width="520" alt="雾林双签"> |
| 色域画报 | <img src="docs/presets/accent-editorial.jpg" width="520" alt="色域画报"> |
| 双角浮印 | <img src="docs/presets/corner-overlay.jpg" width="520" alt="双角浮印"> |

## 快速开始

需要 Node.js 20.19+。

```bash
npm install
npm run dev        # http://localhost:5173
```

生产构建与本地预览：

```bash
npm run build      # 产物在 dist/
npm run preview    # http://localhost:4173
```

通过 `dist/` 可以直接部署到任意静态托管服务或子目录。

## Android、桌面版

### Android

| 首页 | 工作台 |
| --- | --- |
| <img src="docs/screenshots/landing-android.png" width="260" alt="Android 首页"> | <img src="docs/screenshots/workspace-android.png" width="260" alt="Android 工作台"> |

最低系统要求：Android 10（API 29）

本地生成安卓网页资源：

```bash
npm run build:android-web
```

构建完成后，可直接用 Android Studio 打开 `android/` 目录进行原生构建。

### 桌面版

| 首页 | 工作台 |
| --- | --- |
| ![桌面端首页](docs/screenshots/landing-desktop.png) | ![桌面端工作台](docs/screenshots/workspace-desktop.png) |

支持 Windows、macOS、Linux 的 x64 / arm64

本地构建需要 Rust 稳定版和对应平台的 Tauri 系统依赖：

```bash
npm run build
npm install --prefix desktop
npm --prefix desktop run icons
npm --prefix desktop run tauri -- build
```

## 隐私说明

本项目为纯前端项目，所有照片和视频均在浏览器本地处理，不会上传到服务器。为保证离线可用，可选择在 [Releases](https://github.com/VersoMark/VersoMark.github.io/releases/latest) 处下载APP端。
