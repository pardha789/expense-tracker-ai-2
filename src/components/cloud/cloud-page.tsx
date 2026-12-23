"use client";

import { useCallback, useState } from "react";
import type { ServiceId } from "@/lib/cloud/destinations";
import { useExpenses } from "../expenses-provider";
import { EmptyState, LoadingState } from "../states";
import { Activity } from "./activity";
import { useCloud } from "./cloud-provider";
import { Composer } from "./composer";
import { ConnectDialog } from "./connect-dialog";
import { Connections } from "./connections";
import { Schedules } from "./schedules";
import { ShareDialog, type ShareInfo } from "./share-dialog";

export function CloudPage() {
  const { status, expenses } = useExpenses();
  const { ready } = useCloud();
  const [connecting, setConnecting] = useState<ServiceId | null>(null);
  const [share, setShare] = useState<ShareInfo | null>(null);
  const closeConnect = useCallback(() => setConnecting(null), []);

  if (status === "unavailable") return null;
  if (status === "loading" || !ready) return <LoadingState />;
  if (expenses.length === 0) return <EmptyState />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Cloud exports</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Downloads and share links work for real. Email and connected services are a demo: nothing is
          sent, and no accounts are used.
        </p>
      </div>
      <Connections onConnect={setConnecting} />
      <Composer onConnect={setConnecting} onShare={setShare} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Schedules onConnect={setConnecting} />
        <Activity />
      </div>
      {connecting && <ConnectDialog service={connecting} onClose={closeConnect} />}
      {share && <ShareDialog share={share} onClose={() => setShare(null)} />}
    </div>
  );
}
