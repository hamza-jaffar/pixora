import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { ChevronDown, FolderOpen, Image as ImageIcon, Plus, WandSparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ActivityEntry, HistoryItem, ImageInfo } from "@/types";
import { formatBytes } from "@/lib/format";
import { storeValue } from "@/lib/preferences";
import { runWithConcurrency } from "@/lib/concurrency";
export default function ImageOptimizer({
  setHistory,
  pickRequest,
}: {
  setHistory: Dispatch<SetStateAction<HistoryItem[]>>;
  pickRequest: number;
}) {
  const [files, setFiles] = useState<ImageInfo[]>([]);
  const [quality, setQuality] = useState(85);
  const [format, setFormat] = useState("webp");
  const [compressionMode, setCompressionMode] = useState<"lossy" | "lossless">("lossy");
  const [outputDirectory, setOutputDirectory] = useState("");
  const [status, setStatus] = useState("");
  const [processing, setProcessing] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [workerCount, setWorkerCount] = useState(
    Math.min(4, Math.max(1, navigator.hardwareConcurrency || 2)),
  );
  const [completedCount, setCompletedCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);

  const updateActivity = (entry: ActivityEntry) => {
    setActivity((current) => {
      const exists = current.some((item) => item.path === entry.path);
      return exists
        ? current.map((item) => item.path === entry.path ? entry : item)
        : [entry, ...current];
    });
  };

  const addFiles = async () => {
    setStatus("");
    setInspecting(true);
    try {
      const selected = await open({
        multiple: true,
        filters: [{ name: "Images", extensions: ["jpg", "jpeg", "png", "webp", "bmp", "gif", "tiff", "tif", "avif"] }],
      });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      const accepted: ImageInfo[] = [];
      const rejected: unknown[] = [];
      for (const path of paths) {
        try {
          accepted.push(await invoke<ImageInfo>("inspect_image", { path }));
        } catch (error) {
          rejected.push(error);
        }
      }
      setFiles((current) => [...current, ...accepted]);
      if (rejected.length) {
        setStatus(`${rejected.length} file${rejected.length === 1 ? "" : "s"} could not be opened. ${String(rejected[0])}`);
      }
    } catch (error) {
      setStatus(`Unable to open image files: ${String(error)}`);
    } finally {
      setInspecting(false);
    }
  };

  useEffect(() => {
    if (pickRequest > 0) void addFiles();
  }, [pickRequest]);

  const chooseOutput = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (typeof selected === "string") {
        setOutputDirectory(selected);
        setStatus("");
      }
    } catch (error) {
      setStatus(`Unable to select an output folder: ${String(error)}`);
    }
  };

  const processFiles = async () => {
    if (!files.length) {
      setStatus("Add at least one image first.");
      return;
    }
    if (!outputDirectory) {
      setStatus("Choose an output folder before processing.");
      return;
    }
    setProcessing(true);
    setCompletedCount(0);
    setActiveCount(0);
    setStatus("");
    const nextHistory = new Array<HistoryItem>(files.length);
    const failures: string[] = [];
    let finished = 0;
    setActivity(files.map((file) => ({
      path: file.path,
      filename: file.filename,
      state: "Queued",
    })));
    try {
      await runWithConcurrency(files, workerCount, async (file, index) => {
        setActiveCount((count) => count + 1);
        updateActivity({ path: file.path, filename: file.filename, state: "Processing" });
        try {
          const result = await invoke<ImageInfo>("optimize_image", {
            options: {
              path: file.path,
              outputDirectory,
              outputFormat: format,
              quality,
              compressionMode,
              keepLarger: false,
              resize: { maxWidth: null, maxHeight: null },
            },
          });
          nextHistory[index] = {
            filename: file.filename,
            mediaType: "Image",
            originalSize: file.size_bytes,
            outputSize: result.size_bytes,
            status: result.optimized ? "Completed" : "Unchanged",
            date: new Date().toISOString(),
          };
          updateActivity({
            path: file.path,
            filename: file.filename,
            state: result.optimized ? "Completed" : "Original kept",
            detail: result.optimized ? formatBytes(result.size_bytes) : "No size reduction",
          });
        } catch (error) {
          failures.push(`${file.filename}: ${String(error)}`);
          nextHistory[index] = {
            filename: file.filename,
            mediaType: "Image",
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
          setStatus(`Processed ${finished} of ${files.length} images`);
        }
      });
      setHistory((current) => {
        const updated = [...nextHistory, ...current];
        storeValue("pixora-history", JSON.stringify(updated));
        return updated;
      });
      setStatus(
        failures.length
          ? `${failures.length} file${failures.length === 1 ? "" : "s"} failed. ${failures[0]}`
          : `${nextHistory.filter((item) => item.status === "Completed").length} optimized; ${nextHistory.filter((item) => item.status === "Unchanged").length} originals kept because their outputs were not smaller.`,
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="grid min-h-full grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="p-3 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-semibold">Source images</h2>
            <p className="mt-1 text-[11px] text-[#7d838f]">JPEG, PNG, WebP, BMP and TIFF</p>
          </div>
          <Button size="sm" className="h-8 px-3" onClick={addFiles} disabled={inspecting || processing}>
            <Plus className="mr-1.5 size-3.5" /> {inspecting ? "Reading images…" : "Add images"}
          </Button>
        </div>
        {files.length ? (
          <div className="overflow-hidden rounded-lg border border-white/[0.07]">
            {files.map((file, index) => (
              <div key={`${file.path}-${index}`} className="grid h-14 grid-cols-[28px_minmax(0,1fr)_28px] items-center border-b border-white/[0.06] px-2 last:border-0 sm:grid-cols-[34px_minmax(0,1fr)_100px_90px_28px] sm:px-3">
                <ImageIcon className="size-4 text-[#779ad1]" />
                <div className="min-w-0">
                  <div className="truncate text-[12px]">{file.filename}</div>
                  <div className="mt-1 text-[10px] text-[#777e89]">
                    {file.width} × {file.height}<span className="sm:hidden"> · {formatBytes(file.size_bytes)} · {file.format}</span>
                  </div>
                </div>
                <span className="hidden text-[11px] text-[#8d949e] sm:block">{formatBytes(file.size_bytes)}</span>
                <span className="hidden text-[10px] uppercase text-[#777e89] sm:block">{file.format}</span>
                <button className="col-start-3 row-start-1 sm:col-auto sm:row-auto" onClick={() => setFiles((current) => current.filter((_, i) => i !== index))} aria-label="Remove file">
                  <X className="size-3.5 text-[#777e89]" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <button
            onClick={addFiles}
            className="grid h-[220px] w-full place-items-center rounded-lg border border-dashed border-white/[0.12] bg-[#15181d] text-center hover:border-blue-400/30"
          >
            <div>
              <div className="mx-auto grid size-11 place-items-center rounded-md border border-white/[0.08] text-[#8a94a3]">
                <FolderOpen className="size-5" />
              </div>
              <div className="mt-3 text-[12px]">Add images to start</div>
              <div className="mt-1 text-[10px] text-[#777d88]">Select one or more files</div>
            </div>
          </button>
        )}
        <section className="mt-4 overflow-hidden rounded-lg border border-white/[0.07] bg-[#171a20]">
          <div className="flex h-10 items-center justify-between border-b border-white/[0.07] px-3">
            <h3 className="text-[11px] font-semibold">Processing log</h3>
            {processing && <span className="text-[10px] text-[#78a8ff]">{activeCount} active · {completedCount}/{files.length} complete</span>}
          </div>
          <div className="max-h-40 overflow-auto">
            {activity.length ? activity.map((entry) => (
              <div key={entry.path} className="flex min-h-9 items-center gap-2 border-b border-white/[0.05] px-3 text-[10px] last:border-0">
                <span className={`size-1.5 shrink-0 rounded-full ${entry.state === "Processing" ? "animate-pulse bg-blue-400" : entry.state === "Failed" ? "bg-red-400" : entry.state === "Completed" ? "bg-green-400" : "bg-amber-400"}`} />
                <span className="min-w-0 flex-1 truncate" title={entry.filename}>{entry.filename}</span>
                <span className="shrink-0 text-[#9299a4]">{entry.state}</span>
                {entry.detail && <span className="max-w-28 truncate text-[#777d88]" title={entry.detail}>{entry.detail}</span>}
              </div>
            )) : (
              <p className="px-3 py-3 text-[10px] text-[#777d88]">Files being processed will appear here.</p>
            )}
          </div>
        </section>
      </div>

      <aside className="border-t border-white/[0.07] bg-[#15181d] p-4 sm:p-5 lg:border-l lg:border-t-0">
        <h2 className="text-[12px] font-semibold">Compression settings</h2>
        <div className="mt-5">
          <label className="text-[11px] text-[#9299a4]">Output format</label>
          <Select
            value={format}
            onValueChange={(value) => {
              if (!value) return;
              setFormat(value);
              if (value === "jpg") setCompressionMode("lossy");
              else if (value !== "webp") setCompressionMode("lossless");
            }}
          >
            <SelectTrigger className="mt-2 h-9 w-full bg-[#1d2026] text-[12px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectItem value="webp">WebP</SelectItem>
              <SelectItem value="jpg">JPEG</SelectItem>
              <SelectItem value="png">PNG</SelectItem>
              <SelectItem value="bmp">BMP</SelectItem>
              <SelectItem value="tiff">TIFF</SelectItem>
            </SelectContent>
          </Select>
        </div>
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
          <p className="mt-2 text-[10px] text-[#777d88]">
            {format === "webp" ? "WebP supports both modes." : format === "jpg" ? "JPEG encoding is always lossy." : `${format.toUpperCase()} encoding is lossless.`}
          </p>
        </div>
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-[#9299a4]">Quality</label>
            <span className="text-[11px] font-medium text-[#78a8ff]">{quality}</span>
          </div>
          <Slider
            value={[quality]}
            min={1}
            max={100}
            disabled={compressionMode !== "lossy" || (format !== "webp" && format !== "jpg")}
            onValueChange={(value) => setQuality(Array.isArray(value) ? value[0] : quality)}
            className="mt-4"
          />
          <p className="mt-2 text-[10px] text-[#777d88]">Quality applies to JPEG and WebP.</p>
          <div className="mt-3 grid grid-cols-3 gap-1">
            {[["High", 95], ["Balanced", 85], ["Small", 65]].map(([label, value]) => (
              <button key={label} onClick={() => setQuality(Number(value))} disabled={compressionMode !== "lossy" || (format !== "webp" && format !== "jpg")} className="h-7 rounded-md border border-white/[0.08] text-[10px] text-[#9299a4] hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-40">
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5">
          <label className="text-[11px] text-[#9299a4]">Output directory</label>
          <button onClick={chooseOutput} className="mt-2 flex h-8 w-full items-center justify-between rounded-md border border-white/[0.10] bg-[#1d2026] px-2 text-[10px] text-[#9299a4]">
            <span className="truncate">{outputDirectory || "Choose an output folder"}</span>
            <ChevronDown className="size-3" />
          </button>
        </div>
        <div className="mt-5">
          <label htmlFor="worker-count" className="text-[11px] text-[#9299a4]">Concurrent workers</label>
          <input
            id="worker-count"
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
          <p className="mt-1 text-[10px] text-[#777d88]">Parallel image jobs (1–8)</p>
        </div>
        {status && <div className="mt-4 text-[10px] text-[#d39b78]">{status}</div>}
        <Button className="mt-6 h-9 w-full px-3" onClick={processFiles} disabled={processing || inspecting}>
          <WandSparkles className="mr-1.5 size-3.5" />
          {processing ? `Processing ${completedCount}/${files.length}…` : "Optimize images"}
        </Button>
      </aside>
    </div>
  );
}
