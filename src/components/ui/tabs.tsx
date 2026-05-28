"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

export interface TabItem {
  value: string;
  label: string;
  content: React.ReactNode;
}

export function Tabs({
  defaultValue,
  items,
  queryKey,
}: {
  defaultValue: string;
  items: TabItem[];
  queryKey?: string;
}) {
  const [active, setActive] = useState(defaultValue);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const validValues = useMemo(() => new Set(items.map((item) => item.value)), [items]);

  useEffect(() => {
    setActive(defaultValue);
  }, [defaultValue]);

  function onTabChange(value: string) {
    setActive(value);
    if (!queryKey) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set(queryKey, value);
    router.replace(`${pathname}?${next.toString()}`);
  }

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-lg border border-default bg-[var(--surface)] p-1">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => onTabChange(item.value)}
            className={cn(
              "rounded-md px-3 py-2 text-sm font-medium transition",
              active === item.value
                ? "bg-[var(--primary)] text-[var(--primary-contrast)]"
                : "text-muted hover:bg-[var(--surface-2)]",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div>{items.find((item) => item.value === active || (!validValues.has(active) && item.value === defaultValue))?.content}</div>
    </div>
  );
}
