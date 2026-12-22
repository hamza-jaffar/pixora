import { useMemo } from "react";
import { Archive, CircleGauge, Film, Image as ImageIcon, Layers3 } from "lucide-react";
import type { HistoryItem, Page } from "@/types";
import { formatBytes } from "@/lib/format";
export default function Overview({
  history,
  savedBytes,
  onNavigate,
}: {
  history: HistoryItem[];
  savedBytes: number;
  onNavigate: (page: Page) => void;
}) {
  const averageSavings = useMemo(() => {
    if (!history.length) return 0;
    const percentages = history.map((item) =>
      item.originalSize ? ((item.originalSize - item.outputSize) / item.originalSize) * 100 : 0,
    );
    return percentages.reduce((sum, value) => sum + value, 0) / percentages.length;
  }, [history]);

  const actions: { title: string; subtitle: string; icon: typeof ImageIcon; page: Page }[] = [
    { title: "Optimize Images", subtitle: "Compress image files", icon: ImageIcon, page: "Images" },
    { title: "Compress Videos", subtitle: "Reduce video size", icon: Film, page: "Videos" },
    { title: "Convert Media", subtitle: "Change file formats", icon: Archive, page: "Converter" },
    { title: "Batch Process", subtitle: "Process folders", icon: Layers3, page: "Batch jobs" },
  ];

  return (
    <div className="mx-auto max-w-[1180px] p-3 sm:p-7">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-5 sm:gap-3">
        {[
          ["Files processed", history.length.toString()],
          ["Storage saved", formatBytes(savedBytes)],
          ["Images optimized", history.filter((item) => item.mediaType === "Image").length.toString()],
          ["Videos optimized", history.filter((item) => item.mediaType === "Video").length.toString()],
          ["Average savings", `${averageSavings.toFixed(1)}%`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-white/[0.07] bg-[#171a20] px-4 py-3">
            <div className="text-[11px] text-[#858b96]">{label}</div>
            <div className="mt-2 text-[20px] font-semibold text-[#eff3f7]">{value}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.4fr_1fr] sm:mt-5">
        <section className="rounded-lg border border-white/[0.07] bg-[#171a20] p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[12px] font-semibold">Quick actions</h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.title}
                  onClick={() => onNavigate(action.page)}
                  className="flex h-[72px] items-center rounded-md border border-white/[0.07] px-3 text-left hover:bg-white/[0.035]"
                >
                  <div className="grid size-9 place-items-center rounded-md bg-blue-500/10 text-[#78a8ff]">
                    <Icon className="size-4" />
                  </div>
                  <div className="ml-3">
                    <div className="text-[12px] font-medium">{action.title}</div>
                    <div className="mt-1 text-[10px] text-[#7d838f]">{action.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-lg border border-white/[0.07] bg-[#171a20] p-4">
          <h2 className="text-[12px] font-semibold">Storage savings</h2>
          {history.length ? (
            <div className="mt-8 flex h-24 items-end gap-2">
              {history.slice(-12).map((item, index) => {
                const saving = item.originalSize
                  ? Math.max(((item.originalSize - item.outputSize) / item.originalSize) * 100, 0)
                  : 0;
                return (
                  <div
                    key={index}
                    className="flex-1 rounded-t-sm bg-[#5b86c9]"
                    style={{ height: `${Math.max(8, Math.min(saving, 100))}%`, opacity: 0.55 + index * 0.035 }}
                  />
                );
              })}
            </div>
          ) : (
            <div className="mt-10 text-center">
              <div className="mx-auto grid size-9 place-items-center rounded-md border border-white/[0.07] text-[#747b87]">
                <CircleGauge className="size-4" />
              </div>
              <p className="mt-3 text-[11px] text-[#777d88]">No processed files yet</p>
            </div>
          )}
        </section>
      </div>

      <section className="mt-3 rounded-lg border border-white/[0.07] bg-[#171a20]">
        <div className="flex h-11 items-center border-b border-white/[0.07] px-4">
          <h2 className="text-[12px] font-semibold">Recent activity</h2>
        </div>
        {history.length ? (
          <div>
            {history.slice(0, 6).map((item, index) => (
              <div key={index} className="grid h-12 grid-cols-[minmax(0,1fr)_auto] items-center border-b border-white/[0.05] px-3 text-[11px] last:border-0 sm:grid-cols-[minmax(0,1.6fr)_0.5fr_0.6fr_0.6fr_0.5fr] sm:px-4">
                <span className="truncate">{item.filename}</span>
                <span className="hidden text-[#8d949e] sm:block">{item.mediaType}</span>
                <span className="hidden sm:block">{formatBytes(item.originalSize)}</span>
                <span className="hidden sm:block">{formatBytes(item.outputSize)}</span>
                <span className={item.status === "Completed" ? "text-[#70bd8b]" : item.status === "Unchanged" ? "text-[#a8a16f]" : "text-[#d39b78]"}>{item.status}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid h-28 place-items-center text-[11px] text-[#777d88]">
            Processing activity will appear here
          </div>
        )}
      </section>
    </div>
  );
}
