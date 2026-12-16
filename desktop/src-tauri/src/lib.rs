use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::webview::{DownloadEvent, WebviewWindowBuilder};
use tauri::Manager;
use tauri_plugin_dialog::{DialogExt, FilePath};

#[derive(Default)]
struct ExportFolder(Mutex<Option<PathBuf>>);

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
    open::that("https://github.com/lk-wm/lk-wm.github.io").map_err(|error| error.to_string())
}

#[tauri::command]
async fn choose_export_folder(
    app: tauri::AppHandle,
    state: tauri::State<'_, ExportFolder>,
) -> Result<Option<String>, String> {
    // Never reuse a previous selection when the user cancels this dialog.
    *state.0.lock().map_err(|_| "无法保存文件夹选择".to_string())? = None;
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
    *state.0.lock().map_err(|_| "无法保存文件夹选择".to_string())? = Some(path);
    Ok(Some(name))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![choose_export_folder, open_source_repo])
        .setup(|app| {
            app.manage(ExportFolder::default());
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
            WebviewWindowBuilder::from_config(app.handle(), &window_config)?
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
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running 落•款");
}
