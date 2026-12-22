import { useEffect, useState } from "react";
import { Archive, CircleGauge, Clock3, Film, Image as ImageIcon, Layers3, Moon, PanelLeftClose, PanelLeftOpen, Plus, Settings, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import Overview from "@/components/Overview";
import ImageOptimizer from "@/components/ImageOptimizer";
import MediaWorkspace from "@/components/MediaWorkspace";
import HistoryPage from "@/components/HistoryPage";
import SettingsPage from "@/components/SettingsPage";
import type { HistoryItem, Page } from "@/types";
import { getStoredValue, storeValue } from "@/lib/preferences";
import pixoraIcon from "../src-tauri/icons/icon.png";

const navigation: { label: Page; icon: typeof CircleGauge }[] = [
  { label: "Overview", icon: CircleGauge },
  { label: "Images", icon: ImageIcon },
  { label: "Videos", icon: Film },
  { label: "Converter", icon: Archive },
  { label: "Batch jobs", icon: Layers3 },
];
export default function App() {
  const [page, setPage] = useState<Page>("Overview");
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    getStoredValue("pixora-theme") === "light" ? "light" : "dark",
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    getStoredValue("pixora-sidebar-collapsed") === "true" || window.innerWidth <= 640,
  );
  const [imagePickerRequest, setImagePickerRequest] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      return JSON.parse(getStoredValue("pixora-history") || "[]");
    } catch (error) {
      console.warn("Could not read Pixora processing history.", error);
      return [];
    }
  });
  const addMedia = () => {
    setPage("Images");
    setImagePickerRequest((request) => request + 1);
  };

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.dataset.theme = theme;
    storeValue("pixora-theme", theme);
  }, [theme]);

  useEffect(() => {
    storeValue("pixora-sidebar-collapsed", String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  const savedBytes = history.reduce(
    (total, item) => total + Math.max(item.originalSize - item.outputSize, 0),
    0,
  );

  return (
    <div id="pixora-app" data-theme={theme} className="flex h-screen w-full bg-[#111318] text-[#dfe3e8]">
      <aside className={`flex shrink-0 flex-col border-r border-white/[0.07] bg-[#171a20] transition-[width] duration-150 ${sidebarCollapsed ? "w-16" : "w-56"}`}>
        <div className={`flex h-16 items-center ${sidebarCollapsed ? "justify-center px-2" : "px-5"}`}>
          <img src={pixoraIcon} className="size-8 rounded-md" alt="Pixora" />
          {!sidebarCollapsed && <span className="ml-3 text-[15px] font-semibold tracking-[0.08em]">PIXORA</span>}
        </div>

        <nav className={`mt-3 ${sidebarCollapsed ? "px-2" : "px-3"}`}>
          {!sidebarCollapsed && (
            <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#737985]">
              Workspace
            </div>
          )}
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = page === item.label;
            return (
              <button
                key={item.label}
                onClick={() => setPage(item.label)}
                title={sidebarCollapsed ? item.label : undefined}
                aria-label={item.label}
                className={`mb-0.5 flex h-9 w-full items-center rounded-md text-[13px] transition-colors ${sidebarCollapsed ? "justify-center px-0" : "px-3"} ${
                  active
                    ? "bg-[#2a3442] text-[#f3f6fa]"
                    : "text-[#9ba1ab] hover:bg-white/[0.04] hover:text-[#dfe3e8]"
                }`}
              >
                <Icon className={`${sidebarCollapsed ? "" : "mr-3"} size-4 ${active ? "text-[#78a8ff]" : ""}`} />
                {!sidebarCollapsed && item.label}
              </button>
            );
          })}
        </nav>

        <div className={`mt-auto border-t border-white/[0.07] ${sidebarCollapsed ? "p-2" : "p-3"}`}>
          {[
            { label: "History" as Page, icon: Clock3 },
            { label: "Settings" as Page, icon: Settings },
          ].map(({ label, icon: Icon }) => (
            <button
              key={label}
              onClick={() => setPage(label)}
              title={sidebarCollapsed ? label : undefined}
              aria-label={label}
              className={`flex h-9 w-full items-center rounded-md text-[13px] text-[#9ba1ab] hover:bg-white/[0.04] ${sidebarCollapsed ? "justify-center px-0" : "px-3"}`}
            >
              <Icon className={`${sidebarCollapsed ? "" : "mr-3"} size-4`} />
              {!sidebarCollapsed && label}
            </button>
          ))}
          <div className={`mt-2 flex items-center pt-2 text-[11px] text-[#6f7580] ${sidebarCollapsed ? "justify-center" : "justify-between px-3"}`}>
            {!sidebarCollapsed && <span>v0.1.0</span>}
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
            </Button>
          </div>
        </div>
      </aside>

      {!sidebarCollapsed && (
        <button
          className="mobile-sidebar-backdrop"
          onClick={() => setSidebarCollapsed(true)}
          aria-label="Close navigation"
        />
      )}

      <main className={`min-w-0 flex-1 ${sidebarCollapsed ? "mobile-sidebar-collapsed" : ""}`}>
        <header className="flex h-16 items-center justify-between border-b border-white/[0.07] px-3 sm:px-7">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
            <div>
              <h1 className="text-[16px] font-semibold">{page}</h1>
              <p className="mt-0.5 text-[11px] text-[#7c8290]">
                {page === "Overview" ? "Media optimization workspace" : "Pixora Studio"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {page === "Images" ? (
              <Button size="sm" className="h-8 px-3" onClick={addMedia}>
                <Plus className="mr-1.5 size-3.5" />
                Add media
              </Button>
            ) : null}
          </div>
        </header>

        <div className="h-[calc(100vh-64px)] overflow-auto">
          {page === "Overview" && (
            <Overview
              history={history}
              savedBytes={savedBytes}
              onNavigate={setPage}
            />
          )}
          {page === "Images" && (
            <ImageOptimizer setHistory={setHistory} pickRequest={imagePickerRequest} />
          )}
          {page === "Videos" && <MediaWorkspace title="Video Optimizer" kind="video" setHistory={setHistory} />}
          {page === "Converter" && <MediaWorkspace title="Format Converter" kind="converter" setHistory={setHistory} />}
          {page === "Batch jobs" && <MediaWorkspace title="Batch Processing" kind="batch" setHistory={setHistory} />}
          {page === "History" && (
            <HistoryPage history={history} clear={() => setHistory([])} />
          )}
          {page === "Settings" && <SettingsPage />}
        </div>
      </main>
    </div>
  );
}
