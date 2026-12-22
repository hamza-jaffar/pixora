use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
#[derive(Serialize)]
pub struct BasicFileInfo {
    path: String,
    filename: String,
    size_bytes: u64,
}

#[tauri::command]
pub(crate) fn inspect_media_file(path: String) -> Result<BasicFileInfo, String> {
    let path = PathBuf::from(path);
    let metadata =
        fs::metadata(&path).map_err(|error| format!("Unable to read media file: {error}"))?;
    if !metadata.is_file() {
        return Err("The selected path is not a file.".to_string());
    }
    Ok(BasicFileInfo {
        filename: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string(),
        path: path.to_string_lossy().to_string(),
        size_bytes: metadata.len(),
    })
}
#[tauri::command]
pub(crate) async fn scan_media(paths: Vec<String>) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || scan_media_sync(paths))
        .await
        .map_err(|error| format!("Folder scan task failed: {error}"))?
}

pub(crate) fn scan_media_sync(paths: Vec<String>) -> Result<Vec<String>, String> {
    let mut media = std::collections::BTreeSet::new();
    for selected in paths {
        let path = PathBuf::from(selected);
        if path.is_file() {
            if is_supported_media(&path) {
                media.insert(path);
            }
        } else if path.is_dir() {
            for entry in walkdir::WalkDir::new(&path).follow_links(false) {
                let entry = entry.map_err(|error| format!("Unable to scan folder: {error}"))?;
                let entry_path = entry.into_path();
                if entry_path.is_file() && is_supported_media(&entry_path) {
                    media.insert(entry_path);
                }
            }
        }
    }
    Ok(media
        .into_iter()
        .map(|path| path.to_string_lossy().to_string())
        .collect())
}

fn is_supported_media(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|extension| extension.to_str())
            .unwrap_or_default()
            .to_ascii_lowercase()
            .as_str(),
        "jpg"
            | "jpeg"
            | "png"
            | "webp"
            | "bmp"
            | "gif"
            | "tif"
            | "tiff"
            | "avif"
            | "mp4"
            | "mov"
            | "mkv"
            | "avi"
            | "webm"
            | "m4v"
            | "mpeg"
            | "mpg"
    )
}
