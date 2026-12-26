use base64::{engine::general_purpose::STANDARD, Engine as _};
use std::fs::{self, File, OpenOptions};
use std::io::{ErrorKind, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::webview::{DownloadEvent, WebviewWindowBuilder};
use tauri::Manager;
use tauri_plugin_dialog::{DialogExt, FilePath};

#[derive(Default)]
struct ExportFolder(Mutex<Option<PathBuf>>);

const EXPORT_FOLDER_SETTING_FILE: &str = "export-folder.txt";

fn export_folder_setting_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|directory| directory.join(EXPORT_FOLDER_SETTING_FILE))
}

fn save_export_folder_setting(app: &tauri::AppHandle, folder: &Path) {
    let Some(path) = export_folder_setting_path(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let _ = fs::write(path, folder.to_string_lossy().as_bytes());
}

fn clear_export_folder_setting(app: &tauri::AppHandle) {
    if let Some(path) = export_folder_setting_path(app) {
        let _ = fs::remove_file(path);
    }
}

fn load_export_folder_setting(app: &tauri::AppHandle) -> Option<PathBuf> {
    let path = export_folder_setting_path(app)?;
    let raw = fs::read_to_string(path).ok()?;
    let folder = PathBuf::from(raw.trim_end_matches(|character| character == '\r' || character == '\n'));
    if folder.is_dir() {
        Some(folder)
    } else {
        clear_export_folder_setting(app);
        None
    }
}

struct ActiveExport {
    file: File,
    part_path: PathBuf,
    directory: PathBuf,
    file_name: String,
}

#[derive(Default)]
struct ExportStreamState(Mutex<Option<ActiveExport>>);

/// Keeps the final save path inside the chosen folder. The frontend only sends
/// generated filenames, but this also protects against path traversal.
fn safe_file_name(name: &str) -> String {
    let mut cleaned = String::with_capacity(name.len());
    for ch in name.trim().chars() {
        if ch.is_control() || matches!(ch, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') {
            cleaned.push('_');
        } else {
            cleaned.push(ch);
        }
    }
    while cleaned.ends_with('.') || cleaned.ends_with(' ') {
        cleaned.pop();
    }
    if cleaned.is_empty() {
        "watermark".to_string()
    } else {
        cleaned
    }
}

fn open_export_part(directory: &Path) -> std::io::Result<(PathBuf, File)> {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    for attempt in 0..1000 {
        // Write directly into the destination folder. Once complete, a cheap
        // same-folder rename makes the finished file visible without copying
        // the whole video through a second path.
        let path = directory.join(format!(
            ".versomark-export-{}-{}-{}.part",
            std::process::id(),
            timestamp,
            attempt
        ));
        match OpenOptions::new()
            .read(true)
            .write(true)
            .create_new(true)
            .open(&path)
        {
            Ok(file) => return Ok((path, file)),
            Err(error) if error.kind() == ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(error),
        }
    }
    Err(std::io::Error::new(
        ErrorKind::AlreadyExists,
        "无法创建临时导出文件",
    ))
}

fn discard_active_export(active: ActiveExport) {
    let ActiveExport {
        mut file,
        part_path,
        ..
    } = active;
    let _ = file.flush();
    drop(file);
    let _ = fs::remove_file(part_path);
}

impl Drop for ExportStreamState {
    fn drop(&mut self) {
        if let Ok(mut guard) = self.0.lock() {
            if let Some(active) = guard.take() {
                discard_active_export(active);
            }
        }
    }
}

fn write_finished_stream(
    mut file: File,
    part_path: &Path,
    directory: &Path,
    file_name: &str,
) -> Result<(), String> {
    file.flush()
        .map_err(|error| format!("无法写入导出文件：{error}"))?;
    drop(file);

    let destination = unique_download_path(directory.to_path_buf(), file_name);
    fs::rename(part_path, &destination)
        .map_err(|error| format!("无法完成导出保存：{error}"))
}

#[tauri::command]
fn app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
async fn begin_stream_file(
    app: tauri::AppHandle,
    file_name: String,
    use_selected_folder: bool,
    folders: tauri::State<'_, ExportFolder>,
    state: tauri::State<'_, ExportStreamState>,
) -> Result<(), String> {
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "无法开始导出保存".to_string())?;
    if let Some(previous) = guard.take() {
        discard_active_export(previous);
    }

    let directory = if use_selected_folder {
        let folder_guard = folders
            .0
            .lock()
            .map_err(|_| "无法读取保存文件夹".to_string())?;
        folder_guard
            .clone()
            .ok_or_else(|| "未选择保存文件夹".to_string())?
    } else {
        app.path()
            .download_dir()
            .or_else(|_| app.path().home_dir())
            .unwrap_or_else(|_| std::env::temp_dir())
    };
    fs::create_dir_all(&directory)
        .map_err(|error| format!("无法创建保存文件夹：{error}"))?;
    let (part_path, file) =
        open_export_part(&directory).map_err(|error| format!("无法创建临时导出文件：{error}"))?;

    *guard = Some(ActiveExport {
        file,
        part_path,
        directory,
        file_name: safe_file_name(&file_name),
    });
    Ok(())
}

