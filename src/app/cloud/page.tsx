import type { Metadata } from "next";
import { CloudPage } from "@/components/cloud/cloud-page";

export const metadata: Metadata = { title: "Cloud exports" };

export default function Page() {
  return <CloudPage />;
}
