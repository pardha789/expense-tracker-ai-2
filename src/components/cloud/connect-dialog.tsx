"use client";

import { useEffect, useState } from "react";
import { SERVICES, type ServiceId } from "@/lib/cloud/destinations";
import { useUI } from "../ui-provider";
import { useCloud } from "./cloud-provider";
import { Modal } from "./modal";

/** Stands in for a service's permission screen. It never asks for account details. */
export function ConnectDialog({ service, onClose }: { service: ServiceId; onClose: () => void }) {
  const { setConnected } = useCloud();
  const { notify } = useUI();
  const [connecting, setConnecting] = useState(false);
  const { label, permission } = SERVICES[service];

  useEffect(() => {
    if (!connecting) return;
    const timer = setTimeout(() => {
      if (setConnected(service, true)) notify(`${label} connected (demo)`);
      else notify(`Couldn’t save the ${label} connection`, { tone: "error" });
      onClose();
    }, 900);
    return () => clearTimeout(timer);
  }, [connecting, service, label, setConnected, notify, onClose]);

  return (
    <Modal title={`Connect ${label}`} onClose={onClose}>
      <p className="text-sm">Expense Tracker would ask for permission to:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>{permission}</li>
        <li>See the name of your account</li>
      </ul>
      <p className="mt-4 rounded-lg bg-subtle p-3 text-sm">
        This is a demo. You won’t sign in, and {label} isn’t contacted.
      </p>
      <button
        type="button"
        className="btn-primary mt-5 w-full"
        disabled={connecting}
        onClick={() => setConnecting(true)}
      >
        {connecting ? "Connecting…" : "Allow and connect"}
      </button>
    </Modal>
  );
}
