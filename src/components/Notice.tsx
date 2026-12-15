import type { ReactNode } from "react";

const TONES = {
  info: "border-line bg-mist",
  warn: "border-[#e3c27a] bg-warn-bg",
  error: "border-[#e2a6a6] bg-no-bg",
};

export function Notice({ tone = "info", alert = false, children }: { tone?: keyof typeof TONES; alert?: boolean; children: ReactNode }) {
  return (
    <div role={alert ? "alert" : undefined} className={`rounded-md border p-4 text-navy ${TONES[tone]}`}>
      {children}
    </div>
  );
}
