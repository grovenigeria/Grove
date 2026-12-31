"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-fetch";
import { NIGERIAN_BANKS } from "@/lib/nigerian-banks";

export interface BankOption {
  code: string;
  name: string;
}

const STATIC_OPTIONS: BankOption[] = NIGERIAN_BANKS.map((b) => ({
  code: b.code,
  name: b.name,
})).sort((a, b) => a.name.localeCompare(b.name));

interface BankSelectProps {
  value: string;
  onChange: (code: string, name: string) => void;
  id?: string;
}

export function BankSelect({ value, onChange, id = "bank-select" }: BankSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [banks, setBanks] = useState<BankOption[]>(STATIC_OPTIONS);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ banks?: BankOption[] }>("/api/payouts/banks")
      .then((res) => {
        if (!active || !res.ok || !Array.isArray(res.data?.banks) || res.data.banks.length === 0) {
          return;
        }
        setBanks(res.data.banks);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selected = useMemo(
    () => banks.find((b) => b.code === value),
    [banks, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return banks;
    return banks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q)
    );
  }, [banks, query]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      queueMicrotask(() => searchRef.current?.focus());
    }
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="nb-input flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-bold"
      >
        <span className="min-w-0 truncate">
          {selected ? selected.name : "Select bank or fintech"}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-[16px] border-[2px] border-[#111] bg-white p-2 shadow-[4px_4px_0_#111]">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bank or fintech (e.g. Kuda, OPay, GTBank)..."
            aria-label="Search Nigerian banks and fintechs"
            className="nb-input mb-2 w-full px-3 py-2 text-xs font-bold"
          />
          <ul
            role="listbox"
            aria-label="Nigerian banks and fintechs"
            className="scroll-neat max-h-60 overflow-y-auto space-y-1"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs font-medium text-[#111]/60">
                No matching bank found.
              </li>
            ) : (
              filtered.map((bank) => {
                const isSelected = bank.code === value;
                return (
                  <li key={bank.code} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(bank.code, bank.name);
                        setOpen(false);
                        setQuery("");
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-xs font-bold cursor-pointer ${
                        isSelected
                          ? "bg-[#7BD389] text-[#111]"
                          : "hover:bg-[#FFF6E5] text-[#111]"
                      }`}
                    >
                      <span className="min-w-0 truncate">{bank.name}</span>
                      <span className="shrink-0 text-[10px] font-bold uppercase text-[#111]/55 tabular-nums">
                        {bank.code}
                      </span>
                    </button>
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
