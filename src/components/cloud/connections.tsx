"use client";

import { SERVICE_IDS, SERVICES, type ServiceId } from "@/lib/cloud/destinations";
import { buildReport, type Report } from "@/lib/cloud/reports";
import { jobStage, type Job } from "@/lib/cloud/store";
import { useExpenses } from "../expenses-provider";
import { Icon } from "../icons";
import { useUI } from "../ui-provider";
import { useCloud, useNow } from "./cloud-provider";
import { DESTINATION_ICONS } from "./composer";

/** The latest copy of each report sent to a service. */
function latestCopies(jobs: Job[], service: ServiceId): Job[] {
  const seen = new Set<string>();
  return jobs.filter((j) => {
    const key = `${j.template} ${j.period}`;
    if (j.destination !== service || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function Connections({ onConnect }: { onConnect: (service: ServiceId) => void }) {
  const { expenses } = useExpenses();
  const { state, busy, startJob, setConnected } = useCloud();
  const { notify } = useUI();
  const now = useNow(busy);

  const disconnect = (service: ServiceId) => {
    if (setConnected(service, false)) notify(`${SERVICES[service].label} disconnected`);
    else notify(`Couldn’t disconnect ${SERVICES[service].label}`, { tone: "error" });
  };

  return (
    <section aria-labelledby="connections-title">
      <h2 id="connections-title" className="mb-3 font-semibold">
        Connected services
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SERVICE_IDS.map((service) => {
          const { label } = SERVICES[service];
          const connected = state.connected.includes(service);
          const copies = connected ? latestCopies(state.jobs, service) : [];
          const syncing = copies.some((j) => jobStage(j, now) !== "done");
          const stale = copies
            .map((job) => ({ job, report: buildReport(expenses, job.template, job.period) }))
            .filter(({ job, report }) => report.fingerprint !== job.fingerprint);
          const update = (reports: Report[]) => {
            if (!reports.every((r) => startJob(r, { destination: service, recipients: [] })))
              notify(`Couldn’t update ${label}`, { tone: "error" });
          };
          return (
            <li key={service} className="card flex flex-col gap-3 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-subtle text-muted">
                  <Icon name={DESTINATION_ICONS[service]} />
                </span>
                <span className="font-medium">{label}</span>
              </div>
              <p className="flex items-center gap-2 text-sm" aria-live="polite">
                {!connected ? (
                  <span className="text-muted">Not connected</span>
                ) : syncing ? (
                  <>
                    <Spinner /> Syncing…
                  </>
                ) : stale.length > 0 ? (
                  <>
                    <span className="text-danger">
                      <Icon name="alert" size={16} />
                    </span>
                    {stale.length} {stale.length === 1 ? "report" : "reports"} out of date
                  </>
                ) : copies.length > 0 ? (
                  <>
                    <span className="text-good">
                      <Icon name="check" size={16} />
                    </span>
                    Up to date
                  </>
                ) : (
                  <span className="text-muted">Connected, nothing sent yet</span>
                )}
              </p>
              <div className="mt-auto flex gap-2">
                {!connected ? (
                  <button type="button" className="btn-secondary w-full" onClick={() => onConnect(service)} aria-label={`Connect ${label}`}>
                    Connect
                  </button>
                ) : (
                  <>
                    {stale.length > 0 && !syncing && (
                      <button
                        type="button"
                        className="btn-primary flex-1 px-3"
                        aria-label={`Update ${label}`}
                        onClick={() => update(stale.map((s) => s.report))}
                      >
                        Update
                      </button>
                    )}
                    <button type="button" className="btn-secondary flex-1 px-3" onClick={() => disconnect(service)} aria-label={`Disconnect ${label}`}>
                      Disconnect
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-brand border-t-transparent"
    />
  );
}
