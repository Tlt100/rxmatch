"use client";

import { useState } from "react";
import { parseMoney } from "@/lib/format";
import type { YesNo } from "@/lib/types";

type Common = { id?: string; label?: string; describedBy?: string };

/**
 * Keeps the typed text, so half-finished input isn't rewritten. Give it a key that changes when the value
 * is replaced from outside, such as after reading a PDF.
 */
export function MoneyInput({ id, label, describedBy, value, onChange }: Common & { value: number | null; onChange: (n: number | null) => void }) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const invalid = text.trim() !== "" && parseMoney(text) === null;
  return (
    <span className="block">
      <span className="relative block">
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
          $
        </span>
        <input
          id={id}
          aria-label={label}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className="field pl-7 aria-[invalid]:border-no"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseMoney(e.target.value));
          }}
        />
      </span>
      {invalid && <span className="mt-1 block text-sm text-no">Enter a number, like 1500.</span>}
    </span>
  );
}

export function YesNoSelect({ id, label, value, onChange }: Common & { value: YesNo; onChange: (v: YesNo) => void }) {
  return (
    <select id={id} aria-label={label} className="field" value={value} onChange={(e) => onChange(e.target.value as YesNo)}>
      <option value="unknown">Unknown</option>
      <option value="yes">Yes</option>
      <option value="no">No</option>
    </select>
  );
}

/** A file button that keeps the real input focusable for keyboard and screen reader users. */
export function PdfButton({ label, busy, onFile }: { label: string; busy: boolean; onFile: (f: File) => void }) {
  return (
    <label className="btn-quiet relative focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-teal">
      {busy ? "Reading…" : label}
      <input
        type="file"
        accept="application/pdf,.pdf"
        className="absolute inset-0 cursor-pointer opacity-0"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
