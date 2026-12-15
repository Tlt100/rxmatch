import type { Metadata } from "next";
import { SecondPlanCheck } from "@/components/second/SecondPlanCheck";

export const metadata: Metadata = { title: "Second Plan Check" };

export default function Page() {
  return <SecondPlanCheck />;
}
