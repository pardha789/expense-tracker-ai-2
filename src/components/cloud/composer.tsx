"use client";

import { useMemo, useState } from "react";
import { downloadCsv } from "@/lib/csv";
import { formatDate, todayISO } from "@/lib/dates";
import {
  DESTINATION_IDS,
  DESTINATION_LABELS,
  isServiceId,
  isSimulated,
  parseRecipients,
  type DestinationId,
  type ServiceId,
} from "@/lib/cloud/destinations";
import {
  availablePeriods,
  buildReport,
  formatPeriod,
  periodOf,
  reportFilename,
  reportToCsv,
  reportToText,
  TEMPLATE_IDS,
  TEMPLATES,
  type TemplateId,
} from "@/lib/cloud/reports";
import { encodeShare, MAX_LINK_LENGTH } from "@/lib/cloud/share";
import { FREQUENCIES, needsConnection, nextRunAfter, type Frequency } from "@/lib/cloud/store";
import { useExpenses } from "../expenses-provider";
import { Icon } from "../icons";
import { useUI } from "../ui-provider";
import { useCloud } from "./cloud-provider";
import { ReportTable } from "./report-table";
import type { ShareInfo } from "./share-dialog";

const CHOICE =
  "cursor-pointer rounded-lg border border-control text-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand hover:bg-subtle has-[:checked]:border-brand has-[:checked]:bg-subtle has-[:checked]:ring-1 has-[:checked]:ring-brand";

export const DESTINATION_ICONS = {
  download: "download",
  link: "link",
  email: "mail",
  sheets: "sheet",
  dropbox: "box",
  onedrive: "cloud",
  drive: "folder",
} as const satisfies Record<DestinationId, string>;

