use image::{GenericImageView, ImageFormat};
use image_webp::{ColorType as WebpColorType, EncoderParams as WebpEncoderParams, WebPEncoder};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
#[derive(Serialize)]
pub(crate) struct ImageInfo {
    pub(crate) path: String,
    pub(crate) filename: String,
    pub(crate) width: u32,
    pub(crate) height: u32,
    pub(crate) size_bytes: u64,
    pub(crate) format: String,
    pub(crate) optimized: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ResizeOptions {
    pub(crate) max_width: Option<u32>,
    pub(crate) max_height: Option<u32>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ImageOptimizeOptions {
    pub(crate) path: String,
    pub(crate) output_directory: String,
    pub(crate) output_format: String,
    pub(crate) quality: u8,
    pub(crate) compression_mode: String,
    pub(crate) keep_larger: bool,
    pub(crate) resize: ResizeOptions,
}

#[tauri::command]
pub(crate) async fn inspect_image(path: String) -> Result<ImageInfo, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_image_sync(path))
        .await
        .map_err(|error| format!("Image inspection task failed: {error}"))?
}

fn inspect_image_sync(path: String) -> Result<ImageInfo, String> {
    let path = PathBuf::from(path);
    let reader = image::ImageReader::open(&path)
        .map_err(|error| format!("Unable to open image: {error}"))?
        .with_guessed_format()
        .map_err(|error| format!("Unable to detect image format: {error}"))?;
    let format = reader.format();
    let (width, height) = reader
        .into_dimensions()
        .map_err(|error| format!("Unable to read image dimensions: {error}"))?;
    let size_bytes = fs::metadata(&path)
        .map_err(|error| error.to_string())?
        .len();
    Ok(ImageInfo {
        filename: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string(),
        path: path.to_string_lossy().to_string(),
        width,
        height,
        size_bytes,
        format: format
            .map(|value| format!("{value:?}"))
            .unwrap_or_else(|| "UNKNOWN".to_string()),
        optimized: false,
    })
}

#[tauri::command]
pub(crate) async fn optimize_image(
    app: tauri::AppHandle,
    options: ImageOptimizeOptions,
) -> Result<ImageInfo, String> {
    let ffmpeg_path = crate::tools::resolve_tool(&app, "ffmpeg");
    tauri::async_runtime::spawn_blocking(move || optimize_image_sync(options, ffmpeg_path))
        .await
        .map_err(|error| format!("Image optimization task failed: {error}"))?
}

