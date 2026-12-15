import type { Metadata } from "next";
import { Wizard } from "@/components/marketplace/Wizard";

export const metadata: Metadata = { title: "Buying my own plan" };

export default function Page() {
  return <Wizard />;
}
