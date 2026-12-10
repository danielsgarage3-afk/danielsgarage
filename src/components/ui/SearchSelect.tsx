"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { matchesSmartSearch } from "@/lib/textSearch";

export interface SelectOption {
  value: string | number;
  label: string;
}

interface SearchSelectProps {
  options: SelectOption[];
  value: string | number | null | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
}

export default function SearchSelect({
  options,
  value,
  onChange,
  placeholder = "Seleccione una opción",
  disabled = false,
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const selected = useMemo(
    () => options.find((o) => String(o.value) === String(value ?? "")),
    [options, value]
  );

  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    return options.filter((o) => matchesSmartSearch(o.label, query));
  }, [options, query]);

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-800 outline-none transition focus:border-[#ff5500] focus:ring-2 focus:ring-[#ff5500]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
      >
        <span className={selected ? "text-slate-800" : "text-slate-400"}>
          {selected ? selected.label : placeholder}
        </span>
        <i className="fa-solid fa-chevron-down text-xs text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-[1100] mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar..."
              autoFocus
              className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-[#ff5500]"
            />
          </div>
          <ul className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-center text-xs text-slate-500">
                No se encontraron resultados
              </li>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.value) === String(value ?? "");
                return (
                  <li
                    key={opt.value}
                    onClick={() => {
                      onChange(String(opt.value));
                      setOpen(false);
                    }}
                    className={`cursor-pointer px-3 py-2 text-sm transition-colors ${
                      isSelected
                        ? "bg-[#ff5500] font-medium text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
