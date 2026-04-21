"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { CATEGORY_OPTIONS, categoryStyle } from "@/lib/categories";

export default function CategoryPicker({
  value, onChange, placeholder = "e.g. Groceries, Utilities",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside.
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return CATEGORY_OPTIONS;
    return CATEGORY_OPTIONS.filter(o => o.name.toLowerCase().includes(q));
  }, [value]);

  const style = value.trim() ? categoryStyle(value) : null;

  const exactMatch = useMemo(
    () => CATEGORY_OPTIONS.some(o => o.name.toLowerCase() === value.trim().toLowerCase()),
    [value],
  );
  const showAddNew = value.trim().length > 0 && !exactMatch;

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        {style && (
          <div
            className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-sm pointer-events-none"
            style={{ background: style.bg }}
          >
            <span>{style.emoji}</span>
          </div>
        )}
        <input
          className={`input ${style ? "pl-11" : ""} pr-9`}
          placeholder={placeholder}
          value={value}
          onChange={e => { onChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
        />
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-muted hover:text-ink"
          aria-label="Toggle category list"
          tabIndex={-1}
        >
          ▾
        </button>
      </div>

      {open && (
        <div className="absolute top-full mt-1 w-full z-20 bg-white border border-line rounded-lg shadow-lg max-h-64 overflow-auto">
          {showAddNew && (
            <button
              type="button"
              onMouseDown={e => { e.preventDefault(); setOpen(false); }}
              className="w-full text-left px-3 py-2 hover:bg-brand-light border-b border-line flex items-center gap-2"
            >
              <span className="text-xs text-muted">Use new category:</span>
              <span className="font-medium text-ink truncate">{value.trim()}</span>
            </button>
          )}
          {filtered.length === 0 && !showAddNew && (
            <div className="px-3 py-3 text-sm text-muted">No matches.</div>
          )}
          {filtered.map(o => (
            <button
              key={o.name}
              type="button"
              onMouseDown={e => { e.preventDefault(); onChange(o.name); setOpen(false); }}
              className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-3"
            >
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0"
                style={{ background: o.bg }}
              >
                {o.emoji}
              </span>
              <span className="text-ink">{o.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
