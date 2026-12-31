package com.miragemind.versomark;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.content.UriPermission;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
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
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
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
    private static final String PREFERENCES_NAME = "versomark-native";
    private static final String EXPORT_FOLDER_KEY = "export_folder_uri";
    private static final String UI_THEME_KEY = "ui_theme_dark";
    private static final String UI_THEME_PREF_KEY = "ui_theme_preference";

    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;
    private volatile String mediaPickerMode = "";
    private final Map<String, Uri> folderFiles = new ConcurrentHashMap<>();
    private volatile Uri exportTreeUri;
    private File exportStreamTemp;
    private FileOutputStream exportStreamOutput;
    private String exportStreamName;
    private String exportStreamMime;
    private OutputStream directStreamOutput;
    private Uri directMediaUri;
    private DocumentFile directTreeFile;
    private String directStreamName;
    private String directStreamMime;
    private boolean directFolderTarget;

    private SharedPreferences nativePreferences() {
        return getSharedPreferences(PREFERENCES_NAME, MODE_PRIVATE);
    }

    private void rememberExportFolder(Uri treeUri) {
        nativePreferences()
                .edit()
                .putString(EXPORT_FOLDER_KEY, treeUri.toString())
                .apply();
    }

    private void forgetExportFolder() {
        nativePreferences().edit().remove(EXPORT_FOLDER_KEY).apply();
    }

    private Uri loadSavedExportFolder() {
        String raw = nativePreferences().getString(EXPORT_FOLDER_KEY, null);
        if (raw == null || raw.trim().isEmpty()) return null;
        try {
            Uri treeUri = Uri.parse(raw);
            boolean granted = false;
            for (UriPermission permission : getContentResolver().getPersistedUriPermissions()) {
                if (permission.isWritePermission() && treeUri.equals(permission.getUri())) {
                    granted = true;
                    break;
                }
            }
            if (!granted) {
                forgetExportFolder();
                return null;
            }
            DocumentFile tree = DocumentFile.fromTreeUri(this, treeUri);
            if (tree != null && tree.canWrite()) return treeUri;
        } catch (Exception ignored) {
            /* fall through and clear the unusable selection */
        }
        forgetExportFolder();
        return null;
    }

    private static String normalizeThemePreference(String preference) {
        if ("light".equals(preference) || "dark".equals(preference)) return preference;
        return "auto";
    }

    private boolean systemUiDark(Configuration configuration) {
        return (configuration.uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }

    private String themePreference() {
        String preference = nativePreferences().getString(UI_THEME_PREF_KEY, null);
        if (preference != null) return normalizeThemePreference(preference);
        if (nativePreferences().contains(UI_THEME_KEY)) {
            return nativePreferences().getBoolean(UI_THEME_KEY, false) ? "dark" : "light";
        }
        return "auto";
    }

    private boolean initialUiDark() {
        String preference = themePreference();
        if ("dark".equals(preference)) return true;
        if ("light".equals(preference)) return false;
        return systemUiDark(getResources().getConfiguration());
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        final boolean initialDark = initialUiDark();
        setTheme(initialDark ? R.style.AppTheme_Dark : R.style.AppTheme);
        super.onCreate(savedInstanceState);
        exportTreeUri = loadSavedExportFolder();

        webView = new WebView(this);
        // Keep the WebView and its canvas compositing explicitly on the
        // hardware rendering path. The manifest also declares hardware
        // acceleration; both avoid relying only on the platform default.
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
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
        // The page provides its own palette. Do not let WebView apply a second
        // darkening pass on top of the app's light/dark theme.
        try {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, false);
        } catch (Exception ignored) {
            /* Older WebView implementations may not expose this switch. */
        }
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

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                syncAutoThemeWithSystem();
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

                boolean multiple = params != null
                        && params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE;
                String requestedMode = mediaPickerMode;
                mediaPickerMode = "";
                Intent intent;
                if ("gallery".equals(requestedMode)) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        intent = new Intent(MediaStore.ACTION_PICK_IMAGES);
                        if (multiple) {
                            int limit = 100;
                            try {
                                limit = Math.min(limit, MediaStore.getPickImagesMaxLimit());
                            } catch (Exception ignored) {
                                /* Use the default selection limit. */
                            }
                            if (limit > 1) {
                                intent.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, limit);
                            }
                        }
                    } else {
                        intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("*/*");
                        intent.putExtra(
                                Intent.EXTRA_MIME_TYPES,
                                new String[] { "image/*", "video/*" }
                        );
                        if (multiple) {
                            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                        }
                    }
                } else {
                    intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    intent.setType("*/*");
                    if ("files".equals(requestedMode)) {
                        intent.putExtra(
                                Intent.EXTRA_MIME_TYPES,
                                new String[] { "image/*", "video/*" }
                        );
                    }
                    if (multiple) {
                        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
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

        webView.addJavascriptInterface(new AndroidBridge(), "VersoMarkAndroid");
        setContentView(webView);
        applyUiTheme(initialDark);
        webView.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    }

    private void applyUiTheme(boolean dark) {
        int background = Color.parseColor(dark ? "#0E1410" : "#F3EEE4");
        if (webView != null) webView.setBackgroundColor(background);
        Window window = getWindow();
        if (window == null) return;
        window.setStatusBarColor(Color.parseColor(dark ? "#0E1410" : "#F0F2E7"));
        window.setNavigationBarColor(Color.parseColor(dark ? "#0E1410" : "#F0F2E7"));
        View decor = window.getDecorView();
        int flags = decor.getSystemUiVisibility();
        if (dark) {
            flags &= ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        } else {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        decor.setSystemUiVisibility(flags);
    }

    private void syncAutoThemeWithSystem() {
        if (!"auto".equals(themePreference())) return;
        final boolean dark = systemUiDark(getResources().getConfiguration());
        applyUiTheme(dark);
        if (webView == null) return;
        String script = "(function(){if(typeof window.__versomarkApplySystemTheme==='function'){"
                + "window.__versomarkApplySystemTheme(" + (dark ? "true" : "false") + ");}})();";
        webView.evaluateJavascript(script, null);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        syncAutoThemeWithSystem();
    }

    @Override
    protected void onResume() {
        super.onResume();
        syncAutoThemeWithSystem();
        if (webView != null) {
            webView.evaluateJavascript(
                    "(function(){if(typeof window.__versomarkRefreshCanvas==='function'){"
                            + "window.__versomarkRefreshCanvas();}})();",
                    null);
        }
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
                rememberExportFolder(treeUri);
                sendExportFolderResult("folder");
            } else {
                // Keep the previous folder when the user cancels a reselect.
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
                        "window.__versomarkAndroidFolderPicked && window.__versomarkAndroidFolderPicked("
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
                "(function(){ if (window.__versomarkRequestExit) { return window.__versomarkRequestExit() ? 1 : 2; } return 0; })()",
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
            webView.setKeepScreenOn(false);
            webView.removeJavascriptInterface("VersoMarkAndroid");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void sendExportFolderResult(String result) {
        if (webView == null) return;
        webView.evaluateJavascript(
                "window.__versomarkAndroidExportFolderResult && window.__versomarkAndroidExportFolderResult("
                        + JSONObject.quote(result) + ")",
                null
        );
    }

    private DocumentFile findOrCreateExportFile(DocumentFile tree, String name, String mime) {
        if (tree == null) return null;
        try {
            DocumentFile existing = tree.findFile(name);
            if (existing != null) return existing.isDirectory() ? null : existing;
            // Some document providers reject application/json (or other
            // narrow MIME types) when creating a document, which previously
            // forced the export back into Downloads. Fall back to a generic
            // document type so the folder chosen by the user is still used.
            String[] candidates = {
                    mime,
                    "application/octet-stream",
                    "text/plain"
            };
            for (String candidate : candidates) {
                if (candidate == null || candidate.trim().isEmpty()) continue;
                DocumentFile created = tree.createFile(candidate, name);
                if (created != null && !created.isDirectory()) return created;
            }
        } catch (Exception error) {
            return null;
        }
        return null;
    }

    private OutputStream openExportFileStream(Uri uri) throws IOException {
        ContentResolver resolver = getContentResolver();
        String[] modes = {"wt", "w"};
        for (String mode : modes) {
            try {
                OutputStream stream = resolver.openOutputStream(uri, mode);
                if (stream != null) return stream;
            } catch (Exception ignored) {
                // Some document providers support only one truncate mode.
            }
        }
        return null;
    }

    private boolean writeToExportTree(byte[] bytes, String name, String mime) {
        Uri treeUri = exportTreeUri;
        if (treeUri == null) return false;
        try {
            DocumentFile tree = DocumentFile.fromTreeUri(this, treeUri);
            if (tree == null || !tree.canWrite()) return false;
            DocumentFile file = findOrCreateExportFile(tree, name, mime);
            if (file == null || file.isDirectory()) return false;
            try (OutputStream stream = openExportFileStream(file.getUri())) {
                if (stream == null) return false;
                stream.write(bytes);
                stream.flush();
            }
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    private Uri insertDownloadDocument(String name, String mime) throws IOException {
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(
                MediaStore.MediaColumns.RELATIVE_PATH,
                Environment.DIRECTORY_DOWNLOADS + "/VersoMark"
        );
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri inserted = getContentResolver().insert(
                MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                values
        );
        if (inserted == null) throw new IOException("无法创建下载文件");
        return inserted;
    }

    private boolean finalizeDownloadDocument(Uri uri) {
        if (uri == null) return false;
        try {
            ContentValues finished = new ContentValues();
            finished.put(MediaStore.MediaColumns.IS_PENDING, 0);
            return getContentResolver().update(uri, finished, null, null) > 0;
        } catch (Exception error) {
            return false;
        }
    }

    private void closeDirectStream() {
        if (directStreamOutput != null) {
            try {
                directStreamOutput.flush();
                directStreamOutput.close();
            } catch (Exception ignored) {
                // Cleanup still proceeds below.
            }
            directStreamOutput = null;
        }
    }

    private boolean closeDirectStreamChecked() {
        if (directStreamOutput == null) return false;
        try {
            directStreamOutput.flush();
            directStreamOutput.close();
            directStreamOutput = null;
            return true;
        } catch (Exception error) {
            try {
                directStreamOutput.close();
            } catch (Exception ignored) {
                // Nothing more to clean up.
            }
            directStreamOutput = null;
            return false;
        }
    }

    private void cleanupDirectTarget() {
        if (directTreeFile != null) {
            try {
                directTreeFile.delete();
            } catch (Exception ignored) {
                // Nothing more to clean up.
            }
            directTreeFile = null;
        }
        if (directMediaUri != null) {
            try {
                getContentResolver().delete(directMediaUri, null, null);
            } catch (Exception ignored) {
                // Nothing more to clean up.
            }
            directMediaUri = null;
        }
        directFolderTarget = false;
        directStreamName = null;
        directStreamMime = null;
    }

    private void abortDirectFileLocked() {
        closeDirectStream();
        cleanupDirectTarget();
    }

    private boolean writeToDownloads(byte[] bytes, String name, String mime) {
        Uri inserted = null;
        try {
            inserted = insertDownloadDocument(name, mime);
            try (OutputStream stream = getContentResolver().openOutputStream(inserted)) {
                if (stream == null) throw new IOException("无法打开输出文件");
                stream.write(bytes);
                stream.flush();
            }
            if (!finalizeDownloadDocument(inserted)) {
                getContentResolver().delete(inserted, null, null);
                return false;
            }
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

    private void copyStream(InputStream input, OutputStream output) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        int read;
        while ((read = input.read(buffer)) > 0) {
            output.write(buffer, 0, read);
        }
    }

    private boolean writeStreamToExportTree(File source, String name, String mime) {
        Uri treeUri = exportTreeUri;
        if (treeUri == null) return false;
        try {
            DocumentFile tree = DocumentFile.fromTreeUri(this, treeUri);
            if (tree == null || !tree.canWrite()) return false;
            DocumentFile file = findOrCreateExportFile(tree, name, mime);
            if (file == null || file.isDirectory()) return false;
            try (InputStream input = new FileInputStream(source);
                 OutputStream stream = openExportFileStream(file.getUri())) {
                if (stream == null) return false;
                copyStream(input, stream);
                stream.flush();
            }
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    private boolean writeStreamToDownloads(File source, String name, String mime) {
        Uri inserted = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(
                    MediaStore.MediaColumns.RELATIVE_PATH,
                    Environment.DIRECTORY_DOWNLOADS + "/VersoMark"
            );
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            inserted = getContentResolver().insert(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                    values
            );
            if (inserted == null) throw new IOException("无法创建下载文件");
            try (InputStream input = new FileInputStream(source);
                 OutputStream stream = getContentResolver().openOutputStream(inserted)) {
                if (stream == null) throw new IOException("无法打开输出文件");
                copyStream(input, stream);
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

    private void closeStreamOutput() {
        if (exportStreamOutput != null) {
            try {
                exportStreamOutput.flush();
                exportStreamOutput.close();
            } catch (Exception ignored) {
                // Nothing more to clean up.
            }
            exportStreamOutput = null;
        }
    }

    private void deleteStreamTemp() {
        closeStreamOutput();
        if (exportStreamTemp != null) {
            try {
                //noinspection ResultOfMethodCallIgnored
                exportStreamTemp.delete();
            } catch (Exception ignored) {
                // Nothing more to clean up.
            }
            exportStreamTemp = null;
        }
        exportStreamName = null;
        exportStreamMime = null;
    }

    private class AndroidBridge {
        @JavascriptInterface
        public String getVersionName() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                return info.versionName == null ? "" : info.versionName;
            } catch (Exception error) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean isSystemDark() {
            return systemUiDark(getResources().getConfiguration());
        }

        @JavascriptInterface
        public void setThemeState(final boolean dark, final String preference) {
            nativePreferences().edit()
                    .putBoolean(UI_THEME_KEY, dark)
                    .putString(UI_THEME_PREF_KEY, normalizeThemePreference(preference))
                    .apply();
            runOnUiThread(() -> applyUiTheme(dark));
        }

        @JavascriptInterface
        public void setUiTheme(final boolean dark) {
            nativePreferences().edit().putBoolean(UI_THEME_KEY, dark).apply();
            runOnUiThread(() -> applyUiTheme(dark));
        }

        @JavascriptInterface
        public void setExportActive(boolean active) {
            runOnUiThread(() -> {
                if (webView != null) webView.setKeepScreenOn(active);
            });
        }

        @JavascriptInterface
        public boolean beginDirectFile(String filename, String mimeType) {
            if (filename == null || filename.trim().isEmpty()) return false;
            synchronized (MainActivity.this) {
                abortDirectFileLocked();
                String safeName = filename.replace('/', '_').replace('\\', '_');
                String mime = (mimeType == null || mimeType.trim().isEmpty())
                        ? "application/octet-stream"
                        : mimeType;
                if (exportTreeUri != null) {
                    try {
                        DocumentFile tree = DocumentFile.fromTreeUri(MainActivity.this, exportTreeUri);
                        if (tree != null && tree.canWrite()) {
                            DocumentFile file = findOrCreateExportFile(tree, safeName, mime);
                            if (file != null && !file.isDirectory()) {
                                OutputStream stream = openExportFileStream(file.getUri());
                                if (stream != null) {
                                    directStreamOutput = stream;
                                    directTreeFile = file;
                                    directStreamName = safeName;
                                    directStreamMime = mime;
                                    directFolderTarget = true;
                                    return true;
                                }
                                file.delete();
                            }
                        }
                    } catch (Exception ignored) {
                        // Fall back to Downloads below.
                    }
                    exportTreeUri = null;
                    forgetExportFolder();
                }
                Uri inserted = null;
                try {
                    inserted = insertDownloadDocument(safeName, mime);
                    OutputStream stream = getContentResolver().openOutputStream(inserted);
                    if (stream == null) {
                        getContentResolver().delete(inserted, null, null);
                        return false;
                    }
                    directStreamOutput = stream;
                    directMediaUri = inserted;
                    directStreamName = safeName;
                    directStreamMime = mime;
                    directFolderTarget = false;
                    return true;
                } catch (Exception error) {
                    if (inserted != null) {
                        try {
                            getContentResolver().delete(inserted, null, null);
                        } catch (Exception ignored) {
                            // Nothing more to clean up.
                        }
                    }
                    abortDirectFileLocked();
                    return false;
                }
            }
        }

        @JavascriptInterface
        public boolean writeDirectChunk(String base64Data) {
            if (base64Data == null) return false;
            synchronized (MainActivity.this) {
                if (directStreamOutput == null) return false;
                try {
                    directStreamOutput.write(Base64.decode(base64Data, Base64.DEFAULT));
                    return true;
                } catch (Exception error) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public boolean finishDirectFile() {
            synchronized (MainActivity.this) {
                if (directStreamOutput == null) return false;
                if (!closeDirectStreamChecked()) {
                    cleanupDirectTarget();
                    return false;
                }
                boolean success;
                if (directFolderTarget) {
                    success = directTreeFile != null && directTreeFile.exists();
                } else {
                    success = finalizeDownloadDocument(directMediaUri);
                }
                if (!success) {
                    cleanupDirectTarget();
                    return false;
                }
                String name = directStreamName;
                boolean folder = directFolderTarget;
                directTreeFile = null;
                directMediaUri = null;
                directFolderTarget = false;
                directStreamName = null;
                directStreamMime = null;
                final String message = folder
                        ? "已保存到所选文件夹/" + name
                        : "已保存到 下载/VersoMark/" + name;
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        message,
                        Toast.LENGTH_SHORT
                ).show());
                return true;
            }
        }

        @JavascriptInterface
        public void abortDirectFile() {
            synchronized (MainActivity.this) {
                abortDirectFileLocked();
            }
        }

        @JavascriptInterface
        public boolean beginStreamFile(String filename, String mimeType) {
            if (filename == null || filename.trim().isEmpty()) return false;
            synchronized (MainActivity.this) {
                deleteStreamTemp();
                String safeName = filename.replace('/', '_').replace('\\', '_');
                String mime = (mimeType == null || mimeType.trim().isEmpty())
                        ? "application/octet-stream"
                        : mimeType;
                try {
                    exportStreamTemp = File.createTempFile("versomark-export-", ".tmp", getCacheDir());
                    exportStreamOutput = new FileOutputStream(exportStreamTemp);
                    exportStreamName = safeName;
                    exportStreamMime = mime;
                    return true;
                } catch (Exception error) {
                    deleteStreamTemp();
                    return false;
                }
            }
        }

        @JavascriptInterface
        public boolean writeStreamChunk(String base64Data) {
            if (base64Data == null) return false;
            synchronized (MainActivity.this) {
                if (exportStreamOutput == null) return false;
                try {
                    exportStreamOutput.write(Base64.decode(base64Data, Base64.DEFAULT));
                    return true;
                } catch (Exception error) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public boolean finishStreamFile() {
            synchronized (MainActivity.this) {
                if (exportStreamOutput == null || exportStreamTemp == null) return false;
                closeStreamOutput();
                File temp = exportStreamTemp;
                String name = exportStreamName;
                String mime = exportStreamMime;
                boolean folderFailed = false;
                boolean saved = false;
                if (exportTreeUri != null) {
                    if (writeStreamToExportTree(temp, name, mime)) {
                        saved = true;
                    } else {
                        exportTreeUri = null;
                        forgetExportFolder();
                        folderFailed = true;
                    }
                }
                if (!saved) {
                    saved = writeStreamToDownloads(temp, name, mime);
                }
                deleteStreamTemp();
                final boolean success = saved;
                final boolean folderFallback = folderFailed;
                runOnUiThread(() -> {
                    if (!success) {
                        Toast.makeText(MainActivity.this, "保存失败", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    String message = folderFallback
                            ? "所选文件夹不可写，已保存到 下载/VersoMark/" + name
                            : "已保存到 " + (folderFallback ? "下载/VersoMark/" : exportTreeUri != null ? "所选文件夹/" : "下载/VersoMark/") + name;
                    Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show();
                });
                return success;
            }
        }

        @JavascriptInterface
        public void abortStreamFile() {
            synchronized (MainActivity.this) {
                deleteStreamTemp();
            }
        }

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
                forgetExportFolder();
                folderFailed = true;
            }

            if (writeToDownloads(bytes, safeName, mime)) {
                final String message = folderFailed
                        ? "所选文件夹不可写，已保存到 下载/VersoMark/" + safeName
                        : "已保存到 下载/VersoMark/" + safeName;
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
        public boolean hasExportFolder() {
            Uri treeUri = exportTreeUri;
            if (treeUri == null) return false;
            try {
                DocumentFile tree = DocumentFile.fromTreeUri(MainActivity.this, treeUri);
                return tree != null && tree.canWrite();
            } catch (Exception error) {
                return false;
            }
        }

        @JavascriptInterface
        public void chooseExportFolder() {
            runOnUiThread(() -> {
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
        public void setMediaPickerMode(String mode) {
            mediaPickerMode = "gallery".equals(mode) || "files".equals(mode) ? mode : "";
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (url == null) {
                return;
            }
            Uri uri;
            try {
                uri = Uri.parse(url);
            } catch (Exception error) {
                return;
            }
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
                return;
            }
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                    startActivity(intent);
                } catch (Exception error) {
                    Toast.makeText(
                            MainActivity.this,
                            "无法打开外部链接",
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
