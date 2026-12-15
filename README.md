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

如果浏览器支持文件夹选择（`webkitdirectory`，主流桌面 Chromium / Firefox / Safari 均支持），首页可点击 **选择文件夹**，递归导入文件夹中的 JPG / PNG / WebP / AVIF / HEIC 等图片；非图片文件会自动忽略。不支持该接口的移动端浏览器会隐藏这个入口。

## 安卓 APK 与自动发布

安卓版改由原生 WebView 工程直接构建 APK，不再需要先用 HTML to APK 工具打包。

- 安卓网页资源：`luokuan-android/`，根目录入口 `index.html`
- 原生 Android 工程：`android/`
- 应用名：**落•款**
- 最低系统：Android 10（API 29）

本地重新生成安卓网页资源：

```bash
npm run build:android-web
```

推送到 `main` 后，`.github/workflows/android-release.yml` 会执行完整流程：

1. `npm ci`
2. `npm run build:android-web`
3. 用 Gradle 构建签名的 release APK
4. 创建 GitHub Release 并上传 APK

Release 名称：`落•款 1.0.<运行编号>`  
APK 附件：`落•款-1.0.<运行编号>.apk`

导出文件会保存到手机的 `下载/落•款/` 目录。按系统返回键会先弹出“确定要退出？”确认框。

当前自动构建使用仓库内的调试签名密钥 `android/luokuan-debug.keystore`，用于保证连续版本可以覆盖安装。如果要上架应用商店，请替换为正式签名密钥，并改为通过 GitHub Secrets 注入。

## 隐私说明

所有图片均在浏览器本地进行处理，不会上传到服务器当中。

水印偏好保存在 localStorage；上传的照片、自定义 Logo、自定义字体与保存的预设都保存在本机浏览器的 IndexedDB 中，刷新页面后仍然可用。上传的照片可在照片列表中逐张移除，移除时会同步删除 IndexedDB 中对应的原图。