#[tauri::command]
async fn write_stream_chunk(
    data: String,
    state: tauri::State<'_, ExportStreamState>,
) -> Result<(), String> {
    let bytes = STANDARD
        .decode(data.as_bytes())
        .map_err(|_| "分块数据无效".to_string())?;
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "无法写入导出文件".to_string())?;
    let active = guard
        .as_mut()
        .ok_or_else(|| "没有正在保存的导出任务".to_string())?;
    active
        .file
        .write_all(&bytes)
        .map_err(|error| format!("无法写入导出文件：{error}"))
}

#[tauri::command]
async fn finish_stream_file(state: tauri::State<'_, ExportStreamState>) -> Result<(), String> {
    let active = {
        let mut guard = state
            .0
            .lock()
            .map_err(|_| "无法完成导出保存".to_string())?;
        guard
            .take()
            .ok_or_else(|| "没有正在保存的导出任务".to_string())?
    };
    let ActiveExport {
        file,
        part_path,
        directory,
        file_name,
    } = active;
    let result = write_finished_stream(file, &part_path, &directory, &file_name);
    let _ = fs::remove_file(part_path);
    result
}

#[tauri::command]
async fn abort_stream_file(state: tauri::State<'_, ExportStreamState>) -> Result<(), String> {
    let active = {
        let mut guard = state
            .0
            .lock()
            .map_err(|_| "无法取消导出保存".to_string())?;
        guard.take()
    };
    if let Some(active) = active {
        discard_active_export(active);
    }
    Ok(())
}

fn unique_download_path(dir: PathBuf, file_name: &str) -> PathBuf {
    let first = dir.join(file_name);
    if !first.exists() {
        return first;
    }
    let path = Path::new(file_name);
    let stem = path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("watermark");
    let extension = path.extension().and_then(|value| value.to_str());
    for index in 1..1000 {
        let name = match extension {
            Some(ext) => format!("{stem} ({index}).{ext}"),
            None => format!("{stem} ({index})"),
        };
        let candidate = dir.join(name);
        if !candidate.exists() {
            return candidate;
        }
    }
    first
}

#[tauri::command]
fn open_source_repo() -> Result<(), String> {
    open::that("https://github.com/VersoMark/VersoMark.github.io").map_err(|error| error.to_string())
}

#[tauri::command]
fn open_release_page() -> Result<(), String> {
    open::that("https://github.com/VersoMark/VersoMark.github.io/releases/latest")
        .map_err(|error| error.to_string())
}


fn supported_import_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| {
            matches!(
                extension.to_ascii_lowercase().as_str(),
                "jpg" | "jpeg" | "png" | "webp" | "avif" | "heic" | "heif" | "mp4" | "m4v" | "mov"
            )
        })
        .unwrap_or(false)
}

