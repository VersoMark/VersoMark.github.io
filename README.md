# 落•款 - 本地照片水印工坊

> 为每一帧，留下署名。

一款**纯前端**的照片水印 Web App。

![落•款网页端首页](docs/screenshots/landing.png)

![落•款工作台（桌面模式）](docs/screenshots/workspace.png)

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

本地重新生成安卓网页资源：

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

所有图片均在浏览器本地进行处理，不会上传到服务器当中。

水印偏好保存在 localStorage；上传的照片、自定义 Logo、自定义字体与保存的预设都保存在本机浏览器的 IndexedDB 中，刷新页面后仍然可用。上传的照片可在照片列表中逐张移除，移除时会同步删除 IndexedDB 中对应的原图。
