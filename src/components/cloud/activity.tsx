"use client";

import { useMemo } from "react";
import { DESTINATION_LABELS, isSimulated } from "@/lib/cloud/destinations";
import { buildReport, formatPeriod, TEMPLATES } from "@/lib/cloud/reports";
import { JOB_DURATION, jobStage, needsConnection, type Job, type Stage } from "@/lib/cloud/store";
import { formatCents } from "@/lib/money";
import { useExpenses } from "../expenses-provider";
import { Icon } from "../icons";
import { useUI } from "../ui-provider";
import { useCloud, useNow } from "./cloud-provider";
import { DESTINATION_ICONS } from "./composer";
import { Spinner } from "./connections";

const STAGE_LABELS: Record<Exclude<Stage, "done">, string> = {
  queued: "Queued",
  preparing: "Preparing report",
  sending: "Sending",
};

const formatTime = (ms: number) =>
  new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export function Activity() {
  const { state, busy, clearJobs } = useCloud();
  const { notify } = useUI();
  const now = useNow(busy);
  return (
    <section aria-labelledby="activity-title" className="card">
      <div className="flex min-h-14 items-center justify-between border-b border-line pl-5 pr-3 sm:pl-6">
        <h2 id="activity-title" className="font-semibold">
          Export history
        </h2>
        {state.jobs.length > 0 && (
          <button
            type="button"
            className="btn px-3 text-brand hover:bg-subtle"
            onClick={() => {
              if (!clearJobs()) notify("Couldn’t clear the history", { tone: "error" });
            }}
          >
            Clear
          </button>
        )}
      </div>
      {state.jobs.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">Your exports will be listed here.</p>
      ) : (
        <ul className="divide-y divide-line">
          {state.jobs.map((job) => (
            <ActivityRow key={job.id} job={job} now={now} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ActivityRow({ job, now }: { job: Job; now: number }) {
  const { expenses } = useExpenses();
  const { state, startJob } = useCloud();
  const { notify } = useUI();
  const stage = jobStage(job, now);
  const report = useMemo(
    () => buildReport(expenses, job.template, job.period),
    [expenses, job.template, job.period],
  );
  const changed = report.fingerprint !== job.fingerprint;
  const destination = DESTINATION_LABELS[job.destination];
  const canResend =
    changed && isSimulated(job.destination) && report.expenses.length > 0 && !needsConnection(state, job.destination);

  return (
    <li className="px-5 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="text-muted">
          <Icon name={DESTINATION_ICONS[job.destination]} />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">
            {TEMPLATES[job.template].label}, {formatPeriod(job.period)}
          </p>
          <p className="break-words text-muted">
            {destination}
            {job.recipients.length > 0 && ` to ${job.recipients.join(", ")}`}
            {job.scheduled && ", scheduled"}
            {isSimulated(job.destination) && ", demo"}
          </p>
          <p className="text-muted">
            {formatTime(job.startedAt)}, {job.records} {job.records === 1 ? "expense" : "expenses"},{" "}
            {formatCents(job.totalCents)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 text-right text-sm">
          <span role="status" className="flex items-center gap-1.5">
            {stage !== "done" ? (
              <>
                <Spinner /> {STAGE_LABELS[stage]}
              </>
            ) : (
              <>
                <span className="text-good">
                  <Icon name="check" size={16} />
                </span>
                Done
              </>
            )}
          </span>
          {stage === "done" && changed && <span className="text-muted">Changed since</span>}
          {stage === "done" && canResend && (
            <button
              type="button"
              className="font-medium text-brand hover:underline"
              aria-label={`Send ${report.title} to ${destination} again`}
              onClick={() => {
                if (!startJob(report, job)) notify("Couldn’t start the export", { tone: "error" });
              }}
            >
              Send again
            </button>
          )}
        </div>
      </div>
      {stage !== "done" && (
        <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded bg-subtle">
          <div
            className="h-full rounded bg-brand transition-[width] duration-200 ease-linear"
            style={{ width: `${Math.min(100, ((now - job.startedAt) / JOB_DURATION) * 100)}%` }}
          />
        </div>
      )}
    </li>
  );
}
