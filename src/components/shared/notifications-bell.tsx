"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface NotificationItem {
  id: number;
  title: string;
  description: string | null;
  read: boolean;
  created_at: string;
}

export function NotificationsBell({ initial }: { initial: NotificationItem[] }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(initial);

  useEffect(() => {
    setItems(initial);
  }, [initial]);

  const unread = items.filter((item) => !item.read).length;

  async function markRead(id: number) {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
  }

  async function clearAll() {
    await fetch("/api/notifications/clear", { method: "POST" });
    setItems([]);
  }

  return (
    <div className="relative">
      <Button size="icon" variant="outline" aria-label="Notifications" onClick={() => setOpen((v) => !v)}>
        <Bell size={18} />
      </Button>
      {unread > 0 ? (
        <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
          {unread}
        </span>
      ) : null}

      {open ? (
        <div className="surface absolute right-0 z-40 mt-2 w-80 rounded-xl border border-default p-3">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="font-semibold">Notifications</h4>
            <button className="text-xs text-muted hover:underline" onClick={clearAll}>
              Clear all
            </button>
          </div>
          <div className="max-h-80 space-y-2 overflow-auto">
            {items.length === 0 ? <p className="text-sm text-muted">No recent notifications.</p> : null}
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => markRead(item.id)}
                className={`w-full rounded-lg border p-2 text-left ${item.read ? "opacity-70" : ""}`}
              >
                <p className="text-sm font-semibold">{item.title}</p>
                {item.description ? <p className="text-xs text-muted">{item.description}</p> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