export function Composer(props: {
  onConnect: (service: ServiceId) => void;
  onShare: (share: ShareInfo) => void;
}) {
  const { expenses } = useExpenses();
  const { state, startJob, addSchedule } = useCloud();
  const { notify } = useUI();
  const today = todayISO();
  const [template, setTemplate] = useState<TemplateId>("monthly");
  const [chosenPeriod, setChosenPeriod] = useState("");
  const [destination, setDestination] = useState<DestinationId>("link");
  const [repeat, setRepeat] = useState<Frequency | "">("");
  const [to, setTo] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [includeExpenses, setIncludeExpenses] = useState(false);

  const periods = availablePeriods(expenses, template, today);
  const period = periods.includes(chosenPeriod) ? chosenPeriod : periodOf(template, today);
  const report = useMemo(() => buildReport(expenses, template, period), [expenses, template, period]);

  const recipients = destination === "email" ? parseRecipients(to) : [];
  const emailError = submitted && recipients === null;
  const canRepeat = isSimulated(destination);
  const frequency = canRepeat ? repeat : "";
  const disconnected = needsConnection(state, destination);
  const label = DESTINATION_LABELS[destination];
  const isEmpty = report.expenses.length === 0;

  const share = useMemo(() => {
    if (destination !== "link" || typeof window === "undefined") return null;
    return `${window.location.origin}/shared#${encodeShare(report, today, includeExpenses)}`;
  }, [destination, report, today, includeExpenses]);
  const linkTooLong = share !== null && share.length > MAX_LINK_LENGTH;

  const submit = () => {
    if (disconnected && isServiceId(destination)) return props.onConnect(destination);
    setSubmitted(true);
    if (recipients === null) {
      document.getElementById("cloud-to")?.focus();
      return;
    }
    const target = { destination, recipients };
    if (frequency) {
      if (!addSchedule({ template, frequency, ...target })) {
        return notify("Couldn’t save the schedule", { tone: "error" });
      }
      notify(`Scheduled. First run ${formatDate(nextRunAfter(frequency, today))}`);
    } else {
      const saved = startJob(report, target);
      if (destination === "download") downloadCsv(`${reportFilename(report)}.csv`, reportToCsv(report));
      if (share) props.onShare({ url: share, title: report.title, includesExpenses: includeExpenses });
      if (!saved) {
        return notify(
          isSimulated(destination) ? "Couldn’t start the export" : "Couldn’t add this to your history",
          { tone: "error" },
        );
      }
      if (canRepeat) notify(`Sending to ${label} in the background (demo)`);
      if (destination === "download") notify(`Downloaded ${reportFilename(report)}.csv`);
    }
    setSubmitted(false);
  };

  const action = disconnected
    ? `Connect ${label}`
    : frequency
      ? "Create schedule"
      : { download: "Download CSV", link: "Create link", email: "Send email" }[
          destination as "download" | "link" | "email"
        ] ?? `Send to ${label}`;

  return (
    <section aria-labelledby="composer-title" className="card">
      <h2 id="composer-title" className="border-b border-line px-5 py-4 font-semibold sm:px-6">
        New export
      </h2>
      <div className="grid lg:grid-cols-2">
        <div className="min-w-0 space-y-6 p-5 sm:p-6">
          <fieldset>
            <legend className="label">Template</legend>
            <div className="space-y-2">
              {TEMPLATE_IDS.map((id) => (
                <label key={id} className={`${CHOICE} block px-4 py-3`}>
                  <input
                    type="radio"
                    name="cloud-template"
                    className="sr-only"
                    checked={template === id}
                    onChange={() => setTemplate(id)}
                  />
                  <span className="block font-semibold">{TEMPLATES[id].label}</span>
                  <span className="mt-0.5 block text-muted">{TEMPLATES[id].description}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="label">Send to</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DESTINATION_IDS.map((id) => (
                <label key={id} className={`${CHOICE} flex min-h-11 items-center gap-2 px-3 py-2`}>
                  <input
                    type="radio"
                    name="cloud-destination"
                    className="sr-only"
                    checked={destination === id}
                    onChange={() => setDestination(id)}
                  />
                  <span className="text-muted">
                    <Icon name={DESTINATION_ICONS[id]} size={16} />
                  </span>
                  {DESTINATION_LABELS[id]}
                </label>
              ))}
            </div>
          </fieldset>

          {destination === "email" && (
            <div>
              <label className="label" htmlFor="cloud-to">
                Recipients
              </label>
              <input
                id="cloud-to"
                className="field"
                inputMode="email"
                autoComplete="off"
                placeholder="name@example.com, name@example.com"
                value={to}
                aria-invalid={emailError}
                aria-describedby={emailError ? "cloud-to-error" : undefined}
                onChange={(e) => setTo(e.target.value)}
              />
              {emailError && (
                <p id="cloud-to-error" className="mt-1.5 text-sm text-danger">
                  Enter one or more email addresses, separated by commas.
                </p>
              )}
            </div>
          )}

          {destination === "link" && (
            <div>
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-brand"
                  checked={includeExpenses}
                  onChange={(e) => setIncludeExpenses(e.target.checked)}
                />
                <span>
                  Include individual expenses
                  <span className="block text-muted">Otherwise the link shows category totals only.</span>
                </span>
              </label>
              {linkTooLong && (
                <p role="alert" className="mt-2 text-sm text-danger">
                  There are too many expenses to fit in a link. Share totals only, or choose a shorter
                  period.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {!frequency && (
              <div className="min-w-0">
                <label className="label" htmlFor="cloud-period">
                  Period
                </label>
                <select
                  id="cloud-period"
                  className="field"
                  value={period}
                  onChange={(e) => setChosenPeriod(e.target.value)}
                >
                  {periods.map((p) => (
                    <option key={p} value={p}>
                      {formatPeriod(p)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {canRepeat && (
              <div className="min-w-0">
                <label className="label" htmlFor="cloud-repeat">
                  Repeat
                </label>
                <select
                  id="cloud-repeat"
                  className="field"
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value as Frequency | "")}
                >
                  <option value="">Just once</option>
                  {Object.entries(FREQUENCIES).map(([id, text]) => (
                    <option key={id} value={id}>
                      {text}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {frequency && (
            <p className="text-sm text-muted">
              First run {formatDate(nextRunAfter(frequency, today))}. Each run covers the{" "}
              {TEMPLATES[template].span} up to the day before. Schedules run while this app is open, and
              catch up next time you open it.
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4 border-t border-line p-5 sm:p-6 lg:border-l lg:border-t-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="font-semibold">{report.title}</h3>
            <p className="text-sm text-muted">
              {report.expenses.length} {report.expenses.length === 1 ? "expense" : "expenses"}
            </p>
          </div>
          {destination === "email" && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-subtle p-3 text-sm">
              <dt className="text-muted">To</dt>
              <dd className="min-w-0 break-words">{recipients?.join(", ") ?? "No valid recipients yet"}</dd>
              <dt className="text-muted">Subject</dt>
              <dd>{report.title}</dd>
              <dt className="text-muted">Attached</dt>
              <dd className="min-w-0 break-words">{reportFilename(report)}.csv</dd>
            </dl>
          )}
          {isServiceId(destination) && (
            <p className="break-words rounded-lg bg-subtle p-3 text-sm">
              <span className="text-muted">Saves to </span>
              {label} / Expense Tracker / {reportFilename(report)}
              {destination === "sheets" ? "" : ".csv"}
            </p>
          )}
          {isEmpty ? (
            <p className="rounded-lg border border-line px-4 py-14 text-center text-sm text-muted">
              No expenses in {formatPeriod(period)}.
            </p>
          ) : (
            <ReportTable report={report} sheet={destination === "sheets"} />
          )}
          <div className="mt-auto flex flex-wrap items-center justify-end gap-2">
            {canRepeat && <p className="mr-auto text-sm text-muted">Demo: nothing is really sent.</p>}
            {destination === "email" && !frequency && recipients && !isEmpty && (
              <a
                className="btn-secondary hover:bg-subtle"
                href={`mailto:${recipients.map(encodeURIComponent).join(",")}?subject=${encodeURIComponent(report.title)}&body=${encodeURIComponent(reportToText(report, today))}`}
              >
                Open in mail app
              </a>
            )}
            <button
              type="button"
              className="btn-primary"
              disabled={!disconnected && !frequency && (isEmpty || linkTooLong)}
              onClick={submit}
            >
              <Icon name={frequency ? "clock" : DESTINATION_ICONS[destination]} />
              {action}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
