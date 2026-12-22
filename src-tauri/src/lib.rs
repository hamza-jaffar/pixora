mod dependency;
mod files;
mod image_processing;
mod paths;
mod tools;
mod video;

#[cfg(test)]
mod tests;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            dependency::dependency_status,
            image_processing::inspect_image,
            image_processing::optimize_image,
            files::inspect_media_file,
            video::probe_video,
            video::process_video,
            files::scan_media
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
