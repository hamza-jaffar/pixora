import { useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HistoryItem } from "@/types";
import { formatBytes } from "@/lib/format";
import { removeStoredValue } from "@/lib/preferences";
export default function HistoryPage({ history, clear }: { history: HistoryItem[]; clear: () => void }) {
  const [query, setQuery] = useState("");
  const filtered = history.filter((item) => item.filename.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="p-3 sm:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-[280px]">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#777d88]" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search history" className="h-8 w-full rounded-md border border-white/[0.09] bg-[#171a20] pl-8 pr-3 text-[11px] outline-none" />
        </div>
        {history.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => { clear(); removeStoredValue("pixora-history"); }}>
            <Trash2 className="mr-1.5 size-3.5" /> Clear history
          </Button>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border border-white/[0.07]">
        {filtered.length ? filtered.map((item, index) => (
          <div key={index} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center border-b border-white/[0.06] px-3 py-2 text-[11px] last:border-0 sm:grid-cols-[minmax(0,1.5fr)_0.5fr_0.6fr_0.6fr_0.5fr] sm:px-4">
            <span className="truncate">{item.filename}</span>
            <span className="hidden text-[#8d949e] sm:block">{item.mediaType}</span>
            <span className="hidden sm:block">{formatBytes(item.originalSize)}</span>
            <span className="hidden sm:block">{formatBytes(item.outputSize)}</span>
            <span className={item.status === "Completed" ? "text-[#70bd8b]" : "text-[#d39b78]"}>{item.status}</span>
          </div>
        )) : (
          <div className="grid h-32 place-items-center text-[11px] text-[#777d88]">No processing history</div>
        )}
      </div>
    </div>
  );
}
