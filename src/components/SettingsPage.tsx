import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
export default function SettingsPage() {
  const [dependency, setDependency] = useState<{
    ffmpeg: boolean;
    ffprobe: boolean;
    ffmpeg_version: string | null;
    ffprobe_version: string | null;
  } | null>(null);
  useEffect(() => {
    invoke<typeof dependency>("dependency_status").then(setDependency).catch(() => setDependency(null));
  }, []);

  return (
    <div className="mx-auto max-w-[860px] p-3 sm:p-7">
      <section className="rounded-lg border border-white/[0.07] bg-[#171a20]">
        <div className="border-b border-white/[0.07] px-4 py-3">
          <h2 className="text-[12px] font-semibold">Dependencies</h2>
        </div>
        <div className="grid grid-cols-1 gap-px bg-white/[0.06] sm:grid-cols-2">
          {[
            ["FFmpeg", dependency?.ffmpeg ? "Available" : "Not found", dependency?.ffmpeg_version],
            ["FFprobe", dependency?.ffprobe ? "Available" : "Not found", dependency?.ffprobe_version],
          ].map(([name, status, version]) => (
            <div key={name} className="bg-[#171a20] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[12px]">{name}</span>
                <span className={status === "Available" ? "text-[10px] text-[#70bd8b]" : "text-[10px] text-[#d39b78]"}>{status}</span>
              </div>
              <div className="mt-2 truncate text-[10px] text-[#777d88]">{version || "Install FFmpeg and ensure it is in PATH."}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