fn collect_import_files(
    root: &Path,
    directory: &Path,
    entries: &mut Vec<(String, String, String)>,
) {
    let Ok(read_dir) = fs::read_dir(directory) else {
        return;
    };
    let mut children: Vec<_> = read_dir.filter_map(Result::ok).collect();
    children.sort_by_key(|entry| entry.file_name().to_string_lossy().to_lowercase());
    for entry in children {
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        let path = entry.path();
        if file_type.is_dir() {
            collect_import_files(root, &path, entries);
            continue;
        }
        if !file_type.is_file() || !supported_import_extension(&path) {
            continue;
        }
        let name = path
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("素材")
            .to_string();
        let relative_path = path
            .strip_prefix(root)
            .unwrap_or(&path)
            .to_string_lossy()
            .replace('\\', "/");
        entries.push((
            name,
            path.to_string_lossy().into_owned(),
            relative_path,
        ));
    }
}


#[tauri::command]
async fn choose_import_files(
    app: tauri::AppHandle,
) -> Result<Option<Vec<(String, String, String)>>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("选择素材")
        .add_filter(
            "照片和视频",
            &[
                "jpg", "jpeg", "png", "webp", "avif", "heic", "heif", "mp4", "m4v", "mov",
            ],
        )
        .blocking_pick_files();
    let Some(picked_files) = picked else {
        return Ok(None);
    };
    let mut entries = Vec::new();
    for picked in picked_files {
        let path = match picked {
            FilePath::Path(path) => path,
            FilePath::Url(url) => url
                .to_file_path()
                .map_err(|_| "无法读取所选文件路径".to_string())?,
        };
        if !path.is_file() || !supported_import_extension(&path) {
            continue;
        }
        let name = path
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("素材")
            .to_string();
        entries.push((name, path.to_string_lossy().into_owned(), String::new()));
    }
    Ok(Some(entries))
}

#[tauri::command]
async fn choose_import_folder(
    app: tauri::AppHandle,
) -> Result<Option<Vec<(String, String, String)>>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("选择素材文件夹")
        .blocking_pick_folder();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = match picked {
        FilePath::Path(path) => path,
        FilePath::Url(url) => url
            .to_file_path()
            .map_err(|_| "无法读取所选文件夹路径".to_string())?,
    };
    let mut entries = Vec::new();
    collect_import_files(&path, &path, &mut entries);
    Ok(Some(entries))
}

#[tauri::command]
fn read_import_file_chunk(
    path: String,
    offset: u64,
    size: usize,
) -> Result<(String, bool), String> {
    let path = PathBuf::from(path);
    if !supported_import_extension(&path) {
        return Err("不支持的文件格式".to_string());
    }
    let mut file = File::open(&path).map_err(|error| format!("无法读取素材文件：{error}"))?;
    let total = file
        .metadata()
        .map_err(|error| format!("无法读取素材信息：{error}"))?
        .len();
    if offset >= total {
        return Ok((String::new(), true));
    }
    let limit = size.clamp(1, 2 * 1024 * 1024);
    let count = ((total - offset) as usize).min(limit);
    if count == 0 {
        return Ok((String::new(), true));
    }
    file.seek(SeekFrom::Start(offset))
        .map_err(|error| format!("无法读取素材文件：{error}"))?;
    let mut buffer = vec![0u8; count];
    let mut filled = 0;
    while filled < count {
        match file.read(&mut buffer[filled..]) {
            Ok(0) => break,
            Ok(read) => filled += read,
            Err(error) => return Err(format!("无法读取素材文件：{error}")),
        }
    }
    buffer.truncate(filled);
    let eof = offset + filled as u64 >= total;
    Ok((STANDARD.encode(&buffer), eof))
}

