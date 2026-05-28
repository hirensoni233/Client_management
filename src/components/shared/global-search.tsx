"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";

interface SearchResult {
  id: number;
  name: string;
  pan: string;
  mobile: string | null;
  assigned_staff_id: number | null;
}

export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (!query.trim()) {
        setResults([]);
        return;
      }
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const body = await res.json();
        setResults(body.results ?? []);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <div className="relative w-full max-w-md">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <Input
        placeholder="Search client / PAN / mobile"
        className="pl-9"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {results.length > 0 ? (
        <div className="surface absolute z-40 mt-2 max-h-72 w-full overflow-auto rounded-lg border border-default p-2">
          {results.map((result) => (
            <Link
              key={result.id}
              href={`/clients/${result.id}`}
              className="block rounded-md px-2 py-2 hover:bg-[var(--surface-2)]"
            >
              <p className="text-sm font-semibold">{result.name}</p>
              <p className="text-xs text-muted">{result.pan}</p>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
