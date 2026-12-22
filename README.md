# Pixora

### Professional Media Optimization Studio

**Compress. Convert. Optimize.**

Pixora is a desktop application developed by **Degvora** for optimizing and converting images and videos. It brings powerful media processing capabilities into one simple, modern interface, allowing users to process individual files or entire folders in a single batch.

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

Windows releases bundle FFmpeg and FFprobe. For Windows development builds, keep `ffmpeg.exe` and `ffprobe.exe` in `src-tauri/resources/ffmpeg/`. Pixora falls back to tools on `PATH` when those files are absent.

### Clone the Repository

```bash
git clone https://github.com/hamza-jaffar/Pixora.git
cd Pixora
```

### Install Dependencies

```bash
npm install
```

### Run Development Server

```bash
npm run tauri dev
```

### Build Application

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

## Bug Reports & Feedback

Found a bug or have an idea for improvement?

You are welcome to open an issue in the [GitHub Issues](../../issues) section.

---

## License & Usage Terms

Pixora is proprietary software owned and developed by **Degvora**.

The source code is publicly available for transparency and personal, non-commercial use is permitted under the terms of the included proprietary license.

### What You Can Do
- Download and install Pixora.
- Use Pixora for personal purposes.
- Optimize and convert your personal media files.

### What You Cannot Do Without Written Permission
- Sell or commercially distribute Pixora.
- Use Pixora to provide paid services or generate revenue.
- Redistribute or sublicense the software.
- Copy, modify, or commercially exploit its proprietary components.
- Claim ownership of Pixora or its original source code.

For commercial licensing and permissions, contact Degvora through its official website.

**Full license:** See the [LICENSE](LICENSE) file.

---

## About Degvora

Pixora is developed and maintained by **Degvora**, a software development company focused on building practical software products and digital solutions.

**Website:** [https://degvora.com](https://degvora.com)

**Tagline:** Smart Tech. Seamless Scale.

---

**Pixora — Your media, optimized.**

© 2026 Degvora. All rights reserved.