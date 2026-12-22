# Pixora

### Professional Media Optimization Studio

**Compress. Convert. Optimize.**

Pixora is a desktop application for optimizing and converting images and videos. It brings powerful media processing capabilities into one simple, modern interface, allowing users to process individual files or entire folders in a single batch.

Built with Tauri 2, React, TypeScript, Rust, and FFmpeg.

---

## Features

### Image Optimization
- Compress images with customizable quality settings.
- Support for multiple image formats.
- Convert images between supported formats.
- Balance image quality and file size.
- Batch image processing.

### Video Optimization
- Compress videos using FFmpeg.
- Convert supported video formats.
- Customize video compression quality.
- Optimize multiple videos in one batch.

### Batch Processing
- Select multiple files at once.
- Process entire folders.
- Handle mixed image and video files in one operation.
- View processing results and file-size reductions.

### Modern Desktop Experience
- Clean and intuitive user interface.
- Native desktop application.
- Local media processing.
- No need to upload your media to an online service.

---

## Tech Stack

| Technology | Purpose |
|---|---|
| Tauri 2 | Desktop application framework |
| React | User interface |
| TypeScript | Frontend development |
| Rust | Backend processing |
| FFmpeg | Video processing |
| FFprobe | Media inspection |
| Tailwind CSS | Styling |
| shadcn/ui | UI components |

---

## Installation

### Windows

1. Visit the [Pixora Releases](../../releases) page.
2. Download the latest Windows installer.
3. Run the downloaded `.exe` file.
4. Follow the installation instructions.
5. Launch Pixora.

**Note:** Windows may display a SmartScreen warning if the application is not code-signed. Only proceed if you trust the downloaded release.

---

## Development Setup

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/)
- [Rust](https://www.rust-lang.org/tools/install)
- [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)

Windows releases bundle FFmpeg and FFprobe. For Windows development builds, keep `ffmpeg.exe` and `ffprobe.exe` in `src-tauri/resources/ffmpeg/`; Pixora falls back to tools on `PATH` when those files are absent.

### Clone the repository

```bash
git clone https://github.com/hamza-jaffar/Pixora.git
cd Pixora
```

### Install dependencies

```bash
npm install
```

### Run development server

```bash
npm run tauri dev
```

### Build application

```bash
npm run tauri build
```

The generated Windows installers can be found inside:

```text
src-tauri/target/release/bundle/
```

---

## Project Status

**Version:** 0.5.0

Pixora is currently under active development. Features, performance, and compatibility are continuously being improved.

---

## Roadmap

- [ ] Improve image and video processing performance.
- [ ] Expand format compatibility.
- [ ] Add advanced compression profiles.
- [ ] Improve metadata preservation.
- [ ] Add detailed processing statistics.
- [ ] Explore hardware-accelerated video encoding.
- [ ] Improve cross-platform support.

---

## Contributing

Contributions, suggestions, and bug reports are welcome.

If you find an issue or have an idea for improvement, feel free to open an issue or submit a pull request.

---

## License

See the repository's LICENSE file for licensing information.

---

**Pixora — Your media, optimized.**