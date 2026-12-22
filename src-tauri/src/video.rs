use serde::Serialize;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
#[derive(Serialize)]
pub struct VideoInfo {
    path: String,
    filename: String,
    size_bytes: u64,
    duration_seconds: Option<f64>,
    width: Option<u32>,
    height: Option<u32>,
    video_codec: Option<String>,
    audio_codec: Option<String>,
}

#[derive(Serialize)]
pub struct MediaResult {
    path: String,
    filename: String,
    size_bytes: u64,
    optimized: bool,
}

struct VideoProcessOptions {
    input: PathBuf,
    output_directory: PathBuf,
    output_format: String,
    quality: u8,
    threads: u8,
    keep_larger: bool,
    ffmpeg_path: PathBuf,
    ffprobe_path: PathBuf,
}

#[tauri::command]
pub(crate) async fn probe_video(app: tauri::AppHandle, path: String) -> Result<VideoInfo, String> {
    let ffprobe_path = crate::tools::resolve_tool(&app, "ffprobe");
    tauri::async_runtime::spawn_blocking(move || {
        probe_video_sync(PathBuf::from(path), &ffprobe_path)
    })
    .await
    .map_err(|error| format!("Video probe task failed: {error}"))?
}

fn probe_video_sync(path: PathBuf, ffprobe_path: &Path) -> Result<VideoInfo, String> {
    let mut command = Command::new(ffprobe_path);
    command
        .args([
            "-v",
            "error",
            "-show_entries",
            "format=duration:stream=codec_type,codec_name,width,height",
            "-of",
            "json",
        ])
        .arg(&path);
    crate::tools::hide_console(&mut command);
    let output = command.output().map_err(|error| {
        if error.kind() == ErrorKind::NotFound {
            "FFprobe is required for video support. Install FFmpeg/FFprobe and add them to PATH."
                .to_string()
        } else {
            format!("Unable to start FFprobe: {error}")
        }
    })?;
    if !output.status.success() {
        return Err(format!(
            "FFprobe could not read {}: {}",
            path.file_name().unwrap_or_default().to_string_lossy(),
            String::from_utf8_lossy(&output.stderr).trim()
        ));
    }

    let probe: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|error| format!("FFprobe returned invalid data: {error}"))?;
    let streams = probe["streams"].as_array().cloned().unwrap_or_default();
    let video_stream = streams
        .iter()
        .find(|stream| stream["codec_type"].as_str() == Some("video"));
    let audio_stream = streams
        .iter()
        .find(|stream| stream["codec_type"].as_str() == Some("audio"));
    let metadata =
        fs::metadata(&path).map_err(|error| format!("Unable to read video file: {error}"))?;

    Ok(VideoInfo {
        filename: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string(),
        path: path.to_string_lossy().to_string(),
        size_bytes: metadata.len(),
        duration_seconds: probe["format"]["duration"]
            .as_str()
            .and_then(|value| value.parse().ok()),
        width: video_stream
            .and_then(|stream| stream["width"].as_u64())
            .map(|value| value as u32),
        height: video_stream
            .and_then(|stream| stream["height"].as_u64())
            .map(|value| value as u32),
        video_codec: video_stream
            .and_then(|stream| stream["codec_name"].as_str())
            .map(str::to_string),
        audio_codec: audio_stream
            .and_then(|stream| stream["codec_name"].as_str())
            .map(str::to_string),
    })
}

#[tauri::command]
pub(crate) async fn process_video(
    app: tauri::AppHandle,
    path: String,
    output_directory: String,
    output_format: String,
    quality: u8,
    threads: u8,
    keep_larger: bool,
) -> Result<MediaResult, String> {
    let ffmpeg_path = crate::tools::resolve_tool(&app, "ffmpeg");
    let ffprobe_path = crate::tools::resolve_tool(&app, "ffprobe");
    tauri::async_runtime::spawn_blocking(move || {
        process_video_sync(VideoProcessOptions {
            input: PathBuf::from(path),
            output_directory: PathBuf::from(output_directory),
            output_format,
            quality,
            threads,
            keep_larger,
            ffmpeg_path,
            ffprobe_path,
        })
    })
    .await
    .map_err(|error| format!("Video processing task failed: {error}"))?
}

