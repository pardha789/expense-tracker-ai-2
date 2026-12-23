"use client";

import qrcode from "qrcode-generator";
import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_QR_LENGTH } from "@/lib/cloud/share";
import { Icon } from "../icons";
import { Modal } from "./modal";

export interface ShareInfo {
  url: string;
  title: string;
  includesExpenses: boolean;
}

export function ShareDialog({ share, onClose }: { share: ShareInfo; onClose: () => void }) {
  const { url, title, includesExpenses } = share;
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const isLocal = /^(localhost|127\.|\[::1\])/.test(new URL(url).hostname);

  useEffect(() => {
    if (copied !== "yes") return;
    const timer = setTimeout(() => setCopied("no"), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      input.current?.select();
      setCopied("failed");
    }
  };

  return (
    <Modal title="Your link is ready" onClose={onClose}>
      <p className="text-sm text-muted">{title}</p>
      <div className="mt-3 flex gap-2">
        <input
          ref={input}
          className="field"
          readOnly
          aria-label="Share link"
          value={url}
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className="btn-primary" onClick={copy}>
          <Icon name={copied === "yes" ? "check" : "link"} />
          {copied === "yes" ? "Copied" : "Copy"}
        </button>
      </div>
      {copied === "failed" && (
        <p role="alert" className="mt-2 text-sm text-danger">
          Your browser blocked copying. The link is selected, so you can copy it yourself.
        </p>
      )}

      {url.length <= MAX_QR_LENGTH ? (
        <QrCode text={url} />
      ) : (
        <p className="mt-4 rounded-lg bg-subtle p-3 text-sm">
          This link is too long for a QR code. Leave out individual expenses to get one.
        </p>
      )}

      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>
          Anyone with the link can see {includesExpenses ? "these totals and expenses" : "these totals"}.
          It can’t be switched off later.
        </li>
        <li>The report is inside the link itself, so it won’t change when your expenses do.</li>
        {isLocal && <li>This app is running on localhost, so the link only opens on this computer.</li>}
      </ul>
    </Modal>
  );
}

function QrCode({ text }: { text: string }) {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, "L");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = "";
    for (let y = 0; y < count; y++)
      for (let x = 0; x < count; x++) if (qr.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    // Scanners need four empty modules on every side.
    return { path: d, size: count + 8 };
  }, [text]);
  return (
    // Always dark on white, because many scanners can't read inverted codes.
    <svg
      role="img"
      aria-label="QR code for the share link"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="mx-auto mt-4 w-full max-w-64 rounded-lg border border-line bg-white"
    >
      <path d={path} fill="#000" />
    </svg>
  );
}
