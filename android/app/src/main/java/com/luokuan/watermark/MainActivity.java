package com.luokuan.watermark;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.documentfile.provider.DocumentFile;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class MainActivity extends Activity {
    private static final int REQUEST_FILE_CHOOSER = 1001;
    private static final int REQUEST_FOLDER_CHOOSER = 1002;
    private static final int REQUEST_EXPORT_FOLDER = 1003;

    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;
    private final Map<String, Uri> folderFiles = new ConcurrentHashMap<>();
    private volatile Uri exportTreeUri;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(243, 238, 228));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .addPathHandler("/folder/", new FolderPathHandler())
                .build();
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view,
                    WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> callback,
                    WebChromeClient.FileChooserParams params) {
                if (fileChooserCallback != null) {
                    fileChooserCallback.onReceiveValue(null);
                }
                fileChooserCallback = callback;

                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.setType("*/*");

                boolean multiple = params != null
                        && params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE;
                if (multiple) {
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }

                try {
                    startActivityForResult(intent, REQUEST_FILE_CHOOSER);
                    return true;
                } catch (Exception error) {
                    fileChooserCallback = null;
                    callback.onReceiveValue(null);
                    Toast.makeText(
                            MainActivity.this,
                            "无法打开文件选择器",
                            Toast.LENGTH_SHORT
                    ).show();
                    return false;
                }
            }
        });

        webView.addJavascriptInterface(new AndroidBridge(), "LuokuanAndroid");
        setContentView(webView);
        webView.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQUEST_EXPORT_FOLDER) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                Uri treeUri = data.getData();
                int takeFlags = data.getFlags()
                        & (Intent.FLAG_GRANT_READ_URI_PERMISSION
                        | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                if (takeFlags != 0) {
                    try {
                        getContentResolver().takePersistableUriPermission(treeUri, takeFlags);
                    } catch (Exception ignored) {
                        // The session permission is still enough for this export.
                    }
                }
                exportTreeUri = treeUri;
                sendExportFolderResult("folder");
            } else {
                exportTreeUri = null;
                sendExportFolderResult("cancelled");
            }
            return;
        }
        if (requestCode == REQUEST_FOLDER_CHOOSER) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                Uri treeUri = data.getData();
                int takeFlags = data.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION;
                if (takeFlags != 0) {
                    try {
                        getContentResolver().takePersistableUriPermission(treeUri, takeFlags);
                    } catch (Exception ignored) {
                        // The session permission is still enough for this import.
                    }
                }
                importFolder(treeUri);
            }
            return;
        }
        if (requestCode != REQUEST_FILE_CHOOSER) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        if (fileChooserCallback == null) return;

        Uri[] results = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                results = new Uri[clip.getItemCount()];
                for (int index = 0; index < clip.getItemCount(); index += 1) {
                    results[index] = clip.getItemAt(index).getUri();
                }
            } else if (data.getData() != null) {
                results = new Uri[] { data.getData() };
            }
        }

        fileChooserCallback.onReceiveValue(results);
        fileChooserCallback = null;
    }

    private void importFolder(Uri treeUri) {
        new Thread(() -> {
            List<FolderFile> files = new ArrayList<>();
            try {
                DocumentFile root = DocumentFile.fromTreeUri(MainActivity.this, treeUri);
                if (root != null) {
                    collectFolderFiles(root, "", files, 0);
                }
            } catch (Exception ignored) {
                files.clear();
            }

            folderFiles.clear();
            JSONArray payload = new JSONArray();
            int index = 0;
            for (FolderFile file : files) {
                String key = String.valueOf(index++);
                folderFiles.put(key, file.uri);
                try {
                    JSONObject item = new JSONObject();
                    item.put("name", file.name);
                    item.put("path", file.path);
                    item.put("mime", file.mime);
                    item.put(
                            "url",
                            "https://appassets.androidplatform.net/folder/" + key
                    );
                    payload.put(item);
                } catch (Exception ignored) {
                    // Skip malformed entries.
                }
            }

            final String json = payload.toString();
            runOnUiThread(() -> {
                if (webView == null) return;
                webView.evaluateJavascript(
                        "window.__luokuanAndroidFolderPicked && window.__luokuanAndroidFolderPicked("
                                + JSONObject.quote(json) + ")",
                        null
                );
            });
        }).start();
    }

    private void collectFolderFiles(
            DocumentFile directory,
            String prefix,
            List<FolderFile> files,
            int depth) {
        if (depth > 20) return;
        DocumentFile[] children;
        try {
            children = directory.listFiles();
        } catch (Exception error) {
            return;
        }
        if (children == null) return;

        for (DocumentFile child : children) {
            String name = child.getName();
            if (name == null || name.isEmpty() || name.startsWith(".")) continue;

            if (child.isDirectory()) {
                collectFolderFiles(child, prefix + name + "/", files, depth + 1);
                continue;
            }
            if (!child.isFile()) continue;

            String mime = child.getType();
            if (!isSupportedImage(name, mime)) continue;
            files.add(new FolderFile(
                    child.getUri(),
                    name,
                    prefix + name,
                    imageMime(name, mime)
            ));
        }
    }

    private boolean isSupportedImage(String name, String mime) {
        if (mime != null) {
            String lowerMime = mime.toLowerCase(Locale.ROOT);
            if (lowerMime.matches("image/(jpeg|png|webp|avif|heic|heif)")) {
                return true;
            }
        }
        return name.toLowerCase(Locale.ROOT)
                .matches(".*\\.(jpe?g|png|webp|avif|heic|heif)$");
    }

    private String imageMime(String name, String mime) {
        if (mime != null && mime.toLowerCase(Locale.ROOT).startsWith("image/")) {
            return mime.toLowerCase(Locale.ROOT);
        }
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".avif")) return "image/avif";
        if (lower.endsWith(".heic")) return "image/heic";
        if (lower.endsWith(".heif")) return "image/heif";
        return "image/jpeg";
    }

    private static class FolderFile {
        final Uri uri;
        final String name;
        final String path;
        final String mime;

        FolderFile(Uri uri, String name, String path, String mime) {
            this.uri = uri;
            this.name = name;
            this.path = path;
            this.mime = mime;
        }
    }

    private class FolderPathHandler implements WebViewAssetLoader.PathHandler {
        @Override
        public WebResourceResponse handle(String path) {
            String key = path == null ? "" : path;
            int query = key.indexOf('?');
            if (query >= 0) key = key.substring(0, query);
            Uri uri = folderFiles.get(key);
            if (uri == null) return null;
            try {
                InputStream input = getContentResolver().openInputStream(uri);
                if (input == null) return null;
                String mime = getContentResolver().getType(uri);
                return new WebResourceResponse(
                        mime == null ? "application/octet-stream" : mime,
                        null,
                        input
                );
            } catch (Exception error) {
                return null;
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            showNativeExitDialog();
            return;
        }
        webView.evaluateJavascript(
                "(function(){ if (window.__luokuanRequestExit) { return window.__luokuanRequestExit() ? 1 : 2; } return 0; })()",
                value -> {
                    if ("0".equals(value) || "null".equals(value)) {
                        showNativeExitDialog();
                    } else if ("2".equals(value)) {
                        finish();
                    }
                }
        );
    }

    private void showNativeExitDialog() {
        new AlertDialog.Builder(this)
                .setTitle("确定要退出？")
                .setCancelable(false)
                .setPositiveButton("退出", (dialog, which) -> finish())
                .setNegativeButton("取消", null)
                .show();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("LuokuanAndroid");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void sendExportFolderResult(String result) {
        if (webView == null) return;
        webView.evaluateJavascript(
                "window.__luokuanAndroidExportFolderResult && window.__luokuanAndroidExportFolderResult("
                        + JSONObject.quote(result) + ")",
                null
        );
    }

    private boolean writeToExportTree(byte[] bytes, String name, String mime) {
        Uri treeUri = exportTreeUri;
        if (treeUri == null) return false;
        try {
            DocumentFile tree = DocumentFile.fromTreeUri(this, treeUri);
            if (tree == null || !tree.canWrite()) return false;
            DocumentFile file = tree.findFile(name);
            if (file == null) {
                file = tree.createFile(mime, name);
            }
            if (file == null || file.isDirectory()) return false;
            try (OutputStream stream = getContentResolver().openOutputStream(file.getUri(), "wt")) {
                if (stream == null) return false;
                stream.write(bytes);
                stream.flush();
            }
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    private boolean writeToDownloads(byte[] bytes, String name, String mime) {
        Uri inserted = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(
                    MediaStore.MediaColumns.RELATIVE_PATH,
                    Environment.DIRECTORY_DOWNLOADS + "/落•款"
            );
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            inserted = getContentResolver().insert(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                    values
            );
            if (inserted == null) throw new IOException("无法创建下载文件");
            try (OutputStream stream = getContentResolver().openOutputStream(inserted)) {
                if (stream == null) throw new IOException("无法打开输出文件");
                stream.write(bytes);
                stream.flush();
            }
            ContentValues finished = new ContentValues();
            finished.put(MediaStore.MediaColumns.IS_PENDING, 0);
            getContentResolver().update(inserted, finished, null, null);
            return true;
        } catch (Exception error) {
            if (inserted != null) {
                try {
                    getContentResolver().delete(inserted, null, null);
                } catch (Exception ignored) {
                    // Nothing more to clean up.
                }
            }
            return false;
        }
    }

    private class AndroidBridge {
        @JavascriptInterface
        public boolean saveFile(String filename, String mimeType, String base64Data) {
            if (filename == null || filename.trim().isEmpty() || base64Data == null) {
                return false;
            }
            String safeName = filename.replace('/', '_').replace('\\', '_');
            String mime = (mimeType == null || mimeType.trim().isEmpty())
                    ? "application/octet-stream"
                    : mimeType;
            byte[] bytes;
            try {
                bytes = Base64.decode(base64Data, Base64.DEFAULT);
            } catch (Exception error) {
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "保存失败",
                        Toast.LENGTH_SHORT
                ).show());
                return false;
            }

            boolean folderFailed = false;
            if (exportTreeUri != null) {
                if (writeToExportTree(bytes, safeName, mime)) {
                    runOnUiThread(() -> Toast.makeText(
                            MainActivity.this,
                            "已保存到所选文件夹/" + safeName,
                            Toast.LENGTH_SHORT
                    ).show());
                    return true;
                }
                exportTreeUri = null;
                folderFailed = true;
            }

            if (writeToDownloads(bytes, safeName, mime)) {
                final String message = folderFailed
                        ? "所选文件夹不可写，已保存到 下载/落•款/" + safeName
                        : "已保存到 下载/落•款/" + safeName;
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        message,
                        Toast.LENGTH_SHORT
                ).show());
                return true;
            }

            runOnUiThread(() -> Toast.makeText(
                    MainActivity.this,
                    "保存失败",
                    Toast.LENGTH_SHORT
            ).show());
            return false;
        }

        @JavascriptInterface
        public void chooseExportFolder() {
            runOnUiThread(() -> {
                exportTreeUri = null;
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    startActivityForResult(intent, REQUEST_EXPORT_FOLDER);
                } catch (Exception error) {
                    // The host does not provide a folder picker; the web layer
                    // will continue and saveFile() will use Downloads.
                    sendExportFolderResult("fallback");
                }
            });
        }

        @JavascriptInterface
        public void chooseFolder() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    startActivityForResult(intent, REQUEST_FOLDER_CHOOSER);
                } catch (Exception error) {
                    Toast.makeText(
                            MainActivity.this,
                            "无法打开文件夹选择器",
                            Toast.LENGTH_SHORT
                    ).show();
                }
            });
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (!"https://github.com/lk-wm/lk-wm.github.io".equals(url)) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception error) {
                    Toast.makeText(
                            MainActivity.this,
                            "无法打开外部浏览器",
                            Toast.LENGTH_SHORT
                    ).show();
                }
            });
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> MainActivity.this.finish());
        }
    }
}