#[tauri::command]
async fn choose_export_folder(
    app: tauri::AppHandle,
    state: tauri::State<'_, ExportFolder>,
) -> Result<Option<String>, String> {
    // Keep the previous selection when the user cancels this dialog.
    let picked = app
        .dialog()
        .file()
        .set_title("选择保存文件夹")
        .blocking_pick_folder();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = match picked {
        FilePath::Path(path) => path,
        FilePath::Url(url) => url
            .to_file_path()
            .map_err(|_| "无法读取所选文件夹路径".to_string())?,
    };
    let name = path
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("所选文件夹")
        .to_string();
    *state.0.lock().map_err(|_| "无法保存文件夹选择".to_string())? = Some(path.clone());
    save_export_folder_setting(&app, &path);
    Ok(Some(name))
}

#[tauri::command]
fn current_export_folder(
    app: tauri::AppHandle,
    state: tauri::State<'_, ExportFolder>,
) -> Result<Option<String>, String> {
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "无法读取保存文件夹".to_string())?;
    let Some(folder) = guard.clone() else {
        return Ok(None);
    };
    if !folder.is_dir() {
        // A moved/removed folder must not silently turn into a different one.
        *guard = None;
        clear_export_folder_setting(&app);
        return Ok(None);
    }
    Ok(Some(
        folder
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("所选文件夹")
            .to_string(),
    ))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Keep WebKitGTK on its accelerated compositing path. Users can still
    // configure the GPU driver at the OS level, but the app must not silently
    // fall back to software compositing when a stale override is present.
    #[cfg(target_os = "linux")]
    {
        std::env::remove_var("WEBKIT_DISABLE_COMPOSITING_MODE");
        std::env::set_var("WEBKIT_FORCE_COMPOSITING_MODE", "1");
        std::env::set_var("WEBKIT_DISABLE_ACCELERATED_2D_CANVAS", "0");
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            app_version,
            choose_export_folder,
            current_export_folder,
            choose_import_folder,
            choose_import_files,
            read_import_file_chunk,
            open_source_repo,
            open_release_page,
            begin_stream_file,
            write_stream_chunk,
            finish_stream_file,
            abort_stream_file
        ])
        .setup(|app| {
            let initial_export_folder = load_export_folder_setting(app.handle());
            app.manage(ExportFolder(Mutex::new(initial_export_folder)));
            app.manage(ExportStreamState::default());
            // The window is declared in tauri.conf.json with `create: false`,
            // so we can attach the download handler before building it.
            let window_config = app
                .config()
                .app
                .windows
                .iter()
                .find(|window| window.label == "main")
                .cloned()
                .expect("main window config is missing");
            let app_handle = app.handle().clone();
            let window = WebviewWindowBuilder::from_config(app.handle(), &window_config)?
                .on_download(move |_webview, event| {
                    match event {
                        DownloadEvent::Requested { destination, .. } => {
                            let name = destination
                                .file_name()
                                .and_then(|value| value.to_str())
                                .map(str::to_owned)
                                .unwrap_or_else(|| "watermark".to_string());
                            let selected_folder = app_handle
                                .state::<ExportFolder>()
                                .0
                                .lock()
                                .ok()
                                .and_then(|folder| folder.clone());
                            let dir = selected_folder.unwrap_or_else(|| {
                                app_handle
                                    .path()
                                    .download_dir()
                                    .or_else(|_| app_handle.path().home_dir())
                                    .unwrap_or_else(|_| std::env::temp_dir())
                            });
                            let _ = std::fs::create_dir_all(&dir);
                            // WebKitGTK otherwise uses the AppImage's read-only
                            // working directory, so the file silently disappears.
                            *destination = unique_download_path(dir, &name);
                        }
                        DownloadEvent::Finished { .. } => {}
                        _ => {}
                    }
                    true
                })
                .build()?;
            // Canvas contents can be discarded while the window is inactive.
            // Ask the page to repaint as soon as this window gets focus again.
            let refresh_window = window.clone();
            window.on_window_event(move |event| {
                if matches!(event, tauri::WindowEvent::Focused(true)) {
                    let _ = refresh_window.eval(
                        "(function(){if(typeof window.__versomarkRefreshCanvas==='function'){window.__versomarkRefreshCanvas();}})();",
                    );
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running VersoMark");
}
