package com.miragemind.versomark;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.Log;
import android.util.LruCache;
import android.util.Size;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.animation.DecelerateInterpolator;
import android.widget.AbsListView;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.GridView;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * VersoMark's own media picker. It deliberately does not hand off to the
 * system photo picker or SAF picker for photos/videos: those paths can strip
 * metadata on some ROMs. Gallery mode reads MediaStore URIs directly; file
 * manager mode walks the primary external storage and returns FileProvider
 * URIs for the original files.
 */
public class MediaPickerActivity extends Activity {
    public static final String EXTRA_MODE = "mode";
    public static final String EXTRA_ALLOW_MULTIPLE = "allow_multiple";
    public static final String EXTRA_DARK = "dark";
    public static final String EXTRA_PICK_FOLDER = "pick_folder";
    public static final String EXTRA_SELECTED_DIR = "selected_dir";

    private static final String PREFS_NAME = "versomark-media-picker";
    private static final String PREF_LAST_DIR = "last_dir";
    private static final String PREF_GALLERY_SORT = "gallery_sort";
    private static final String PREF_FILES_SORT = "files_sort";
    private static final String PREF_PICKER_MODE = "picker_mode";
    private static final int REQUEST_GALLERY_PERMISSION = 4101;
    private static final int REQUEST_FILES_PERMISSION = 4102;
    private static final int REQUEST_ALL_FILES_SETTINGS = 4103;
    private static final String IMAGE_MODE = "gallery";
    private static final String FILE_MODE = "files";

    private static final String[] SUPPORTED_EXTENSIONS = {
            "jpg", "jpeg", "png", "webp", "avif", "heic", "heif", "mp4", "m4v", "mov"
    };
    private static final String[] SUPPORTED_MIME_TYPES = {
            "image/jpeg", "image/png", "image/webp", "image/avif",
            "image/heic", "image/heif", "video/mp4", "video/quicktime",
            "video/x-m4v"
    };

    private boolean dark;
    private boolean allowMultiple;
    private boolean pickFolder;
    private String mode = IMAGE_MODE;
    private boolean galleryPermissionAutoRequested = false;
    private boolean filesPermissionAutoRequested = false;

    private File storageRoot;
    private File currentDir;
    private int galleryGeneration = 0;
    private int directoryGeneration = 0;
    private String selectedAlbumId = null;
    private String selectedAlbumName = null;
    private String gallerySort = "date_desc";
    private String filesSort = "name_asc";

    private final List<MediaEntry> galleryEntries = new ArrayList<>();
    private final List<AlbumEntry> albums = new ArrayList<>();
    private final List<PickerItem> items = new ArrayList<>();
    private final LinkedHashMap<String, PickerItem> selected = new LinkedHashMap<>();

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private ExecutorService queryExecutor;
    private ExecutorService thumbnailExecutor;
    private LruCache<String, Bitmap> thumbnailCache;

    private int colorBg;
    private int colorSurface;
    private int colorText;
    private int colorMuted;
    private int colorLine;
    private int colorAccent;
    private int colorOnAccent;

    private GridView gridView;
    private PickerAdapter adapter;
    private FrameLayout topBar;
    private LinearLayout rightActions;
    private LinearLayout titleGroup;
    private TextView titleView;
    private TextView subtitleView;
    private String fullTitleText = "";
    private String fullSubtitleText = "";
    private ImageView albumArrow;
    private boolean titleTransitioning = false;
    private int titleTransitionGeneration = 0;
    private String titleContentMode = null;
    private TextView emptyView;
    private TextView selectionCount;
    private ImageButton backButton;
    private ImageButton sortButton;
    private ImageButton modeToggleButton;
    private FrameLayout albumOverlay;
    private LinearLayout albumPanel;
    private ListView albumListView;
    private AlbumMenuAdapter albumMenuAdapter;
    private final List<AlbumMenuItem> albumMenuItems = new ArrayList<>();
    private FrameLayout sortOverlay;
    private LinearLayout sortPanel;
    private LinearLayout sortOptions;
    private Button doneButton;
    private FrameLayout rootView;
    private LinearLayout permissionPanel;
    private TextView permissionText;
    private Button permissionButton;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        dark = getIntent().getBooleanExtra(EXTRA_DARK, false);
        allowMultiple = getIntent().getBooleanExtra(EXTRA_ALLOW_MULTIPLE, true);
        pickFolder = getIntent().getBooleanExtra(EXTRA_PICK_FOLDER, false);
        String requestedMode = getIntent().getStringExtra(EXTRA_MODE);

