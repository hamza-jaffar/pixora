use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Manager, path::BaseDirectory};

#[cfg(windows)]
pub(crate) fn hide_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;

    command.creation_flags(0x08000000);
}

#[cfg(not(windows))]
pub(crate) fn hide_console(_: &mut Command) {}

pub(crate) fn resolve_tool(app: &AppHandle, name: &str) -> PathBuf {
    let filename = if cfg!(windows) {
        format!("{name}.exe")
    } else {
        name.to_string()
    };

    if let Some(path) = app
        .path()
        .resolve(format!("ffmpeg/{filename}"), BaseDirectory::Resource)
        .ok()
        .filter(|path| path.is_file())
    {
        return path;
    }

    let development_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join("ffmpeg")
        .join(&filename);
    if development_path.is_file() {
        development_path
    } else {
        PathBuf::from(name)
    }
}
