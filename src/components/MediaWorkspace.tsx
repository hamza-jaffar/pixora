import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { ChevronDown, Film, Image as ImageIcon, Plus, WandSparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ActivityEntry, HistoryItem, ImageInfo, WorkspaceMedia } from "@/types";
import { formatBytes } from "@/lib/format";
import { storeValue } from "@/lib/preferences";
import { runWithConcurrency } from "@/lib/concurrency";
export default function MediaWorkspace({
  title,
  kind,
  setHistory,
}: {
  title: string;
  kind: "video" | "converter" | "batch";
  setHistory: Dispatch<SetStateAction<HistoryItem[]>>;
}) {
  const [files, setFiles] = useState<WorkspaceMedia[]>([]);
  const [format, setFormat] = useState(kind === "video" ? "mp4" : "webp");
  const [compressionMode, setCompressionMode] = useState<"lossy" | "lossless">("lossy");
  const [quality, setQuality] = useState(kind === "video" ? 65 : 85);
  const coreCount = Math.max(1, navigator.hardwareConcurrency || 2);
  const defaultWorkerCount = Math.min(2, coreCount);
  const [workerCount, setWorkerCount] = useState(defaultWorkerCount);
  const [encoderThreads, setEncoderThreads] = useState(Math.max(1, Math.min(16, Math.floor(coreCount / defaultWorkerCount))));
  const [outputDirectory, setOutputDirectory] = useState("");
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [processing, setProcessing] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [status, setStatus] = useState("");
  const [ffmpegAvailable, setFfmpegAvailable] = useState<boolean | null>(null);
  const [ffprobeAvailable, setFfprobeAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    invoke<{ ffmpeg: boolean; ffprobe: boolean }>("dependency_status")
      .then((result) => {
        setFfmpegAvailable(result.ffmpeg);
        setFfprobeAvailable(result.ffprobe);
      })
      .catch(() => {
        setFfmpegAvailable(false);
        setFfprobeAvailable(false);
      });
  }, []);

  const updateActivity = (entry: ActivityEntry) => {
    setActivity((current) => {
      const exists = current.some((item) => item.path === entry.path);
      return exists
        ? current.map((item) => item.path === entry.path ? entry : item)
        : [entry, ...current];
    });
  };

  const inspectPaths = async (paths: string[]) => {
    setInspecting(true);
    setStatus("");
    const accepted: WorkspaceMedia[] = [];
    const failures: string[] = [];
    const warnings: string[] = [];
    try {
      for (const path of paths) {
        const filename = path.split(/[\\/]/).pop() || path;
        const isVideo = /\.(mp4|mov|mkv|avi|webm|m4v|mpeg|mpg)$/i.test(filename);
        try {
          if (isVideo) {
            try {
              const info = await invoke<{
                path: string;
                filename: string;
                size_bytes: number;
                duration_seconds: number | null;
                width: number | null;
                height: number | null;
              }>("probe_video", { path });
              accepted.push({
                path: info.path,
                filename: info.filename,
                size_bytes: info.size_bytes,
                mediaType: "Video",
                width: info.width,
                height: info.height,
                durationSeconds: info.duration_seconds,
              });
            } catch (error) {
              const basic = await invoke<{ path: string; filename: string; size_bytes: number }>("inspect_media_file", { path });
              accepted.push({ ...basic, mediaType: "Video" });
              warnings.push(`${filename}: FFprobe details unavailable; FFmpeg is still required to process video.`);
              console.warn(`Could not probe video ${filename}.`, error);
            }
          } else {
            const info = await invoke<ImageInfo>("inspect_image", { path });
            accepted.push({ ...info, mediaType: "Image" });
          }
        } catch (error) {
          failures.push(`${filename}: ${String(error)}`);
        }
      }
      setFiles((current) => {
        const seen = new Set(current.map((file) => file.path));
        return [...current, ...accepted.filter((file) => !seen.has(file.path))];
      });
      if (kind === "converter" && accepted.length) {
        const mediaTypes = new Set(accepted.map((file) => file.mediaType));
        if (mediaTypes.size === 1) setFormat(accepted[0].mediaType === "Video" ? "mp4" : "webp");
      }
      if (failures.length) {
        setStatus(`${failures.length} file${failures.length === 1 ? "" : "s"} could not be inspected. ${failures[0]}`);
      } else if (warnings.length) {
        setStatus(warnings[0]);
      }
    } finally {
      setInspecting(false);
    }
  };

  const chooseFiles = async () => {
    try {
      const extensions = kind === "video"
        ? ["mp4", "mov", "mkv", "avi", "webm", "m4v", "mpeg", "mpg"]
        : ["jpg", "jpeg", "png", "webp", "bmp", "gif", "tif", "tiff", "avif", "mp4", "mov", "mkv", "avi", "webm", "m4v", "mpeg", "mpg"];
      const selected = await open({
        multiple: true,
        filters: [{ name: kind === "video" ? "Videos" : "Supported media", extensions }],
      });
      if (selected) await inspectPaths(Array.isArray(selected) ? selected : [selected]);
    } catch (error) {
      setStatus(`Unable to open selected files: ${String(error)}`);
    }
  };

  const chooseFolders = async () => {
    try {
      const selected = await open({ directory: true, multiple: true });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      const scanned = await invoke<string[]>("scan_media", { paths });
      if (!scanned.length) {
        setStatus("No supported media files were found in the selected folders.");
        return;
      }
      await inspectPaths(scanned);
    } catch (error) {
      setStatus(`Unable to scan selected folders: ${String(error)}`);
    }
  };

  const chooseOutput = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (typeof selected === "string") setOutputDirectory(selected);
    } catch (error) {
      setStatus(`Unable to choose an output folder: ${String(error)}`);
    }
  };

  const processFiles = async () => {
    if (!files.length) {
      setStatus("Add at least one supported file.");
      return;
    }
    if (!outputDirectory) {
      setStatus("Choose an output folder before processing.");
      return;
    }
    if (kind === "converter" && new Set(files.map((file) => file.mediaType)).size > 1) {
      setStatus("Convert images and videos in separate runs.");
      return;
    }

    setProcessing(true);
    setCompletedCount(0);
    setActiveCount(0);
    setStatus("");
    setActivity(files.map((file) => ({ path: file.path, filename: file.filename, state: "Queued" })));
    const records = new Array<HistoryItem>(files.length);
    const failures: string[] = [];
    let finished = 0;

    try {
      await runWithConcurrency(files, workerCount, async (file, index) => {
        setActiveCount((count) => count + 1);
        updateActivity({ path: file.path, filename: file.filename, state: "Processing", detail: "Encoder active" });
        try {
          const result = file.mediaType === "Video"
            ? await invoke<{ path: string; filename: string; size_bytes: number; optimized: boolean }>("process_video", {
                path: file.path,
                outputDirectory,
                outputFormat: kind === "converter" ? format : "mp4",
                quality,
                threads: encoderThreads,
                keepLarger: kind === "converter",
              })
            : await invoke<ImageInfo>("optimize_image", {
                  options: {
                    path: file.path,
                    outputDirectory,
                    outputFormat: kind === "converter" ? format : "webp",
                    quality,
                    compressionMode: kind === "converter" ? compressionMode : "lossy",
                    keepLarger: kind === "converter",
                    resize: { maxWidth: null, maxHeight: null },
                  },
              });
          records[index] = {
            filename: file.filename,
            mediaType: file.mediaType,
            originalSize: file.size_bytes,
            outputSize: result.size_bytes,
            status: result.optimized ? "Completed" : "Unchanged",
            date: new Date().toISOString(),
          };
          updateActivity({
            path: file.path,
            filename: file.filename,
            state: result.optimized ? "Completed" : "Original kept",
            detail: formatBytes(result.size_bytes),
          });
        } catch (error) {
          failures.push(`${file.filename}: ${String(error)}`);
          records[index] = {
            filename: file.filename,
            mediaType: file.mediaType,
            originalSize: file.size_bytes,
            outputSize: file.size_bytes,
            status: "Failed",
            date: new Date().toISOString(),
          };
          updateActivity({
            path: file.path,
            filename: file.filename,
            state: "Failed",
            detail: String(error),
          });
        } finally {
          finished += 1;
          setCompletedCount(finished);
          setActiveCount((count) => count - 1);
          setStatus(`Processed ${finished} of ${files.length} files`);
        }
      });
      setHistory((current) => {
        const updated = [...records, ...current];
        storeValue("pixora-history", JSON.stringify(updated));
        return updated;
      });
      setStatus(failures.length ? `${failures.length} file(s) failed. ${failures[0]}` : "Processing complete.");
    } finally {
      setProcessing(false);
    }
  };

  const converterHasVideos = kind === "converter" && files.some((file) => file.mediaType === "Video");
  const converterHasImages = kind === "converter" && files.some((file) => file.mediaType === "Image");
  const outputOptions = converterHasVideos
    ? [["mp4", "MP4"], ["webm", "WebM"], ["mkv", "MKV"]]
    : [["webp", "WebP"], ["jpg", "JPEG"], ["png", "PNG"], ["bmp", "BMP"], ["tiff", "TIFF"]];

  return (
    <div className="grid min-h-full grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="p-3 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-semibold">{title}</h2>
            <p className="mt-1 text-[11px] text-[#7d838f]">
              {kind === "batch" ? "Optimize mixed media files and folders" : kind === "converter" ? "Convert images or videos" : "Compress video files"}
            </p>
            {(kind === "video" || files.some((file) => file.mediaType === "Video")) && (
              <p className={`mt-1 text-[10px] ${ffmpegAvailable === false || ffprobeAvailable === false ? "text-[#d39b78]" : "text-[#777d88]"}`}>
                FFmpeg: {ffmpegAvailable === null ? "checking…" : ffmpegAvailable ? "ready" : "not found"} ·
                {" "}FFprobe: {ffprobeAvailable === null ? "checking…" : ffprobeAvailable ? "ready" : "not found"}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {kind === "batch" && <Button size="sm" variant="outline" className="h-8 px-3" onClick={chooseFolders} disabled={inspecting || processing}>Add folders</Button>}
            <Button size="sm" className="h-8 px-3" onClick={chooseFiles} disabled={inspecting || processing}>
              <Plus className="mr-1.5 size-3.5" /> {inspecting ? "Reading…" : "Add files"}
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-white/[0.07] bg-[#171a20]">
          {files.length ? files.map((file) => (
            <div key={file.path} className="grid min-h-14 grid-cols-[34px_1fr_110px_28px] items-center border-b border-white/[0.05] px-3 last:border-0">
              {file.mediaType === "Video" ? <Film className="size-4 text-[#779ad1]" /> : <ImageIcon className="size-4 text-[#779ad1]" />}
              <div className="min-w-0">
                <div className="truncate text-[12px]" title={file.path}>{file.filename}</div>
                <div className="mt-1 text-[10px] text-[#777e89]">
                  {file.width && file.height ? `${file.width} × ${file.height} · ` : ""}
                  {file.durationSeconds ? `${Math.round(file.durationSeconds)} sec · ` : ""}
                  {file.mediaType}
                </div>
              </div>
              <span className="text-[11px] text-[#8d949e]">{formatBytes(file.size_bytes)}</span>
              <button onClick={() => setFiles((current) => current.filter((entry) => entry.path !== file.path))} aria-label={`Remove ${file.filename}`}>
                <X className="size-3.5 text-[#777e89]" />
              </button>
            </div>
          )) : (
            <div className="grid h-40 place-items-center text-center">
              <div className="text-[11px] text-[#777d88]">
                {kind === "video" ? "Choose video files to optimize." : kind === "batch" ? "Add files or recursively scan folders." : "Choose files of one media type per conversion."}
              </div>
            </div>
          )}
        </div>

        <section className="mt-4 overflow-hidden rounded-lg border border-white/[0.07] bg-[#171a20]">
          <div className="flex h-10 items-center justify-between border-b border-white/[0.07] px-3">
            <h3 className="text-[11px] font-semibold">Processing log</h3>
            {processing && <span className="text-[10px] text-[#78a8ff]">{activeCount} active · {completedCount}/{files.length} complete</span>}
          </div>
          <div className="max-h-44 overflow-auto">
            {activity.length ? activity.map((entry) => (
              <div key={entry.path} className="flex min-h-9 items-center gap-2 border-b border-white/[0.05] px-3 text-[10px] last:border-0">
                <span className={`size-1.5 shrink-0 rounded-full ${entry.state === "Processing" ? "animate-pulse bg-blue-400" : entry.state === "Failed" ? "bg-red-400" : entry.state === "Completed" ? "bg-green-400" : "bg-amber-400"}`} />
                <span className="min-w-0 flex-1 truncate" title={entry.path}>{entry.filename}</span>
                <span className="shrink-0 text-[#9299a4]">{entry.state}</span>
                {entry.detail && <span className="max-w-40 truncate text-[#777d88]" title={entry.detail}>{entry.detail}</span>}
              </div>
            )) : <p className="px-3 py-3 text-[10px] text-[#777d88]">The active file and results will appear here.</p>}
          </div>
        </section>
      </div>

      <aside className="border-t border-white/[0.07] bg-[#15181d] p-4 sm:p-5 lg:border-l lg:border-t-0">
        <h2 className="text-[12px] font-semibold">{kind === "converter" ? "Conversion settings" : "Processing settings"}</h2>
        {kind === "converter" ? (
          <div className="mt-5">
            <label className="text-[11px] text-[#9299a4]">Output format</label>
            <Select
              value={format}
              onValueChange={(value) => {
                if (!value) return;
                setFormat(value);
                if (value === "jpg") setCompressionMode("lossy");
                else if (value !== "webp" && !["mp4", "webm", "mkv"].includes(value)) setCompressionMode("lossless");
              }}
            >
              <SelectTrigger className="mt-2 h-9 w-full bg-[#1d2026] text-[12px]" disabled={converterHasImages && converterHasVideos}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                {outputOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
            {converterHasImages && converterHasVideos && <p className="mt-2 text-[10px] text-[#d39b78]">Separate images and videos before converting.</p>}
          </div>
        ) : (
          <div className="mt-5 rounded-md border border-white/[0.08] bg-[#1d2026] px-3 py-2 text-[11px] text-[#9299a4]">
            {kind === "video" ? "Output: MP4 · H.264" : "Images → WebP · Videos → MP4"}
          </div>
        )}

        {converterHasImages && !converterHasVideos && (
          <div className="mt-5">
            <label className="text-[11px] text-[#9299a4]">Compression type</label>
            <Select value={compressionMode} onValueChange={(value) => { if (value === "lossy" || value === "lossless") setCompressionMode(value); }}>
              <SelectTrigger className="mt-2 h-9 w-full bg-[#1d2026] text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectItem value="lossy" disabled={format !== "webp" && format !== "jpg"}>Lossy</SelectItem>
                <SelectItem value="lossless" disabled={format === "jpg"}>Lossless</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-[#9299a4]">Quality</label>
            <span className="text-[11px] font-medium text-[#78a8ff]">{quality}</span>
          </div>
          <Slider value={[quality]} min={1} max={100} onValueChange={(value) => setQuality(Array.isArray(value) ? value[0] : quality)} className="mt-4" />
          <p className="mt-2 text-[10px] text-[#777d88]">Higher quality can take longer and make larger files.</p>
        </div>

        <div className="mt-5">
          <label htmlFor={`media-workers-${kind}`} className="text-[11px] text-[#9299a4]">Concurrent workers</label>
          <input
            id={`media-workers-${kind}`}
            type="number"
            min={1}
            max={8}
            value={workerCount}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isInteger(value) && value >= 1 && value <= 8) setWorkerCount(value);
            }}
            className="mt-2 h-8 w-full rounded-md border border-white/[0.10] bg-[#1d2026] px-2 text-[11px] outline-none"
          />
          <p className="mt-1 text-[10px] text-[#777d88]">Files processed at the same time (1–8)</p>
        </div>

        {(kind === "video" || files.some((file) => file.mediaType === "Video")) && (
          <div className="mt-4">
            <label htmlFor={`media-encoder-threads-${kind}`} className="text-[11px] text-[#9299a4]">Encoder threads per video</label>
            <input
              id={`media-encoder-threads-${kind}`}
              type="number"
              min={1}
              max={16}
              value={encoderThreads}
              onChange={(event) => {
                const value = Number(event.target.value);
                if (Number.isInteger(value) && value >= 1 && value <= 16) setEncoderThreads(value);
              }}
              className="mt-2 h-8 w-full rounded-md border border-white/[0.10] bg-[#1d2026] px-2 text-[11px] outline-none"
            />
          </div>
        )}
        <div className="mt-5">
          <label className="text-[11px] text-[#9299a4]">Output directory</label>
          <button onClick={chooseOutput} className="mt-2 flex h-8 w-full items-center justify-between rounded-md border border-white/[0.10] bg-[#1d2026] px-2 text-[10px] text-[#9299a4]">
            <span className="truncate">{outputDirectory || "Choose an output folder"}</span>
            <ChevronDown className="size-3" />
          </button>
        </div>

        {status && <p className="mt-4 max-h-24 overflow-auto text-[10px] text-[#d39b78]">{status}</p>}
        <Button className="mt-6 h-9 w-full px-3" onClick={processFiles} disabled={processing || inspecting}>
          <WandSparkles className="mr-1.5 size-3.5" />
          {processing ? `Processing ${completedCount}/${files.length}…` : kind === "converter" ? "Convert files" : kind === "batch" ? "Run batch" : "Compress videos"}
        </Button>
      </aside>
    </div>
  );
}
