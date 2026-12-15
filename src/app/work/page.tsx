import type { Metadata } from "next";
import { WorkCompare } from "@/components/plans/WorkCompare";

export const metadata: Metadata = { title: "Choosing my work plan" };

export default function Page() {
  return <WorkCompare />;
}
