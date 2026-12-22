use crate::files::scan_media_sync;
use crate::image_processing::{ImageOptimizeOptions, ResizeOptions, optimize_image_sync};
use image::{ImageBuffer, Rgb, Rgba};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

fn test_directory(name: &str) -> PathBuf {
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("system clock should be after Unix epoch")
        .as_nanos();
    let directory =
        std::env::temp_dir().join(format!("pixora-{name}-{}-{nonce}", std::process::id()));
    fs::create_dir_all(&directory).expect("temporary test directory should be created");
    directory
}

#[test]
fn webp_optimization_saves_smaller_output() {
    let directory = test_directory("webp-compression");
    let input_directory = directory.join("input");
    let output_directory = directory.join("output");
    fs::create_dir_all(&input_directory).expect("input directory should be created");
    let input = input_directory.join("texture.png");
    let image = ImageBuffer::from_fn(256, 256, |x, y| {
        let value = ((x * 73 + y * 199 + x * y * 17) % 256) as u8;
        Rgb([value, value.wrapping_mul(3), value.wrapping_mul(7)])
    });
    image
        .save(&input)
        .expect("test source image should be written");
    let original_size = fs::metadata(&input).expect("source should exist").len();

    let result = optimize_image_sync(
        ImageOptimizeOptions {
            path: input.to_string_lossy().to_string(),
            output_directory: output_directory.to_string_lossy().to_string(),
            output_format: "webp".to_string(),
            quality: 85,
            compression_mode: "lossy".to_string(),
            keep_larger: false,
            resize: ResizeOptions {
                max_width: None,
                max_height: None,
            },
        },
        PathBuf::from("ffmpeg"),
    )
    .expect("WebP image should optimize");

    assert!(result.optimized);
    assert!(result.size_bytes < original_size);
    assert_eq!(image::image_dimensions(result.path).unwrap(), (256, 256));
    fs::remove_dir_all(directory).expect("temporary files should be removed");
}

#[test]
fn keeps_original_when_conversion_would_increase_size() {
    let directory = test_directory("no-growth");
    let input_directory = directory.join("input");
    let output_directory = directory.join("output");
    fs::create_dir_all(&input_directory).expect("input directory should be created");
    let input = input_directory.join("tiny.png");
    ImageBuffer::from_pixel(1, 1, Rgb([20u8, 40, 60]))
        .save(&input)
        .expect("test source image should be written");

    let result = optimize_image_sync(
        ImageOptimizeOptions {
            path: input.to_string_lossy().to_string(),
            output_directory: output_directory.to_string_lossy().to_string(),
            output_format: "png".to_string(),
            quality: 85,
            compression_mode: "lossless".to_string(),
            keep_larger: false,
            resize: ResizeOptions {
                max_width: None,
                max_height: None,
            },
        },
        PathBuf::from("ffmpeg"),
    )
    .expect("PNG image should be inspected");

    assert!(!result.optimized);
    assert_eq!(result.path, input.to_string_lossy().to_string());
    assert_eq!(fs::read_dir(output_directory).unwrap().count(), 0);
    fs::remove_dir_all(directory).expect("temporary files should be removed");
}

#[test]
fn lossless_webp_preserves_alpha_and_pixels() {
    let directory = test_directory("lossless-webp");
    let input_directory = directory.join("input");
    let output_directory = directory.join("output");
    fs::create_dir_all(&input_directory).expect("input directory should be created");
    let input = input_directory.join("transparent.png");
    let source = ImageBuffer::from_fn(24, 24, |x, y| {
        Rgba([x as u8 * 8, y as u8 * 8, (x + y) as u8 * 4, (x * y) as u8])
    });
    source
        .save(&input)
        .expect("test source image should be written");

    let result = optimize_image_sync(
        ImageOptimizeOptions {
            path: input.to_string_lossy().to_string(),
            output_directory: output_directory.to_string_lossy().to_string(),
            output_format: "webp".to_string(),
            quality: 85,
            compression_mode: "lossless".to_string(),
            keep_larger: true,
            resize: ResizeOptions {
                max_width: None,
                max_height: None,
            },
        },
        PathBuf::from("ffmpeg"),
    )
    .expect("lossless WebP conversion should succeed");

    let decoded = image::open(result.path).unwrap().to_rgba8();
    assert_eq!(decoded, source);
    fs::remove_dir_all(directory).expect("temporary files should be removed");
}

#[test]
fn scans_supported_media_recursively() {
    let directory = test_directory("folder-scan");
    let nested = directory.join("nested");
    fs::create_dir_all(&nested).expect("nested folder should be created");
    let image_path = nested.join("image.png");
    ImageBuffer::from_pixel(2, 2, Rgb([10u8, 20, 30]))
        .save(&image_path)
        .expect("test image should be written");
    fs::write(nested.join("notes.txt"), "not media").expect("test file should be written");

    let files = scan_media_sync(vec![directory.to_string_lossy().to_string()])
        .expect("folder scan should succeed");

    assert_eq!(files, vec![image_path.to_string_lossy().to_string()]);
    fs::remove_dir_all(directory).expect("temporary files should be removed");
}
