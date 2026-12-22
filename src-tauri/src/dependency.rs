use serde::Serialize;
use std::path::Path;
use std::process::Command;

#[derive(Serialize)]
pub(crate) struct DependencyStatus {
    ffmpeg: bool,
    ffprobe: bool,
    ffmpeg_version: Option<String>,
    ffprobe_version: Option<String>,
}

fn executable_version(executable: &Path, version_arg: &str) -> Option<String> {
    let mut command = Command::new(executable);
    command.arg(version_arg);
    crate::tools::hide_console(&mut command);
    command
        .output()
        .ok()
        .filter(|output| output.status.success())
        .and_then(|output| {
            let text = String::from_utf8_lossy(&output.stdout);
            text.lines().next().map(str::to_string)
        })
}

#[tauri::command]
pub(crate) fn dependency_status(app: tauri::AppHandle) -> DependencyStatus {
    let ffmpeg_path = crate::tools::resolve_tool(&app, "ffmpeg");
    let ffprobe_path = crate::tools::resolve_tool(&app, "ffprobe");
    let ffmpeg_version = executable_version(&ffmpeg_path, "-version");
    let ffprobe_version = executable_version(&ffprobe_path, "-version");
    DependencyStatus {
        ffmpeg: ffmpeg_version.is_some(),
        ffprobe: ffprobe_version.is_some(),
        ffmpeg_version,
        ffprobe_version,
    }
}