pub(crate) fn optimize_image_sync(
    options: ImageOptimizeOptions,
    ffmpeg_path: PathBuf,
) -> Result<ImageInfo, String> {
    let ImageOptimizeOptions {
        path,
        output_directory,
        output_format,
        quality,
        compression_mode,
        keep_larger,
        resize,
    } = options;
    let input = PathBuf::from(path);
    let image = image::open(&input).map_err(|error| format!("Unable to decode image: {error}"))?;
    let (original_width, original_height) = image.dimensions();

    let width_scale = resize
        .max_width
        .map(|width| width.min(original_width) as f32 / original_width as f32)
        .unwrap_or(1.0);
    let height_scale = resize
        .max_height
        .map(|height| height.min(original_height) as f32 / original_height as f32)
        .unwrap_or(1.0);
    let scale = width_scale.min(height_scale).min(1.0);

    let processed = if scale < 1.0 {
        let width = ((original_width as f32 * scale).round().max(1.0)) as u32;
        let height = ((original_height as f32 * scale).round().max(1.0)) as u32;
        image.resize_exact(width, height, image::imageops::FilterType::Lanczos3)
    } else {
        image
    };

    let format = match output_format.to_lowercase().as_str() {
        "jpg" | "jpeg" => ImageFormat::Jpeg,
        "png" => ImageFormat::Png,
        "webp" => ImageFormat::WebP,
        "bmp" => ImageFormat::Bmp,
        "tiff" | "tif" => ImageFormat::Tiff,
        _ => return Err(format!("Unsupported output format: {output_format}")),
    };
    let lossless = match compression_mode.as_str() {
        "lossy" => false,
        "lossless" => true,
        _ => return Err(format!("Unsupported compression mode: {compression_mode}")),
    };
    match (format, lossless) {
        (ImageFormat::Jpeg, true) => {
            return Err("JPEG does not support lossless encoding.".to_string());
        }
        (ImageFormat::Png | ImageFormat::Bmp | ImageFormat::Tiff, false) => {
            return Err(format!(
                "{format:?} output supports lossless encoding only."
            ));
        }
        _ => {}
    }

    let stem = input.file_stem().unwrap_or_default().to_string_lossy();
    let extension = match format {
        ImageFormat::Jpeg => "jpg",
        ImageFormat::Png => "png",
        ImageFormat::WebP => "webp",
        ImageFormat::Bmp => "bmp",
        ImageFormat::Tiff => "tiff",
        _ => "out",
    };
    let output_directory = Path::new(&output_directory);
    fs::create_dir_all(output_directory).map_err(|error| error.to_string())?;
    let output = crate::paths::reserve_output_path(output_directory, &stem, extension)?;

    let quality = quality.clamp(1, 100);
    let encode_result = (|| {
        match format {
            ImageFormat::Jpeg => {
                let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(
                    fs::File::create(&output).map_err(|error| error.to_string())?,
                    quality,
                );
                encoder
                    .encode_image(&processed)
                    .map_err(|error| error.to_string())?;
            }
            ImageFormat::WebP => {
                let rgba = processed.to_rgba8();
                encode_webp(&rgba, &output, quality, lossless, &ffmpeg_path)?;
            }
            _ => processed
                .write_to(
                    &mut fs::File::create(&output).map_err(|error| error.to_string())?,
                    format,
                )
                .map_err(|error| format!("Unable to encode output: {error}"))?,
        }
        Ok::<(), String>(())
    })();

    if let Err(error) = encode_result {
        let _ = fs::remove_file(&output);
        return Err(error);
    }

    let size_bytes = fs::metadata(&output)
        .map_err(|error| error.to_string())?
        .len();
    let original_size = fs::metadata(&input)
        .map_err(|error| error.to_string())?
        .len();
    if !keep_larger && size_bytes >= original_size {
        fs::remove_file(&output).map_err(|error| error.to_string())?;
        let (width, height) = processed.dimensions();
        return Ok(ImageInfo {
            filename: input
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .to_string(),
            path: input.to_string_lossy().to_string(),
            width,
            height,
            size_bytes: original_size,
            format: "Original kept".to_string(),
            optimized: false,
        });
    }

    fn encode_webp(
        image: &image::RgbaImage,
        output: &Path,
        quality: u8,
        lossless: bool,
        ffmpeg_path: &Path,
    ) -> Result<(), String> {
        let mut args = vec![
            "-hide_banner".to_string(),
            "-loglevel".to_string(),
            "error".to_string(),
            "-y".to_string(),
            "-f".to_string(),
            "rawvideo".to_string(),
            "-pix_fmt".to_string(),
            "rgba".to_string(),
            "-s:v".to_string(),
            format!("{}x{}", image.width(), image.height()),
            "-i".to_string(),
            "pipe:0".to_string(),
            "-frames:v".to_string(),
            "1".to_string(),
            "-c:v".to_string(),
            "libwebp".to_string(),
        ];
        if lossless {
            args.extend(["-lossless".to_string(), "1".to_string()]);
        } else {
            args.extend(["-q:v".to_string(), quality.to_string()]);
        }
        args.extend([
            "-compression_level".to_string(),
            "3".to_string(),
            "-threads".to_string(),
            "1".to_string(),
            "-f".to_string(),
            "webp".to_string(),
            output.to_string_lossy().to_string(),
        ]);
        let mut command = Command::new(ffmpeg_path);
        command
            .args(args)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        crate::tools::hide_console(&mut command);
        let ffmpeg = command.spawn();

        match ffmpeg {
            Ok(mut process) => {
                let write_result = process
                    .stdin
                    .take()
                    .ok_or_else(|| "Unable to open FFmpeg input stream".to_string())?
                    .write_all(image.as_raw())
                    .map_err(|error| format!("Unable to provide image data to FFmpeg: {error}"));
                if let Err(error) = write_result {
                    let _ = process.kill();
                    let _ = process.wait();
                    return Err(error);
                }
                let status = process
                    .wait()
                    .map_err(|error| format!("Unable to wait for FFmpeg: {error}"))?;
                if status.success() {
                    Ok(())
                } else {
                    encode_webp_rust(image, output, quality, lossless)
                }
            }
            Err(error) if error.kind() == ErrorKind::NotFound => {
                encode_webp_rust(image, output, quality, lossless)
            }
            Err(error) => Err(format!("Unable to start FFmpeg: {error}")),
        }
    }

    fn encode_webp_rust(
        image: &image::RgbaImage,
        output: &Path,
        quality: u8,
        lossless: bool,
    ) -> Result<(), String> {
        let mut encoder =
            WebPEncoder::new(fs::File::create(output).map_err(|error| error.to_string())?);
        let mut params = WebpEncoderParams::default();
        params.use_lossy = !lossless;
        params.lossy_quality = quality;
        encoder.set_params(params);
        encoder
            .encode(
                image.as_raw(),
                image.width(),
                image.height(),
                WebpColorType::Rgba8,
            )
            .map_err(|error| format!("Unable to encode WebP output: {error}"))
    }

    let (width, height) = processed.dimensions();
    Ok(ImageInfo {
        filename: output
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string(),
        path: output.to_string_lossy().to_string(),
        width,
        height,
        size_bytes,
        format: format!("{format:?}"),
        optimized: true,
    })
}