        setTheme(dark ? R.style.AppTheme_Dark : R.style.AppTheme);
        super.onCreate(savedInstanceState);
        if (pickFolder) {
            mode = FILE_MODE;
        } else if (FILE_MODE.equals(requestedMode) || IMAGE_MODE.equals(requestedMode)) {
            mode = requestedMode;
            rememberPickerMode();
        } else {
            String savedMode = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                    .getString(PREF_PICKER_MODE, IMAGE_MODE);
            mode = FILE_MODE.equals(savedMode) ? FILE_MODE : IMAGE_MODE;
        }
        initColors();
        initStorage();
        loadSortPreferences();
        initCaches();
        setContentView(buildUi());
        applySystemBars();
        updateHeader();
        if (FILE_MODE.equals(mode)) {
            ensureFilesAccess();
        } else {
            ensureGalleryAccess();
        }
    }

    private void initColors() {
        colorBg = Color.parseColor(dark ? "#0E1410" : "#F0F2E7");
        colorSurface = Color.parseColor(dark ? "#151D18" : "#FBFDF8");
        colorText = Color.parseColor(dark ? "#E8EFE3" : "#1F2820");
        colorMuted = Color.parseColor(dark ? "#8D9A8B" : "#6F7A6E");
        colorLine = Color.parseColor(dark ? "#29342B" : "#D8DED2");
        colorAccent = Color.parseColor(dark ? "#92C29F" : "#2F5B42");
        colorOnAccent = Color.parseColor(dark ? "#07110B" : "#F7FAF2");
    }

    private void initStorage() {
        File external = Environment.getExternalStorageDirectory();
        try {
            storageRoot = new File(external.getCanonicalPath());
        } catch (Exception error) {
            storageRoot = external;
        }
        currentDir = lastDirectory();
    }

    private void loadSortPreferences() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        gallerySort = prefs.getString(PREF_GALLERY_SORT, "date_desc");
        filesSort = prefs.getString(PREF_FILES_SORT, "name_asc");
    }

    private void rememberPickerMode() {
        if (pickFolder) return;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(PREF_PICKER_MODE, mode)
                .apply();
    }

    private void initCaches() {
        int maxMemoryKb = (int) (Runtime.getRuntime().maxMemory() / 1024);
        int cacheKb = Math.max(8 * 1024, maxMemoryKb / 8);
        thumbnailCache = new LruCache<String, Bitmap>(cacheKb) {
            @Override
            protected int sizeOf(String key, Bitmap bitmap) {
                return Math.max(1, bitmap.getByteCount() / 1024);
            }
        };
        queryExecutor = Executors.newSingleThreadExecutor();
        thumbnailExecutor = Executors.newFixedThreadPool(4);
    }

    private void applySystemBars() {
        Window window = getWindow();
        if (window == null) return;
        window.setStatusBarColor(colorBg);
        window.setNavigationBarColor(colorBg);
        View decor = window.getDecorView();
        int flags = decor.getSystemUiVisibility();
        if (dark) {
            flags &= ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        } else {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        decor.setSystemUiVisibility(flags);
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable rounded(int fillColor, int strokeColor, float radiusDp) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(fillColor);
        if (strokeColor != 0) {
            drawable.setStroke(dp(1), strokeColor);
        }
        drawable.setCornerRadius(dp(radiusDp));
        return drawable;
    }

    private GradientDrawable roundedBottom(int fillColor, float radiusDp) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(fillColor);
        float radius = dp(radiusDp);
        drawable.setCornerRadii(new float[] {
                0, 0, 0, 0,
                radius, radius, radius, radius
        });
        return drawable;
    }

    private View buildUi() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(colorBg);
        rootView = root;

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        column.addView(buildTopBar());

        FrameLayout content = new FrameLayout(this);
        content.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
        ));

        gridView = new GridView(this);
        gridView.setNumColumns(3);
        gridView.setStretchMode(GridView.STRETCH_COLUMN_WIDTH);
        gridView.setHorizontalSpacing(dp(2));
        gridView.setVerticalSpacing(dp(2));
        gridView.setPadding(dp(4), dp(2), dp(4), dp(2));
        gridView.setClipToPadding(false);
        gridView.setBackgroundColor(colorBg);
        gridView.setSelector(new ColorDrawable(Color.TRANSPARENT));
        adapter = new PickerAdapter();
        gridView.setAdapter(adapter);
        gridView.setOnItemClickListener((parent, view, position, id) -> handleItemClick(position));
        content.addView(gridView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        emptyView = new TextView(this);
        emptyView.setTextColor(colorMuted);
        emptyView.setTextSize(13);
        emptyView.setGravity(Gravity.CENTER);
        emptyView.setPadding(dp(26), dp(26), dp(26), dp(26));
        emptyView.setVisibility(View.GONE);
        content.addView(emptyView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        content.addView(buildPermissionPanel(), new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        column.addView(content);
        column.addView(buildBottomBar());
        root.addView(column);
        root.addView(buildAlbumOverlay(), new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        root.addView(buildSortOverlay(), new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        return root;
    }

    private View buildSortOverlay() {
        sortOverlay = new FrameLayout(this);
        sortOverlay.setBackgroundColor(Color.parseColor("#99000000"));
        sortOverlay.setClickable(true);
        sortOverlay.setVisibility(View.GONE);
        sortOverlay.setOnClickListener(view -> hideSortMenu());

        sortPanel = new LinearLayout(this);
        sortPanel.setOrientation(LinearLayout.VERTICAL);
        sortPanel.setBackground(rounded(colorSurface, colorLine, 18f));
        sortPanel.setPadding(dp(18), dp(15), dp(18), dp(13));
        sortPanel.setClickable(true);
        sortPanel.setOnClickListener(view -> {
            /* Consume taps so they do not dismiss the panel. */
        });
        FrameLayout.LayoutParams panelParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
        );
        panelParams.setMargins(dp(12), 0, dp(12), dp(12));

        TextView title = new TextView(this);
        title.setText("排序方式");
        title.setTextColor(colorText);
        title.setTextSize(15);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setPadding(dp(2), 0, dp(2), dp(6));
        sortPanel.addView(title);

        sortOptions = new LinearLayout(this);
        sortOptions.setOrientation(LinearLayout.VERTICAL);
        sortPanel.addView(sortOptions, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        TextView cancel = new TextView(this);
        cancel.setText("取消");
        cancel.setTextColor(colorMuted);
        cancel.setTextSize(13);
        cancel.setGravity(Gravity.CENTER);
        cancel.setPadding(0, dp(13), 0, dp(5));
        cancel.setOnClickListener(view -> hideSortMenu());
        sortPanel.addView(cancel, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        sortOverlay.addView(sortPanel, panelParams);
        return sortOverlay;
    }

    private void addSortOption(String id, String label, String current) {
        boolean active = id.equals(current);
        TextView row = new TextView(this);
        row.setText((active ? "✓  " : "") + label);
        row.setTextColor(active ? colorAccent : colorText);
        row.setTextSize(14);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(4), dp(13), dp(4), dp(13));
        row.setOnClickListener(view -> chooseSort(id));
        sortOptions.addView(row, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));
    }

    private void populateSortOptions() {
        if (sortOptions == null) return;
        sortOptions.removeAllViews();
        if (IMAGE_MODE.equals(mode)) {
            addSortOption("date_desc", "时间：新 → 旧", gallerySort);
            addSortOption("date_asc", "时间：旧 → 新", gallerySort);
            addSortOption("name_asc", "名称：A → Z", gallerySort);
            addSortOption("name_desc", "名称：Z → A", gallerySort);
        } else {
            addSortOption("name_asc", "名称：A → Z", filesSort);
            addSortOption("name_desc", "名称：Z → A", filesSort);
            addSortOption("mtime_desc", "修改时间：新 → 旧", filesSort);
            addSortOption("mtime_asc", "修改时间：旧 → 新", filesSort);
        }
    }

    private void showSortMenu() {
        if (sortOverlay == null || sortOverlay.getVisibility() == View.VISIBLE) return;
        if (albumOverlay != null && albumOverlay.getVisibility() == View.VISIBLE) {
            hideAlbumMenu();
        }
        populateSortOptions();
        sortOverlay.animate().cancel();
        sortPanel.animate().cancel();
        sortOverlay.setVisibility(View.VISIBLE);
        sortOverlay.setAlpha(0f);
        sortPanel.setTranslationY(dp(24));
        sortOverlay.animate().alpha(1f).setDuration(180).start();
        sortPanel.animate()
                .translationY(0f)
                .setDuration(200)
                .setInterpolator(new DecelerateInterpolator())
                .start();
    }

    private void hideSortMenu() {
        if (sortOverlay == null || sortOverlay.getVisibility() != View.VISIBLE) return;
        sortOverlay.animate().cancel();
        sortPanel.animate().cancel();
        sortPanel.animate()
                .translationY(dp(24))
                .setDuration(150)
                .start();
        sortOverlay.animate()
                .alpha(0f)
                .setDuration(150)
                .withEndAction(() -> {
                    sortOverlay.setVisibility(View.GONE);
                    sortOverlay.setAlpha(1f);
                    sortPanel.setTranslationY(0f);
                })
                .start();
    }

    private void chooseSort(String sortId) {
        if (IMAGE_MODE.equals(mode)) {
            gallerySort = sortId;
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(PREF_GALLERY_SORT, gallerySort)
                    .apply();
            hideSortMenu();
            applyGalleryFilter();
        } else {
            filesSort = sortId;
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(PREF_FILES_SORT, filesSort)
                    .apply();
            hideSortMenu();
            sortFileItems(items);
            adapter.notifyDataSetChanged();
            animateGridIn();
        }
    }

    private ImageButton createTopIconButton(int iconRes, String description) {
        ImageButton button = new ImageButton(this);
        button.setImageResource(iconRes);
        button.setColorFilter(colorText);
        button.setBackground(rounded(colorSurface, colorLine, 9f));
        button.setPadding(dp(8), dp(8), dp(8), dp(8));
        button.setScaleType(ImageView.ScaleType.CENTER);
        button.setContentDescription(description);
        return button;
    }

    private View buildTopBar() {
        topBar = new FrameLayout(this);
        topBar.setBackgroundColor(colorBg);
        topBar.setPadding(0, dp(6), 0, dp(6));

        titleGroup = new LinearLayout(this);
        titleGroup.setOrientation(LinearLayout.VERTICAL);
        titleGroup.setGravity(Gravity.START);
        titleGroup.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.START | Gravity.CENTER_VERTICAL
        ));
        titleGroup.setClickable(true);
        titleGroup.setFocusable(true);
        titleGroup.setContentDescription("选择图库相册");
        titleGroup.setOnClickListener(view -> toggleAlbumMenu());

        titleView = new TextView(this);
        titleView.setTextColor(colorText);
        titleView.setTextSize(17);
        titleView.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        titleView.setSingleLine(true);
        titleGroup.addView(titleView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        subtitleView = new TextView(this);
        subtitleView.setTextColor(colorMuted);
        subtitleView.setTextSize(10.5f);
        subtitleView.setSingleLine(true);
        subtitleView.setGravity(Gravity.CENTER_HORIZONTAL);
        titleGroup.addView(subtitleView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));
        topBar.addView(titleGroup);

        albumArrow = new ImageView(this);
        albumArrow.setImageResource(R.drawable.ic_picker_arrow_down);
        albumArrow.setColorFilter(colorMuted);
        albumArrow.setAlpha(IMAGE_MODE.equals(mode) ? 1f : 0f);
        albumArrow.setContentDescription("选择图库");
        FrameLayout.LayoutParams arrowParams = new FrameLayout.LayoutParams(
                dp(18),
                dp(18),
                Gravity.START | Gravity.TOP
        );
        albumArrow.setLayoutParams(arrowParams);
        albumArrow.setOnClickListener(view -> toggleAlbumMenu());
        topBar.addView(albumArrow);

        backButton = new ImageButton(this);
        backButton.setImageResource(R.drawable.ic_picker_back);
        backButton.setColorFilter(colorText);
        backButton.setBackgroundColor(Color.TRANSPARENT);
        backButton.setContentDescription("关闭");
        FrameLayout.LayoutParams backParams = new FrameLayout.LayoutParams(
                dp(42),
                dp(42),
                Gravity.START | Gravity.CENTER_VERTICAL
        );
        backParams.leftMargin = dp(8);
        backButton.setLayoutParams(backParams);
        backButton.setOnClickListener(view -> handleBack());
        topBar.addView(backButton);

        LinearLayout rightGroup = new LinearLayout(this);
        rightGroup.setOrientation(LinearLayout.HORIZONTAL);
        rightGroup.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
        FrameLayout.LayoutParams rightParams = new FrameLayout.LayoutParams(
                dp(86),
                dp(42),
                Gravity.END | Gravity.CENTER_VERTICAL
        );
        rightParams.rightMargin = dp(8);
        rightGroup.setLayoutParams(rightParams);

        sortButton = createTopIconButton(R.drawable.ic_picker_sort, "排序");
        LinearLayout.LayoutParams sortParams = new LinearLayout.LayoutParams(dp(40), dp(40));
        sortParams.setMargins(0, 0, dp(6), 0);
        sortButton.setLayoutParams(sortParams);
        sortButton.setOnClickListener(view -> showSortMenu());
        rightGroup.addView(sortButton);

        modeToggleButton = createTopIconButton(R.drawable.ic_picker_folder, "文件管理器");
        modeToggleButton.setLayoutParams(new LinearLayout.LayoutParams(dp(40), dp(40)));
        modeToggleButton.setOnClickListener(view -> switchMode());
        rightGroup.addView(modeToggleButton);
        topBar.addView(rightGroup);
        rightActions = rightGroup;

        topBar.addOnLayoutChangeListener((
                view,
                left,
                top,
                right,
                bottom,
                oldLeft,
                oldTop,
                oldRight,
                oldBottom
        ) -> {
            if (!titleTransitioning) {
                refreshTitleText();
                positionTitleImmediate();
            }
            positionAlbumArrow();
        });
        titleGroup.addOnLayoutChangeListener((
                view,
                left,
                top,
                right,
                bottom,
                oldLeft,
                oldTop,
                oldRight,
                oldBottom
        ) -> {
            if (!titleTransitioning) positionTitleImmediate();
            positionAlbumArrow();
        });
        titleView.addOnLayoutChangeListener((
                view,
                left,
                top,
                right,
                bottom,
                oldLeft,
                oldTop,
                oldRight,
                oldBottom
        ) -> positionAlbumArrow());
        albumArrow.addOnLayoutChangeListener((
                view,
                left,
                top,
                right,
                bottom,
                oldLeft,
                oldTop,
                oldRight,
                oldBottom
        ) -> positionAlbumArrow());

        return topBar;
    }

    private int topBarWidth() {
        if (topBar != null && topBar.getWidth() > 0) return topBar.getWidth();
        return getResources().getDisplayMetrics().widthPixels;
    }

    private float titleLeftX() {
        if (backButton != null && backButton.getWidth() > 0) {
            return backButton.getRight() + dp(4);
        }
        return dp(54);
    }

    private float rightLimitX() {
        if (rightActions != null && rightActions.getWidth() > 0) {
            return rightActions.getLeft();
        }
        return topBarWidth() - dp(94);
    }

    private float titleAvailableWidth() {
        int barWidth = topBarWidth();
        float leftLimit = titleLeftX();
        float rightLimit = rightLimitX();
        if (IMAGE_MODE.equals(mode)) {
            float center = barWidth / 2f;
            float arrowSpace = dp(2) + dp(18);
            float maxRight = 2f * (rightLimit - arrowSpace - center);
            float maxLeft = 2f * (center - leftLimit);
            return Math.max(dp(24), Math.min(maxRight, maxLeft));
        }
        return Math.max(dp(24), rightLimit - leftLimit);
    }

    private float subtitleAvailableWidth() {
        int barWidth = topBarWidth();
        float leftLimit = titleLeftX();
        float rightLimit = rightLimitX();
        if (IMAGE_MODE.equals(mode)) {
            float center = barWidth / 2f;
            float maxRight = 2f * (rightLimit - center);
            float maxLeft = 2f * (center - leftLimit);
            return Math.max(dp(24), Math.min(maxRight, maxLeft));
        }
        return Math.max(dp(24), rightLimit - leftLimit);
    }

    private void refreshTitleText() {
        if (titleView == null || subtitleView == null) return;
        CharSequence title = TextUtils.ellipsize(
                fullTitleText == null ? "" : fullTitleText,
                titleView.getPaint(),
                titleAvailableWidth(),
                TextUtils.TruncateAt.MIDDLE
        );
        if (!TextUtils.equals(titleView.getText(), title)) {
            titleView.setText(title);
        }
        CharSequence subtitle = TextUtils.ellipsize(
                fullSubtitleText == null ? "" : fullSubtitleText,
                subtitleView.getPaint(),
                subtitleAvailableWidth(),
                TextUtils.TruncateAt.MIDDLE
        );
        if (!TextUtils.equals(subtitleView.getText(), subtitle)) {
            subtitleView.setText(subtitle);
        }
    }

    private float titleCenterX() {
        if (topBar == null || titleGroup == null) return titleLeftX();
        int width = topBar.getWidth();
        int groupWidth = titleGroup.getWidth();
        if (width <= 0 || groupWidth <= 0) return titleLeftX();
        return Math.max(titleLeftX(), (width - groupWidth) / 2f);
    }

    private void positionTitleImmediate() {
        if (titleGroup == null) return;
        titleGroup.setTranslationX(IMAGE_MODE.equals(mode)
                ? titleCenterX()
                : titleLeftX());
        positionAlbumArrow();
    }

    private void positionAlbumArrow() {
        if (
                topBar == null
                        || titleGroup == null
                        || titleView == null
                        || albumArrow == null
        ) return;
        float textRight = titleGroup.getLeft()
                + titleGroup.getTranslationX()
                + titleView.getLeft()
                + titleView.getWidth();
        float targetX = textRight + dp(2);
        float targetY = titleGroup.getTop()
                + titleView.getTop()
                + (titleView.getHeight() - albumArrow.getHeight()) / 2f;
        albumArrow.setTranslationX(targetX - albumArrow.getLeft());
        albumArrow.setTranslationY(targetY - albumArrow.getTop());
    }

    private void toggleAlbumMenu() {
        if (titleTransitioning || !IMAGE_MODE.equals(mode)) return;
        if (albumOverlay != null && albumOverlay.getVisibility() == View.VISIBLE) {
            hideAlbumMenu();
        } else {
            showAlbumMenu();
        }
    }

    private void settleTitleForMode() {
        if (titleGroup == null) return;
        titleGroup.animate().cancel();
        positionTitleImmediate();
        if (albumArrow != null) {
            albumArrow.setAlpha(IMAGE_MODE.equals(mode) ? 1f : 0f);
        }
        if (titleView != null) titleView.setAlpha(1f);
        if (subtitleView != null) subtitleView.setAlpha(1f);
        positionAlbumArrow();
    }

    private View buildAlbumOverlay() {
        albumOverlay = new FrameLayout(this);
        albumOverlay.setBackgroundColor(Color.parseColor("#99000000"));
        albumOverlay.setClickable(true);
        albumOverlay.setVisibility(View.GONE);
        albumOverlay.setOnClickListener(view -> hideAlbumMenu());

        albumPanel = new LinearLayout(this);
        albumPanel.setOrientation(LinearLayout.VERTICAL);
        albumPanel.setBackground(roundedBottom(colorSurface, 18f));
        albumPanel.setClickable(true);
        albumPanel.setOnClickListener(view -> {
            /* Consume taps so they do not dismiss the panel. */
        });
        albumPanel.setElevation(dp(12));
        FrameLayout.LayoutParams panelParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                albumMenuHeight(),
                Gravity.TOP
        );
        albumPanel.setLayoutParams(panelParams);

        TextView title = new TextView(this);
        title.setText("选择图库");
        title.setTextColor(colorText);
        title.setTextSize(15);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setPadding(dp(18), dp(15), dp(18), dp(9));
        albumPanel.addView(title, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        albumListView = new ListView(this);
        albumListView.setDivider(null);
        albumListView.setDividerHeight(0);
        albumListView.setSelector(new ColorDrawable(Color.TRANSPARENT));
        albumListView.setPadding(dp(6), 0, dp(6), dp(10));
        albumListView.setClipToPadding(false);
        albumListView.setVerticalScrollBarEnabled(false);
        albumMenuAdapter = new AlbumMenuAdapter();
        albumListView.setAdapter(albumMenuAdapter);
        albumListView.setOnItemClickListener((parent, view, position, id) -> {
            if (position >= 0 && position < albumMenuItems.size()) {
                chooseAlbum(albumMenuItems.get(position).albumId);
            }
        });
        albumPanel.addView(albumListView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
        ));

        albumOverlay.addView(albumPanel, panelParams);
        return albumOverlay;
    }

    private int albumMenuHeight() {
        int rootHeight;
        if (rootView != null && rootView.getHeight() > 0) {
            rootHeight = rootView.getHeight();
        } else {
            rootHeight = getResources().getDisplayMetrics().heightPixels;
        }
        int headerHeight = topBar == null ? 0 : topBar.getHeight();
        return Math.max(dp(240), (rootHeight - headerHeight) / 2);
    }

    private void populateAlbumMenu() {
        if (albumMenuAdapter == null) return;
        albumMenuItems.clear();
        Uri latestCover = null;
        boolean latestVideo = false;
        long latestDate = Long.MIN_VALUE;
        for (MediaEntry entry : galleryEntries) {
            if (latestCover == null || entry.dateAdded > latestDate) {
                latestCover = entry.uri;
                latestVideo = entry.video;
                latestDate = entry.dateAdded;
            }
        }
        AlbumMenuItem all = new AlbumMenuItem();
        all.albumId = null;
        all.label = "全部图片";
        all.count = galleryEntries.size();
        all.coverUri = latestCover;
        all.video = latestVideo;
        albumMenuItems.add(all);
        for (AlbumEntry album : albums) {
            AlbumMenuItem item = new AlbumMenuItem();
            item.albumId = album.id;
            item.label = album.name;
            item.count = album.count;
            item.coverUri = album.coverUri;
            item.video = album.coverVideo;
            albumMenuItems.add(item);
        }
        albumMenuAdapter.notifyDataSetChanged();
    }

    private void showAlbumMenu() {
        if (albumOverlay == null || albumOverlay.getVisibility() == View.VISIBLE) return;
        if (!IMAGE_MODE.equals(mode) || titleTransitioning) return;
        if (permissionPanel != null && permissionPanel.getVisibility() == View.VISIBLE) return;
        if (sortOverlay != null && sortOverlay.getVisibility() == View.VISIBLE) hideSortMenu();
        int height = albumMenuHeight();
        int headerHeight = topBar == null ? 0 : topBar.getHeight();
        FrameLayout.LayoutParams overlayParams =
                (FrameLayout.LayoutParams) albumOverlay.getLayoutParams();
        if (overlayParams.topMargin != headerHeight) {
            overlayParams.topMargin = headerHeight;
            albumOverlay.setLayoutParams(overlayParams);
        }
        FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) albumPanel.getLayoutParams();
        if (params.height != height) {
            params.height = height;
            albumPanel.setLayoutParams(params);
        }
        populateAlbumMenu();
        albumArrow.animate()
                .rotation(180f)
                .setDuration(180)
                .setInterpolator(new DecelerateInterpolator())
                .start();
        albumOverlay.animate().cancel();
        albumPanel.animate().cancel();
        albumOverlay.setVisibility(View.VISIBLE);
        albumOverlay.setAlpha(0f);
        albumPanel.setTranslationY(-height);
        albumOverlay.animate().alpha(1f).setDuration(160).start();
        albumPanel.animate()
                .translationY(0f)
                .setDuration(200)
                .setInterpolator(new DecelerateInterpolator())
                .start();
    }

    private void hideAlbumMenu() {
        if (albumOverlay == null || albumOverlay.getVisibility() != View.VISIBLE) return;
        albumArrow.animate()
                .rotation(0f)
                .setDuration(160)
                .setInterpolator(new DecelerateInterpolator())
                .start();
        int height = albumPanel.getHeight();
        if (height <= 0) height = albumMenuHeight();
        albumOverlay.animate().cancel();
        albumPanel.animate().cancel();
        albumPanel.animate()
                .translationY(-height)
                .setDuration(160)
                .setInterpolator(new DecelerateInterpolator())
                .start();
        albumOverlay.animate()
                .alpha(0f)
                .setDuration(160)
                .withEndAction(() -> {
                    albumOverlay.setVisibility(View.GONE);
                    albumOverlay.setAlpha(1f);
                    albumPanel.setTranslationY(0f);
                })
                .start();
    }

    private void chooseAlbum(String albumId) {
        selectedAlbumId = albumId;
        selectedAlbumName = albumId == null ? null : findAlbumName(albumId);
        hideAlbumMenu();
        applyGalleryFilter();
        updateHeader();
    }

    private String findAlbumName(String albumId) {
        for (AlbumEntry album : albums) {
            if (album.id.equals(albumId)) return album.name;
        }
        return null;
    }

    private View buildBottomBar() {
        LinearLayout bottom = new LinearLayout(this);
        bottom.setOrientation(LinearLayout.HORIZONTAL);
        bottom.setGravity(Gravity.CENTER_VERTICAL);
        bottom.setBackgroundColor(colorSurface);
        bottom.setPadding(dp(14), dp(9), dp(14), dp(9));

        selectionCount = new TextView(this);
        selectionCount.setTextColor(colorText);
        selectionCount.setTextSize(12);
        bottom.addView(selectionCount, new LinearLayout.LayoutParams(
                0,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                1f
        ));

        doneButton = new Button(this);
        doneButton.setAllCaps(false);
        doneButton.setText("完成");
        doneButton.setTextSize(12.5f);
        doneButton.setMinWidth(0);
        doneButton.setMinimumWidth(0);
        doneButton.setMinHeight(0);
        doneButton.setMinimumHeight(0);
        doneButton.setPadding(dp(20), 0, dp(20), 0);
        doneButton.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                dp(40)
        ));
        doneButton.setOnClickListener(view -> {
            if (pickFolder) finishWithFolder();
            else finishWithSelection();
        });
        bottom.addView(doneButton);
        updateSelectionUi();
        return bottom;
    }

    private View buildPermissionPanel() {
        permissionPanel = new LinearLayout(this);
        permissionPanel.setOrientation(LinearLayout.VERTICAL);
        permissionPanel.setGravity(Gravity.CENTER);
        permissionPanel.setBackgroundColor(colorBg);
        permissionPanel.setPadding(dp(28), dp(28), dp(28), dp(28));
        permissionPanel.setVisibility(View.GONE);

        permissionText = new TextView(this);
        permissionText.setTextColor(colorMuted);
        permissionText.setTextSize(13);
        permissionText.setGravity(Gravity.CENTER);
        permissionText.setLineSpacing(dp(2), 1f);
        permissionPanel.addView(permissionText, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        permissionButton = new Button(this);
        permissionButton.setAllCaps(false);
        permissionButton.setTextSize(12.5f);
        permissionButton.setTextColor(colorOnAccent);
        permissionButton.setBackground(rounded(colorAccent, 0, 10f));
        permissionButton.setMinWidth(0);
        permissionButton.setMinimumWidth(0);
        permissionButton.setMinHeight(0);
        permissionButton.setMinimumHeight(0);
        permissionButton.setPadding(dp(18), 0, dp(18), 0);
        permissionButton.setOnClickListener(view -> {
            if (FILE_MODE.equals(mode)) {
                if (hasAllFilesAccess()) {
                    hidePermissionPanel();
                    loadDirectory(currentDir);
                } else {
                    requestAllFilesAccess();
                }
            } else if (hasGalleryAccess()) {
                hidePermissionPanel();
                loadGallery();
            } else {
                requestGalleryPermission();
            }
        });
        LinearLayout.LayoutParams buttonParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                dp(40)
        );
        buttonParams.topMargin = dp(12);
        permissionPanel.addView(permissionButton, buttonParams);

        return permissionPanel;
    }

    private void showMessage(String message) {
        hidePermissionPanel();
        gridView.setVisibility(View.GONE);
        emptyView.setText(message);
        emptyView.setVisibility(View.VISIBLE);
        emptyView.setAlpha(0f);
        emptyView.animate().alpha(1f).setDuration(160).start();
    }

    private void showPermissionPanel(String message, String buttonLabel) {
        gridView.setVisibility(View.GONE);
        emptyView.setVisibility(View.GONE);
        permissionText.setText(message);
        permissionButton.setText(buttonLabel);
        permissionPanel.setVisibility(View.VISIBLE);
        if (pickFolder && doneButton != null) doneButton.setEnabled(false);
    }

    private void hidePermissionPanel() {
        permissionPanel.setVisibility(View.GONE);
        if (pickFolder) updateSelectionUi();
    }

    private void updateHeader() {
        if (titleTransitioning) return;
        applyHeaderContent();
        settleTitleForMode();
    }

    private void updateModeToggleButton() {
        if (pickFolder) {
            modeToggleButton.setVisibility(View.GONE);
        } else if (IMAGE_MODE.equals(mode)) {
            modeToggleButton.setVisibility(View.VISIBLE);
            modeToggleButton.setImageResource(R.drawable.ic_picker_folder);
            modeToggleButton.setContentDescription("文件管理器");
        } else {
            modeToggleButton.setVisibility(View.VISIBLE);
            modeToggleButton.setImageResource(R.drawable.ic_picker_image);
            modeToggleButton.setContentDescription("相册");
        }
    }

    private void applyHeaderContent() {
        sortButton.setVisibility(View.VISIBLE);
        backButton.setContentDescription("关闭");
        updateModeToggleButton();
        titleGroup.setGravity(IMAGE_MODE.equals(mode)
                ? Gravity.CENTER_HORIZONTAL
                : Gravity.START);
        if (pickFolder) {
            if (currentDir == null) currentDir = storageRoot;
            String rootPath = storageRoot == null ? "" : storageRoot.getAbsolutePath();
            String currentPath = currentDir == null ? rootPath : currentDir.getAbsolutePath();
            fullTitleText = "选择文件夹";
            fullSubtitleText = currentPath;
            titleGroup.setClickable(false);
            titleGroup.setFocusable(false);
            titleGroup.setContentDescription(null);
        } else if (IMAGE_MODE.equals(mode)) {
            fullTitleText = galleryTitleText();
            fullSubtitleText = "相册";
            titleGroup.setClickable(true);
            titleGroup.setFocusable(true);
            titleGroup.setContentDescription("选择图库相册");
        } else {
            if (currentDir == null) currentDir = storageRoot;
            String rootPath = storageRoot == null ? "" : storageRoot.getAbsolutePath();
            String currentPath = currentDir == null ? rootPath : currentDir.getAbsolutePath();
            boolean atRoot = currentDir != null
                    && currentDir.getAbsolutePath().equals(rootPath);
            fullTitleText = atRoot ? "内部存储" : currentDir.getName();
            fullSubtitleText = currentPath;
            titleGroup.setClickable(false);
            titleGroup.setFocusable(false);
            titleGroup.setContentDescription(null);
        }
        titleContentMode = mode;
        refreshTitleText();
        positionAlbumArrow();
    }

    private void updateSelectionUi() {
        if (selectionCount == null || doneButton == null) return;
        if (pickFolder) {
            selectionCount.setText("将导入此文件夹及子文件夹");
            doneButton.setText("选择当前文件夹");
            doneButton.setEnabled(true);
            doneButton.setTextColor(colorOnAccent);
            doneButton.setBackground(rounded(colorAccent, 0, 10f));
            return;
        }
        int count = selected.size();
        selectionCount.setText(count == 0 ? "未选择" : "已选 " + count + " 项");
        doneButton.setEnabled(count > 0);
        doneButton.setTextColor(count > 0 ? colorOnAccent : colorMuted);
        doneButton.setBackground(count > 0
                ? rounded(colorAccent, 0, 10f)
                : rounded(colorSurface, colorLine, 10f));
    }

    private void switchMode() {
        if (IMAGE_MODE.equals(mode)) {
            beginModeTransition(FILE_MODE);
        } else {
            beginModeTransition(IMAGE_MODE);
        }
    }

    private void beginModeTransition(String targetMode) {
        hideAlbumMenu();
        final int generation = ++titleTransitionGeneration;
        titleTransitioning = true;
        sortButton.setEnabled(false);
        titleGroup.animate().cancel();
        albumArrow.animate().cancel();
        albumArrow.setRotation(0f);
        titleView.animate().cancel();
        subtitleView.animate().cancel();

        mode = targetMode;
        rememberPickerMode();
        updateModeToggleButton();
        if (FILE_MODE.equals(targetMode)) {
            currentDir = lastDirectory();
            ensureFilesAccess();
        } else {
            ensureGalleryAccess();
        }

        boolean targetIsGallery = IMAGE_MODE.equals(targetMode);
        boolean needsTextSwap = titleContentMode == null
                || !targetMode.equals(titleContentMode);
        float targetX = targetIsGallery ? galleryTitleTargetX() : titleLeftX();
        albumArrow.animate()
                .alpha(targetIsGallery ? 1f : 0f)
                .setDuration(280)
                .setInterpolator(new DecelerateInterpolator())
                .start();
        titleGroup.animate()
                .translationX(targetX)
                .setDuration(280)
                .setInterpolator(new DecelerateInterpolator())
                .setUpdateListener(animation -> positionAlbumArrow())
                .start();

        if (needsTextSwap) {
            titleView.animate().alpha(0f).setDuration(110).start();
            subtitleView.animate().alpha(0f).setDuration(110).start();
            mainHandler.postDelayed(() -> {
                if (generation != titleTransitionGeneration || isFinishing()) return;
                applyHeaderContent();
                titleView.setAlpha(0f);
                subtitleView.setAlpha(0f);
                titleView.animate().alpha(1f).setDuration(160).start();
                subtitleView.animate().alpha(1f).setDuration(160).start();
            }, 110);
        } else {
            titleView.animate().alpha(1f).setDuration(160).start();
            subtitleView.animate().alpha(1f).setDuration(160).start();
        }

        mainHandler.postDelayed(() -> {
            if (generation != titleTransitionGeneration || isFinishing()) return;
            titleTransitioning = false;
            sortButton.setEnabled(true);
            titleView.setAlpha(1f);
            subtitleView.setAlpha(1f);
            updateHeader();
        }, 280);
    }

    private String galleryTitleText() {
        return selectedAlbumId == null || selectedAlbumName == null
                ? "全部图片"
                : selectedAlbumName;
    }

    private float galleryTitleTargetX() {
        if (topBar == null || titleView == null || subtitleView == null) return titleLeftX();
        CharSequence title = TextUtils.ellipsize(
                galleryTitleText(),
                titleView.getPaint(),
                titleAvailableWidth(),
                TextUtils.TruncateAt.MIDDLE
        );
        float titleWidth = titleView.getPaint().measureText(title.toString());
        CharSequence subtitle = TextUtils.ellipsize(
                "相册",
                subtitleView.getPaint(),
                subtitleAvailableWidth(),
                TextUtils.TruncateAt.MIDDLE
        );
        float subtitleWidth = subtitleView.getPaint().measureText(subtitle.toString());
        int groupWidth = (int) Math.ceil(Math.max(titleWidth, subtitleWidth));
        int barWidth = topBar.getWidth();
        if (barWidth <= 0) return titleLeftX();
        return Math.max(titleLeftX(), (barWidth - groupWidth) / 2f);
    }

    private void handleBack() {
        if (sortOverlay != null && sortOverlay.getVisibility() == View.VISIBLE) {
            hideSortMenu();
            return;
        }
        if (albumOverlay != null && albumOverlay.getVisibility() == View.VISIBLE) {
            hideAlbumMenu();
            return;
        }
        cancelPicker();
    }

    private void cancelPicker() {
        setResult(RESULT_CANCELED);
        finish();
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    private boolean canGoUp() {
        if (currentDir == null) return false;
        File parent = currentDir.getParentFile();
        return parent != null && isWithinRoot(parent);
    }

    private boolean isWithinRoot(File dir) {
        if (dir == null || storageRoot == null) return false;
        try {
            String root = storageRoot.getCanonicalPath();
            String path = dir.getCanonicalPath();
            return path.equals(root) || path.startsWith(root + File.separator);
        } catch (Exception error) {
            return false;
        }
    }

    private File lastDirectory() {
        String saved = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .getString(PREF_LAST_DIR, null);
        if (saved != null && !saved.isEmpty()) {
            File savedDir = new File(saved);
            if (savedDir.isDirectory() && isWithinRoot(savedDir)) {
                return savedDir;
            }
        }
        return storageRoot;
    }

    private void rememberDirectory(File dir) {
        if (dir == null) return;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(PREF_LAST_DIR, dir.getAbsolutePath())
                .apply();
    }

    private boolean canReadImages() {
        if (Build.VERSION.SDK_INT >= 33) {
            return checkSelfPermission("android.permission.READ_MEDIA_IMAGES")
                    == PackageManager.PERMISSION_GRANTED;
        }
        return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean canReadVideos() {
        if (Build.VERSION.SDK_INT >= 33) {
            return checkSelfPermission("android.permission.READ_MEDIA_VIDEO")
                    == PackageManager.PERMISSION_GRANTED;
        }
        return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasLimitedGalleryAccess() {
        return Build.VERSION.SDK_INT >= 34
                && checkSelfPermission("android.permission.READ_MEDIA_VISUAL_USER_SELECTED")
                        == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasGalleryAccess() {
        return canReadImages() || canReadVideos() || hasLimitedGalleryAccess();
    }

    private boolean hasAllFilesAccess() {
        if (Build.VERSION.SDK_INT >= 30) {
            return Environment.isExternalStorageManager();
        }
        return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void requestGalleryPermission() {
        if (Build.VERSION.SDK_INT >= 34) {
            requestPermissions(new String[] {
                    "android.permission.READ_MEDIA_IMAGES",
                    "android.permission.READ_MEDIA_VIDEO",
                    "android.permission.READ_MEDIA_VISUAL_USER_SELECTED"
            }, REQUEST_GALLERY_PERMISSION);
        } else if (Build.VERSION.SDK_INT >= 33) {
            requestPermissions(new String[] {
                    "android.permission.READ_MEDIA_IMAGES",
                    "android.permission.READ_MEDIA_VIDEO"
            }, REQUEST_GALLERY_PERMISSION);
        } else {
            requestPermissions(new String[] {
                    Manifest.permission.READ_EXTERNAL_STORAGE
            }, REQUEST_GALLERY_PERMISSION);
        }
    }

    private void requestAllFilesAccess() {
        if (Build.VERSION.SDK_INT >= 30) {
            try {
                Intent intent = new Intent(
                        Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                        Uri.parse("package:" + getPackageName())
                );
                startActivityForResult(intent, REQUEST_ALL_FILES_SETTINGS);
            } catch (Exception error) {
                try {
                    startActivityForResult(
                            new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION),
                            REQUEST_ALL_FILES_SETTINGS
                    );
                } catch (Exception ignored) {
                    Toast.makeText(this, "无法打开文件访问权限设置", Toast.LENGTH_SHORT).show();
                }
            }
        } else {
            requestPermissions(
                    new String[] { Manifest.permission.READ_EXTERNAL_STORAGE },
                    REQUEST_FILES_PERMISSION
            );
        }
    }

    private void ensureGalleryAccess() {
        if (hasGalleryAccess()) {
            hidePermissionPanel();
            loadGallery();
            return;
        }
        showPermissionPanel(
                "需要允许访问照片和视频，才能列出系统图库。允许后即可在 VersoMark 内选择图片，不再经过系统文件选择器。",
                "授予照片访问权限"
        );
        if (!galleryPermissionAutoRequested) {
            galleryPermissionAutoRequested = true;
            requestGalleryPermission();
        }
    }

    private void ensureFilesAccess() {
        if (hasAllFilesAccess()) {
            hidePermissionPanel();
            loadDirectory(currentDir);
            return;
        }
        showPermissionPanel(
                "文件管理器视图需要访问内部存储，才能列出 " + (storageRoot == null ? "内部存储" : storageRoot.getAbsolutePath()) + " 中的目录和受支持的图片、视频。",
                "授予文件访问权限"
        );
        if (!filesPermissionAutoRequested) {
            filesPermissionAutoRequested = true;
            requestAllFilesAccess();
        }
    }

    private void loadGallery() {
        if (!hasGalleryAccess()) {
            ensureGalleryAccess();
            return;
        }
        hidePermissionPanel();
        final int generation = ++galleryGeneration;
        showMessage("正在读取图库…");
        queryExecutor.execute(() -> {
            List<MediaEntry> entries = new ArrayList<>();
            Map<String, AlbumEntry> albumMap = new HashMap<>();
            boolean limitedAccess = hasLimitedGalleryAccess();
            boolean requestedImages = canReadImages() || limitedAccess;
            boolean requestedVideos = canReadVideos() || limitedAccess;
            boolean imageQueryOk = false;
            boolean videoQueryOk = false;
            String queryError = null;
            if (requestedImages) {
                try {
                    queryMedia(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, false, entries, albumMap);
                    imageQueryOk = true;
                } catch (Exception error) {
                    Log.w("VersoMarkPicker", "读取图片失败", error);
                    queryError = error.getClass().getSimpleName() + ": " + error.getMessage();
                }
            }
            if (requestedVideos) {
                try {
                    queryMedia(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, true, entries, albumMap);
                    videoQueryOk = true;
                } catch (Exception error) {
                    Log.w("VersoMarkPicker", "读取视频失败", error);
                    queryError = error.getClass().getSimpleName() + ": " + error.getMessage();
                }
            }
            if (
                    (requestedImages && !imageQueryOk && !requestedVideos)
                            || (requestedVideos && !videoQueryOk && !requestedImages)
                            || (requestedImages && requestedVideos && !imageQueryOk && !videoQueryOk)
            ) {
                final String finalQueryError = queryError;
                mainHandler.post(() -> {
                    if (generation != galleryGeneration || !IMAGE_MODE.equals(mode)) return;
                    String detail = finalQueryError == null ? "" : "\n" + finalQueryError;
                    if (detail.length() > 180) detail = detail.substring(0, 180) + "…";
                    showPermissionPanel(
                            "读取图库失败，请确认已允许访问照片和视频。" + detail,
                            "重试"
                    );
                });
                return;
            }
            List<AlbumEntry> albumList = new ArrayList<>(albumMap.values());
            Collections.sort(albumList, (left, right) ->
                    left.name.compareToIgnoreCase(right.name));
            mainHandler.post(() -> {
                if (generation != galleryGeneration || !IMAGE_MODE.equals(mode)) return;
                galleryEntries.clear();
                galleryEntries.addAll(entries);
                albums.clear();
                albums.addAll(albumList);
                if (selectedAlbumId != null && findAlbumName(selectedAlbumId) == null) {
                    selectedAlbumId = null;
                    selectedAlbumName = null;
                }
                applyGalleryFilter();
                updateHeader();
            });
        });
    }

    private void queryMedia(
            Uri collection,
            boolean video,
            List<MediaEntry> entries,
            Map<String, AlbumEntry> albumMap
    ) {
        String[] projection = {
                "_id",
                "_display_name",
                "mime_type",
                "date_added",
                "relative_path"
        };
        ContentResolver resolver = getContentResolver();
        String[] minimalProjection = {
                "_id",
                "_display_name",
                "mime_type",
                "date_added"
        };
        Cursor queryCursor;
        try {
            queryCursor = resolver.query(
                    collection,
                    projection,
                    null,
                    null,
                    "date_added DESC"
            );
        } catch (Exception error) {
            Log.w("VersoMarkPicker", "媒体列查询失败，回退到最小投影", error);
            queryCursor = resolver.query(
                    collection,
                    minimalProjection,
                    null,
                    null,
                    "date_added DESC"
            );
        }
        try (Cursor cursor = queryCursor) {
            if (cursor == null) return;
            int idIndex = cursor.getColumnIndexOrThrow("_id");
            int nameIndex = cursor.getColumnIndexOrThrow("_display_name");
            int mimeIndex = cursor.getColumnIndexOrThrow("mime_type");
            int dateIndex = cursor.getColumnIndexOrThrow("date_added");
            int relativeIndex = cursor.getColumnIndex("relative_path");
            while (cursor.moveToNext()) {
                long id = cursor.getLong(idIndex);
                String name = cursor.getString(nameIndex);
                String mime = cursor.getString(mimeIndex);
                if (!isSupportedFile(name, mime)) continue;
                String relativePath = relativeIndex >= 0
                        ? cursor.getString(relativeIndex)
                        : "";
                String albumId = relativePath == null || relativePath.isEmpty()
                        ? "root"
                        : relativePath;
                String albumName = albumNameFromRelativePath(relativePath);
                MediaEntry entry = new MediaEntry();
                entry.uri = ContentUris.withAppendedId(collection, id);
                entry.name = name == null ? "" : name;
                entry.video = video;
                entry.albumId = albumId;
                entry.albumName = albumName;
                entry.dateAdded = cursor.getLong(dateIndex);
                entries.add(entry);

                AlbumEntry album = albumMap.get(albumId);
                if (album == null) {
                    album = new AlbumEntry();
                    album.id = albumId;
                    album.name = albumName;
                    albumMap.put(albumId, album);
                }
                if (album.coverUri == null || entry.dateAdded > album.coverDate) {
                    album.coverUri = entry.uri;
                    album.coverVideo = entry.video;
                    album.coverDate = entry.dateAdded;
                }
                album.count++;
            }
        }
    }

    private String albumNameFromRelativePath(String relativePath) {
        if (relativePath == null) return "未分类";
        String path = relativePath.replace('\\', '/');
        while (path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        if (path.isEmpty()) return "内部存储";
        int slash = path.lastIndexOf('/');
        String name = slash >= 0 ? path.substring(slash + 1) : path;
        return name.isEmpty() ? "内部存储" : name;
    }

    private void applyGalleryFilter() {
        sortGalleryEntries();
        List<PickerItem> filtered = new ArrayList<>();
        for (MediaEntry entry : galleryEntries) {
            if (selectedAlbumId == null || selectedAlbumId.equals(entry.albumId)) {
                filtered.add(PickerItem.fromMedia(entry));
            }
        }
        setItems(filtered);
    }

    private void sortGalleryEntries() {
        Comparator<MediaEntry> comparator;
        switch (gallerySort) {
            case "date_asc":
                comparator = (left, right) -> Long.compare(left.dateAdded, right.dateAdded);
                break;
            case "name_asc":
                comparator = (left, right) -> left.name.compareToIgnoreCase(right.name);
                break;
            case "name_desc":
                comparator = (left, right) -> right.name.compareToIgnoreCase(left.name);
                break;
            case "date_desc":
            default:
                comparator = (left, right) -> Long.compare(right.dateAdded, left.dateAdded);
                break;
        }
        Collections.sort(galleryEntries, comparator);
    }

    private void sortFileItems(List<PickerItem> target) {
        if (target == null) return;
        List<PickerItem> ups = new ArrayList<>();
        List<PickerItem> dirs = new ArrayList<>();
        List<PickerItem> files = new ArrayList<>();
        for (PickerItem item : target) {
            if (item.up) ups.add(item);
            else if (item.directory) dirs.add(item);
            else files.add(item);
        }
        Comparator<PickerItem> comparator;
        switch (filesSort) {
            case "name_desc":
                comparator = (left, right) -> right.name.compareToIgnoreCase(left.name);
                break;
            case "mtime_desc":
                comparator = (left, right) -> Long.compare(
                        modifiedTime(right),
                        modifiedTime(left)
                );
                break;
            case "mtime_asc":
                comparator = (left, right) -> Long.compare(
                        modifiedTime(left),
                        modifiedTime(right)
                );
                break;
            case "name_asc":
            default:
                comparator = (left, right) -> left.name.compareToIgnoreCase(right.name);
                break;
        }
        Collections.sort(dirs, comparator);
        Collections.sort(files, comparator);
        target.clear();
        target.addAll(ups);
        target.addAll(dirs);
        target.addAll(files);
    }

    private long modifiedTime(PickerItem item) {
        return item.file == null ? 0L : item.file.lastModified();
    }

    private void animateGridIn() {
        if (gridView == null || gridView.getVisibility() != View.VISIBLE) return;
        gridView.animate().cancel();
        gridView.setAlpha(0f);
        gridView.setTranslationY(dp(8));
        gridView.animate()
                .alpha(1f)
                .translationY(0f)
                .setDuration(180)
                .setInterpolator(new DecelerateInterpolator())
                .start();
    }

    private void setItems(List<PickerItem> nextItems) {
        items.clear();
        items.addAll(nextItems);
        adapter.notifyDataSetChanged();
        gridView.setSelection(0);
        if (items.isEmpty()) {
            gridView.setVisibility(View.GONE);
            emptyView.setText(pickFolder
                    ? "当前目录没有子文件夹"
                    : IMAGE_MODE.equals(mode)
                      ? "没有找到支持的图片或视频"
                      : "当前目录没有支持的图片或视频");
            emptyView.setVisibility(View.VISIBLE);
            emptyView.setAlpha(0f);
            emptyView.animate().alpha(1f).setDuration(160).start();
        } else {
            emptyView.setVisibility(View.GONE);
            gridView.setVisibility(View.VISIBLE);
            animateGridIn();
        }
    }

    private void loadDirectory(File directory) {
        if (!isWithinRoot(directory)) return;
        currentDir = directory;
        rememberDirectory(directory);
        updateHeader();
        final int generation = ++directoryGeneration;
        showMessage("正在读取文件夹…");
        queryExecutor.execute(() -> {
            List<PickerItem> result = readDirectory(directory);
            mainHandler.post(() -> {
                if (generation != directoryGeneration || !FILE_MODE.equals(mode)) return;
                sortFileItems(result);
                setItems(result);
                updateHeader();
            });
        });
    }

    private List<PickerItem> readDirectory(File directory) {
        List<PickerItem> dirs = new ArrayList<>();
        List<PickerItem> files = new ArrayList<>();
        File[] children = directory.listFiles();
        if (children != null) {
            for (File child : children) {
                String name = child.getName();
                if (name == null || name.startsWith(".")) continue;
                if (child.isDirectory()) {
                    if (isWithinRoot(child) && child.canRead()) {
                        dirs.add(PickerItem.directory(child));
                    }
                } else if (
                        !pickFolder
                                && child.isFile()
                                && child.canRead()
                                && isSupportedFile(name, null)
                ) {
                    try {
                        Uri uri = FileProvider.getUriForFile(
                                this,
                                getPackageName() + ".fileprovider",
                                child
                        );
                        files.add(PickerItem.file(child, uri));
                    } catch (Exception error) {
                        Log.w("VersoMarkPicker", "无法创建文件 URI: " + name, error);
                    }
                }
            }
        }
        Comparator<PickerItem> byName = (left, right) ->
                left.name.compareToIgnoreCase(right.name);
        Collections.sort(dirs, byName);
        Collections.sort(files, byName);
        List<PickerItem> result = new ArrayList<>(dirs.size() + files.size() + 1);
        File parent = directory.getParentFile();
        if (parent != null && isWithinRoot(parent)) {
            result.add(PickerItem.up(parent));
        }
        result.addAll(dirs);
        result.addAll(files);
        return result;
    }

    private boolean isSupportedFile(String name, String mime) {
        if (name != null) {
            int dot = name.lastIndexOf('.');
            if (dot >= 0) {
                String extension = name.substring(dot + 1).toLowerCase(Locale.ROOT);
                for (String supported : SUPPORTED_EXTENSIONS) {
                    if (supported.equals(extension)) return true;
                }
            }
        }
        if (mime != null) {
            String lower = mime.toLowerCase(Locale.ROOT);
            for (String supported : SUPPORTED_MIME_TYPES) {
                if (supported.equals(lower)) return true;
            }
        }
        return false;
    }

    private void handleItemClick(int position) {
        if (position < 0 || position >= items.size()) return;
        PickerItem item = items.get(position);
        if (item.directory) {
            loadDirectory(item.file);
            return;
        }
        if (pickFolder) return;
        if (selected.containsKey(item.key)) {
            selected.remove(item.key);
        } else {
            if (!allowMultiple) {
                selected.clear();
                selected.put(item.key, item);
                updateSelectionUi();
                finishWithSelection();
                return;
            }
            selected.put(item.key, item);
        }
        updateSelectionUi();
        adapter.notifyDataSetChanged();
    }

    private void finishWithFolder() {
        if (currentDir == null) return;
        rememberDirectory(currentDir);
        Intent result = new Intent();
        result.putExtra(EXTRA_SELECTED_DIR, currentDir.getAbsolutePath());
        setResult(RESULT_OK, result);
        finish();
    }

    private void finishWithSelection() {
        if (pickFolder) {
            finishWithFolder();
            return;
        }
        if (selected.isEmpty()) return;
        if (FILE_MODE.equals(mode)) {
            rememberDirectory(currentDir);
        }
        List<Uri> uris = new ArrayList<>();
        for (PickerItem item : selected.values()) {
            if (item.uri != null) uris.add(item.uri);
        }
        if (uris.isEmpty()) return;
        ClipData clip = null;
        for (Uri uri : uris) {
            try {
                grantUriPermission(
                        getPackageName(),
                        uri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION
                );
            } catch (Exception ignored) {
                /* MediaStore URIs use the app's read permission. */
            }
            if (clip == null) {
                clip = ClipData.newUri(getContentResolver(), "VersoMark", uri);
            } else {
                clip.addItem(new ClipData.Item(uri));
            }
        }
        Intent result = new Intent();
        result.setData(uris.get(0));
        result.setClipData(clip);
        result.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        setResult(RESULT_OK, result);
        finish();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_ALL_FILES_SETTINGS) {
            if (FILE_MODE.equals(mode)) {
                if (hasAllFilesAccess()) {
                    hidePermissionPanel();
                    loadDirectory(currentDir);
                } else {
                    ensureFilesAccess();
                }
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode,
            String[] permissions,
            int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_GALLERY_PERMISSION) {
            if (IMAGE_MODE.equals(mode)) {
                if (hasGalleryAccess()) loadGallery();
                else ensureGalleryAccess();
            }
        } else if (requestCode == REQUEST_FILES_PERMISSION) {
            if (FILE_MODE.equals(mode)) {
                if (hasAllFilesAccess()) loadDirectory(currentDir);
                else ensureFilesAccess();
            }
        }
    }

    @Override
    public void finish() {
        super.finish();
        overridePendingTransition(R.anim.picker_under_enter, R.anim.picker_exit);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (queryExecutor != null) queryExecutor.shutdownNow();
        if (thumbnailExecutor != null) thumbnailExecutor.shutdownNow();
    }

    private Bitmap loadThumbnail(PickerItem item) {
        if (item.uri == null) return null;
        return loadThumbnail(item.uri, item.video);
    }

    private Bitmap loadThumbnail(Uri uri, boolean video) {
        if (uri == null) return null;
        try {
            Bitmap bitmap = getContentResolver().loadThumbnail(
                    uri,
                    new Size(320, 320),
                    null
            );
            if (bitmap != null) return bitmap;
        } catch (Exception ignored) {
            /* FileProvider URIs need the stream fallback below. */
        }
        if (video) {
            return loadVideoFrame(uri);
        }
        return decodeBitmap(uri, 320);
    }

    private Bitmap loadVideoFrame(Uri uri) {
        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        try {
            retriever.setDataSource(this, uri);
            Bitmap frame = retriever.getFrameAtTime(
                    -1,
                    MediaMetadataRetriever.OPTION_CLOSEST_SYNC
            );
            if (frame != null) return frame;
        } catch (Exception ignored) {
            return null;
        } finally {
            try {
                retriever.release();
            } catch (Exception ignored) {
                /* Nothing else to release. */
            }
        }
        return null;
    }

    private Bitmap decodeBitmap(Uri uri, int targetSize) {
        try (InputStream boundsStream = getContentResolver().openInputStream(uri)) {
            if (boundsStream == null) return null;
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeStream(boundsStream, null, bounds);
            int sample = 1;
            while (
                    bounds.outWidth / sample > targetSize * 2
                            || bounds.outHeight / sample > targetSize * 2
            ) {
                sample *= 2;
            }
            try (InputStream dataStream = getContentResolver().openInputStream(uri)) {
                if (dataStream == null) return null;
                BitmapFactory.Options options = new BitmapFactory.Options();
                options.inSampleSize = sample;
                return BitmapFactory.decodeStream(dataStream, null, options);
            }
        } catch (Exception error) {
            Log.w("VersoMarkPicker", "读取缩略图失败", error);
            return null;
        }
    }

    private class AlbumMenuAdapter extends BaseAdapter {
        @Override
        public int getCount() {
            return albumMenuItems.size();
        }

        @Override
        public Object getItem(int position) {
            return albumMenuItems.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            AlbumRow row;
            if (convertView instanceof LinearLayout && convertView.getTag() instanceof AlbumRow) {
                row = (AlbumRow) convertView.getTag();
            } else {
                row = createAlbumRow();
            }
            bindAlbumRow(row, albumMenuItems.get(position));
            return row.root;
        }
    }

    private AlbumRow createAlbumRow() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.HORIZONTAL);
        root.setGravity(Gravity.CENTER_VERTICAL);
        root.setPadding(dp(12), dp(7), dp(12), dp(7));
        root.setLayoutParams(new AbsListView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(60)
        ));

        SquareImageView image = new SquareImageView(this);
        LinearLayout.LayoutParams imageParams = new LinearLayout.LayoutParams(dp(46), dp(46));
        imageParams.setMargins(0, 0, dp(12), 0);
        image.setLayoutParams(imageParams);
        image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        image.setBackground(rounded(colorBg, colorLine, 8f));
        image.setClipToOutline(true);

        TextView name = new TextView(this);
        name.setTextColor(colorText);
        name.setTextSize(14.5f);
        name.setSingleLine(true);
        name.setEllipsize(TextUtils.TruncateAt.END);
        name.setLayoutParams(new LinearLayout.LayoutParams(
                0,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                1f
        ));

        TextView count = new TextView(this);
        count.setTextColor(colorMuted);
        count.setTextSize(11.5f);
        count.setPadding(dp(8), 0, dp(6), 0);

        TextView check = new TextView(this);
        check.setText("✓");
        check.setTextColor(colorAccent);
        check.setTextSize(16);
        check.setGravity(Gravity.CENTER);
        check.setLayoutParams(new LinearLayout.LayoutParams(dp(22), dp(22)));
        check.setVisibility(View.INVISIBLE);

        root.addView(image);
        root.addView(name);
        root.addView(count);
        root.addView(check);
        AlbumRow row = new AlbumRow();
        row.root = root;
        row.image = image;
        row.name = name;
        row.count = count;
        row.check = check;
        root.setTag(row);
        return row;
    }

    private void bindAlbumRow(AlbumRow row, AlbumMenuItem item) {
        row.name.setText(item.label);
        row.count.setText(String.valueOf(item.count));
        boolean active = item.albumId == null
                ? selectedAlbumId == null
                : item.albumId.equals(selectedAlbumId);
        row.check.setVisibility(active ? View.VISIBLE : View.INVISIBLE);

        String key = item.coverUri == null ? null : item.coverUri.toString();
        row.image.setTag(key);
        row.image.clearColorFilter();
        row.image.setImageResource(item.video
                ? R.drawable.ic_picker_video
                : R.drawable.ic_picker_image);
        row.image.setColorFilter(colorMuted);
        row.image.setScaleType(ImageView.ScaleType.CENTER);
        row.image.setPadding(dp(11), dp(11), dp(11), dp(11));
        if (key == null) return;
        Bitmap cached = thumbnailCache.get(key);
        if (cached != null) {
            row.image.clearColorFilter();
            row.image.setPadding(0, 0, 0, 0);
            row.image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            row.image.setImageBitmap(cached);
            return;
        }
        thumbnailExecutor.execute(() -> {
            Bitmap bitmap = loadThumbnail(item.coverUri, item.video);
            mainHandler.post(() -> {
                if (bitmap != null) {
                    thumbnailCache.put(key, bitmap);
                }
                if (!key.equals(row.image.getTag()) || bitmap == null) return;
                row.image.clearColorFilter();
                row.image.setPadding(0, 0, 0, 0);
                row.image.setScaleType(ImageView.ScaleType.CENTER_CROP);
                row.image.setImageBitmap(bitmap);
            });
        });
    }

    private class PickerAdapter extends BaseAdapter {
        @Override
        public int getCount() {
            return items.size();
        }

        @Override
        public Object getItem(int position) {
            return items.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            Cell cell;
            if (convertView instanceof LinearLayout && convertView.getTag() instanceof Cell) {
                cell = (Cell) convertView.getTag();
            } else {
                cell = createCell();
            }
            bindCell(cell, items.get(position));
            return cell.root;
        }
    }

    private Cell createCell() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(2), dp(2), dp(2), dp(3));
        root.setLayoutParams(new AbsListView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        FrameLayout frame = new FrameLayout(this);
        frame.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        SquareImageView image = new SquareImageView(this);
        image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        image.setBackground(rounded(colorSurface, 0, 8f));
        image.setClipToOutline(true);
        image.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        FrameLayout.LayoutParams checkParams = new FrameLayout.LayoutParams(
                dp(24),
                dp(24),
                Gravity.TOP | Gravity.END
        );
        checkParams.setMargins(0, dp(5), dp(5), 0);
        TextView check = new TextView(this);
        check.setGravity(Gravity.CENTER);
        check.setText("✓");
        check.setTextSize(13);
        check.setTextColor(colorOnAccent);
        check.setBackground(createCircleBackground(colorAccent, 0));
        check.setVisibility(View.GONE);
        check.setLayoutParams(checkParams);

        FrameLayout.LayoutParams videoParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                dp(20),
                Gravity.BOTTOM | Gravity.START
        );
        videoParams.setMargins(dp(6), 0, 0, dp(6));
        TextView video = new TextView(this);
        video.setText("▶");
        video.setTextSize(10);
        video.setTextColor(Color.WHITE);
        video.setGravity(Gravity.CENTER);
        video.setPadding(dp(5), 0, dp(5), 0);
        video.setBackground(rounded(Color.parseColor("#99000000"), 0, 10f));
        video.setVisibility(View.GONE);
        video.setLayoutParams(videoParams);

        frame.addView(image);
        frame.addView(check);
        frame.addView(video);

        TextView label = new TextView(this);
        label.setTextColor(colorText);
        label.setTextSize(10.5f);
        label.setSingleLine(true);
        label.setEllipsize(TextUtils.TruncateAt.END);
        label.setPadding(0, dp(4), 0, 0);
        label.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        root.addView(frame);
        root.addView(label);
        Cell cell = new Cell();
        cell.root = root;
        cell.image = image;
        cell.check = check;
        cell.video = video;
        cell.label = label;
        root.setTag(cell);
        return cell;
    }

    private GradientDrawable createCircleBackground(int fillColor, int strokeColor) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setShape(GradientDrawable.OVAL);
        drawable.setColor(fillColor);
        if (strokeColor != 0) drawable.setStroke(dp(1), strokeColor);
        return drawable;
    }

    private void bindCell(Cell cell, PickerItem item) {
        cell.label.setText(item.name);
        cell.video.setVisibility(item.video ? View.VISIBLE : View.GONE);
        cell.image.clearColorFilter();
        cell.image.setPadding(0, 0, 0, 0);
        cell.image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        cell.image.setBackground(rounded(colorSurface, 0, 8f));
        if (item.directory) {
            cell.check.setVisibility(View.GONE);
            cell.image.setImageResource(R.drawable.ic_picker_folder);
            cell.image.setColorFilter(colorAccent);
            cell.image.setScaleType(ImageView.ScaleType.CENTER);
            cell.image.setPadding(dp(26), dp(26), dp(26), dp(26));
            cell.image.setTag(null);
            return;
        }
        boolean isSelected = selected.containsKey(item.key);
        cell.check.setVisibility(View.VISIBLE);
        cell.check.setText(isSelected ? "✓" : "");
        cell.check.setTextColor(isSelected ? colorOnAccent : Color.WHITE);
        cell.check.setBackground(isSelected
                ? createCircleBackground(colorAccent, 0)
                : createCircleBackground(Color.parseColor("#66000000"), Color.WHITE));
        String key = item.key;
        Bitmap cached = thumbnailCache.get(key);
        if (cached != null) {
            cell.image.setImageBitmap(cached);
            cell.image.setTag(key);
            return;
        }
        cell.image.setImageResource(item.video
                ? R.drawable.ic_picker_video
                : R.drawable.ic_picker_image);
        cell.image.setColorFilter(colorMuted);
        cell.image.setScaleType(ImageView.ScaleType.CENTER);
        cell.image.setPadding(dp(28), dp(28), dp(28), dp(28));
        cell.image.setTag(key);
        thumbnailExecutor.execute(() -> {
            Bitmap bitmap = loadThumbnail(item);
            mainHandler.post(() -> {
                if (bitmap != null) {
                    thumbnailCache.put(key, bitmap);
                }
                if (!key.equals(cell.image.getTag())) return;
                if (bitmap != null) {
                    cell.image.clearColorFilter();
                    cell.image.setPadding(0, 0, 0, 0);
                    cell.image.setScaleType(ImageView.ScaleType.CENTER_CROP);
                    cell.image.setImageBitmap(bitmap);
                }
            });
        });
    }

    private static class Cell {
        LinearLayout root;
        SquareImageView image;
        TextView check;
        TextView video;
        TextView label;
    }

    private static class SquareImageView extends ImageView {
        SquareImageView(android.content.Context context) {
            super(context);
        }

        @Override
        protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
            super.onMeasure(widthMeasureSpec, heightMeasureSpec);
            int width = getMeasuredWidth();
            setMeasuredDimension(width, width);
        }
    }

    private static class MediaEntry {
        Uri uri;
        String name;
        boolean video;
        String albumId;
        String albumName;
        long dateAdded;
    }

    private static class AlbumEntry {
        String id;
        String name;
        int count;
        Uri coverUri;
        boolean coverVideo;
        long coverDate;
    }

    private static class AlbumMenuItem {
        String albumId;
        String label;
        int count;
        Uri coverUri;
        boolean video;
    }

    private static class AlbumRow {
        LinearLayout root;
        SquareImageView image;
        TextView name;
        TextView count;
        TextView check;
    }

    private static class PickerItem {
        String key;
        String name;
        Uri uri;
        File file;
        boolean directory;
        boolean video;
        boolean up;

        static PickerItem fromMedia(MediaEntry entry) {
            PickerItem item = new PickerItem();
            item.key = entry.uri.toString();
            item.name = entry.name;
            item.uri = entry.uri;
            item.video = entry.video;
            return item;
        }

        static PickerItem file(File file, Uri uri) {
            PickerItem item = new PickerItem();
            item.key = uri.toString();
            item.name = file.getName();
            item.file = file;
            item.uri = uri;
            String lower = file.getName().toLowerCase(Locale.ROOT);
            item.video = lower.endsWith(".mp4")
                    || lower.endsWith(".m4v")
                    || lower.endsWith(".mov");
            return item;
        }

        static PickerItem directory(File directory) {
            PickerItem item = new PickerItem();
            item.key = "dir:" + directory.getAbsolutePath();
            item.name = directory.getName();
            item.file = directory;
            item.directory = true;
            return item;
        }

        static PickerItem up(File parent) {
            PickerItem item = new PickerItem();
            item.key = "up:" + parent.getAbsolutePath();
            item.name = "..";
            item.file = parent;
            item.directory = true;
            item.up = true;
            return item;
        }
    }
}
