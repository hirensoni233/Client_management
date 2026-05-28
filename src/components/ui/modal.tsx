"use client";

import { useEffect } from "react";

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    if (open) {
      document.addEventListener("keydown", onEsc);
    }

    return () => document.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-3"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="surface max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl border border-default"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="border-b border-default px-4 py-3">
          <h3 className="text-lg font-semibold">{title}</h3>
        </header>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