fn process_video_sync(options: VideoProcessOptions) -> Result<MediaResult, String> {
    let VideoProcessOptions {
        input,
        output_directory,
        output_format,
        quality,
        threads,
        keep_larger,
        ffmpeg_path,
        ffprobe_path,
    } = options;
    let format = output_format.to_ascii_lowercase();
    let (extension, codec, audio_codec) = match format.as_str() {
        "mp4" => ("mp4", "libx264", "aac"),
        "mkv" => ("mkv", "libx264", "aac"),
        "webm" => ("webm", "libvpx-vp9", "libopus"),
        _ => return Err(format!("Unsupported video output format: {output_format}")),
    };
    let input_size = fs::metadata(&input)
        .map_err(|error| format!("Unable to read input video: {error}"))?
        .len();
    fs::create_dir_all(&output_directory)
        .map_err(|error| format!("Unable to create output directory: {error}"))?;
    let stem = input.file_stem().unwrap_or_default().to_string_lossy();
    let output = crate::paths::reserve_output_path(&output_directory, &stem, extension)?;
    let quality = quality.clamp(1, 100);
    let crf = match format.as_str() {
        "webm" => ((100 - quality as u16) * 63 / 100).to_string(),
        _ => ((100 - quality as u16) * 51 / 100).to_string(),
    };
    let mut command = Command::new(ffmpeg_path);
    crate::tools::hide_console(&mut command);
    command.args(["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-i"]);
    command
        .arg(&input)
        .args(["-map", "0:v:0", "-map", "0:a?", "-map_metadata", "0"])
        .args(["-c:v", codec, "-crf", &crf, "-threads"])
        .arg(threads.clamp(1, 16).to_string());
    if format == "webm" {
        command.args(["-b:v", "0", "-deadline", "realtime", "-cpu-used", "5"]);
    } else {
        command.args(["-preset", "veryfast", "-pix_fmt", "yuv420p"]);
    }
    command.args(["-c:a", audio_codec, "-b:a", "128k"]);
    if format == "mp4" {
        command.args(["-movflags", "+faststart"]);
    }
    command
        .arg(&output)
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    let ffmpeg_result = command.output();
    let ffmpeg_result = match ffmpeg_result {
        Ok(result) if result.status.success() => Ok(()),
        Ok(result) => Err(format!(
            "FFmpeg could not process {}: {}",
            input.file_name().unwrap_or_default().to_string_lossy(),
            String::from_utf8_lossy(&result.stderr).trim()
        )),
        Err(error) if error.kind() == ErrorKind::NotFound => Err(
            "FFmpeg is required for video processing. Install FFmpeg and add it to PATH."
                .to_string(),
        ),
        Err(error) => Err(format!("Unable to run FFmpeg: {error}")),
    };
    if let Err(error) = ffmpeg_result {
        let _ = fs::remove_file(&output);
        return Err(error);
    }

    let output_info = match probe_video_sync(output.clone(), &ffprobe_path) {
        Ok(info) => info,
        Err(error) => {
            let _ = fs::remove_file(&output);
            return Err(format!("Unable to verify FFmpeg output: {error}"));
        }
    };
    if output_info.width.is_none() || output_info.height.is_none() {
        let _ = fs::remove_file(&output);
        return Err("FFmpeg output did not contain a valid video stream.".to_string());
    }
    let output_size = output_info.size_bytes;
    if !keep_larger && output_size >= input_size {
        fs::remove_file(&output).map_err(|error| error.to_string())?;
        return Ok(MediaResult {
            filename: input
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .to_string(),
            path: input.to_string_lossy().to_string(),
            size_bytes: input_size,
            optimized: false,
        });
    }
    Ok(MediaResult {
        filename: output
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string(),
        path: output.to_string_lossy().to_string(),
        size_bytes: output_size,
        optimized: true,
    })
}
