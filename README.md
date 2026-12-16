# 落•款 - 本地照片与视频水印工坊

> 为每一帧，留下署名。

一款**纯前端**的照片与视频水印 Web App。

![落•款网页端首页](docs/screenshots/landing.png)

![落•款网页端工作台](docs/screenshots/workspace.png)

## 支持的格式

- 照片输入：JPG、PNG、WebP、AVIF、HEIC/HEIF（解码能力取决于浏览器）
- 视频输入：MP4、MOV、M4V
- 照片导出：JPG、PNG、WebP
- 视频导出：MP4: H.264 / H.256 (HEVC)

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

本项目为纯前端项目，所有照片和视频均在浏览器本地处理，不会上传到服务器。为保证离线可用，可选择在 [Releases](https://github.com/lk-wm/lk-wm.github.io/releases/latest) 处下载APP端。
