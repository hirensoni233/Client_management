import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const WORK_STATUS_COLORS: Record<string, string> = {
  "Not Started": "bg-zinc-100 text-zinc-700",
  "Documents Pending": "bg-amber-100 text-amber-800",
  "In Progress": "bg-sky-100 text-sky-800",
  "Ready for Review": "bg-violet-100 text-violet-800",
  Filed: "bg-emerald-100 text-emerald-800",
  "On Hold": "bg-orange-100 text-orange-800",
  "Not Applicable": "bg-slate-100 text-slate-700",
};

export function formatBytes(size: number) {
  if (!size) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(size) / Math.log(1024));
  return `${(size / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

export function getCurrentAy() {
  const now = new Date();
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
}
