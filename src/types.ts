export type Page = "Overview" | "Images" | "Videos" | "Converter" | "Batch jobs" | "History" | "Settings";

export type ImageInfo = {
  path: string;
  filename: string;
  width: number;
  height: number;
  size_bytes: number;
  format: string;
  optimized: boolean;
};

export type HistoryItem = {
  filename: string;
  mediaType: "Image" | "Video";
  originalSize: number;
  outputSize: number;
  status: "Completed" | "Unchanged" | "Failed";
  date: string;
};

export type ActivityState = "Queued" | "Processing" | "Completed" | "Original kept" | "Failed";

export type ActivityEntry = {
  path: string;
  filename: string;
  state: ActivityState;
  detail?: string;
};

export type WorkspaceMedia = {
  path: string;
  filename: string;
  size_bytes: number;
  mediaType: "Image" | "Video";
  durationSeconds?: number | null;
  width?: number | null;
  height?: number | null;
};