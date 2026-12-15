import { isDemoMode } from "@/lib/env";

export function DemoBanner() {
  if (!isDemoMode()) return null;
  return (
    <div role="status" className="border-b-2 border-[#c98a14] bg-warn-bg px-4 py-3 text-center text-lg font-bold text-warn">
      DEMO DATA – not real plans
    </div>
  );
}
