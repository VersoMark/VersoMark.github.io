# 落款 · 本地照片水印工坊

> 为每一帧，留下署名。

一款**纯前端**的照片水印 Web App。

![落款首页](docs/screenshots/landing.png)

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

## Android 与 桌面版

### Android
最低系统要求：Android 10。

本地重新生成安卓网页资源：

```bash
npm run build:android-web
```

### 桌面版
支持 Windows、macOS、Linux 及其 x64 / arm64 架构系统。

本地运行桌面版：

```bash
npm run build
npm ci --prefix desktop
npm start --prefix desktop
```

## 隐私说明

所有图片均在浏览器本地进行处理，不会上传到服务器当中。

水印偏好保存在 localStorage；上传的照片、自定义 Logo、自定义字体与保存的预设都保存在本机浏览器的 IndexedDB 中，刷新页面后仍然可用。上传的照片可在照片列表中逐张移除，移除时会同步删除 IndexedDB 中对应的原图。
