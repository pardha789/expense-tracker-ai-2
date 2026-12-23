import type { Metadata } from "next";
import { SharedReportPage } from "@/components/cloud/shared-report";

export const metadata: Metadata = { title: "Shared report", robots: { index: false } };

export default function Page() {
  return <SharedReportPage />;
}
