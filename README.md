# 落•款 - 本地照片与视频水印工坊

> 为每一帧，留下署名。

一款**纯前端**的照片与视频水印 Web App。照片读取 EXIF 并自动匹配相机品牌；视频沿用同一套版式与字体，导出时保留原声与旋转信息。

![落•款网页端首页](docs/screenshots/landing.png)

![落•款工作台（桌面模式）](docs/screenshots/workspace.png)

## 支持的格式

- 照片输入：JPG、PNG、WebP、AVIF、HEIC/HEIF（解码能力取决于浏览器）
- 视频输入：MP4、MOV、M4V
- 照片导出：JPG、PNG、WebP
- 视频导出：H.264 MP4；设备支持 HEVC 编码时可选择 H.265 / HEVC MP4；可复制的 AAC / Opus 音轨会保留到输出

## 视频导出

- 工作台只读取并预览视频首帧，不播放整段视频
- 视频处理基于 WebCodecs，需要新版 Chrome / Edge，或支持 WebCodecs 的系统 WebView
- 较大的视频采用流式读取与分块写入，不会把整个文件读入内存
- 导出时按源关键帧拆分视频，多个分段在独立 Worker 中并行解码、绘制和编码，最后按原顺序拼合；关键帧不足或设备不支持时自动回退
- 音轨编码不受支持时只导出画面，并在界面中给出提示
- 视频模式的导出设置显示编码器、目标分辨率和实际输出分辨率；实际尺寸按所选编码器和设备能力计算，H.265 仅在检测到设备支持 HEVC 编码时可选，不支持时自动改用 H.264 并提示
- 背景板开启“保持主图原尺寸”后，视频成品尺寸会随画布扩展而增大；超过设备 H.264 / H.265 编码上限时，会自动按设备支持的分辨率导出并提示

## 导出保活

- 开始导出图片或视频（单个或批量）后，会请求保持屏幕常亮：Web 端使用 Screen Wake Lock，Android 应用则通过 WebView 原生标志保持屏幕开启
- 导出结束、取消保存或页面卸载时释放；页面重新回到前台时会再次申请
- 手动锁屏、切换到其他应用或系统冻结页面时，浏览器 / 系统仍可能暂停导出；网页无法绕过该限制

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

Android 与桌面版复用同一套网页资源，照片与视频处理入口一致。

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

所有照片和视频均在浏览器本地处理，不会上传到服务器。

水印偏好保存在 localStorage；上传的照片、视频、自定义 Logo、自定义图案、自定义字体与保存的预设都保存在本机浏览器的 IndexedDB 中，刷新页面后仍然可用。上传的照片和视频可在素材列表中移除，移除时会同步删除 IndexedDB 中对应的原文件。
