import { addDays, addMonths, isValidISODate, monthOf, weekday } from "../dates";
import type { Expense } from "../types";
import {
  isDestinationId,
  isServiceId,
  isSimulated,
  type DestinationId,
  type ServiceId,
} from "./destinations";
import { buildReport, isTemplateId, periodOf, type Report, type TemplateId } from "./reports";

export const CLOUD_KEY = "expense-tracker:cloud:v1";
const MAX_JOBS = 50;

export type Frequency = "daily" | "weekly" | "monthly";
export const FREQUENCIES: Record<Frequency, string> = {
  daily: "Every day",
  weekly: "Every Monday",
  monthly: "On the 1st of each month",
};

/** One export. Its progress is worked out from `startedAt`, so it survives reloads. */
export interface Job {
  id: string;
  template: TemplateId;
  period: string;
  destination: DestinationId;
  /** Email addresses; empty for other destinations. */
  recipients: string[];
  /** Epoch milliseconds. */
  startedAt: number;
  records: number;
  totalCents: number;
  /** The report's fingerprint when exported, to tell whether it has changed since. */
  fingerprint: string;
  scheduled: boolean;
}

export interface Schedule {
  id: string;
  template: TemplateId;
  destination: DestinationId;
  recipients: string[];
  frequency: Frequency;
  /** YYYY-MM-DD */
  nextRun: string;
  paused: boolean;
}

export interface CloudState {
  connected: ServiceId[];
  /** Newest first. */
  jobs: Job[];
  schedules: Schedule[];
}

export const EMPTY_CLOUD: CloudState = { connected: [], jobs: [], schedules: [] };

// Jobs

export type Stage = "queued" | "preparing" | "sending" | "done";
const STAGE_ENDS: [Exclude<Stage, "done">, number][] = [
  ["queued", 700],
  ["preparing", 1800],
  ["sending", 4000],
];
export const JOB_DURATION = 4000;

export function jobStage(job: Job, now: number): Stage {
  if (!isSimulated(job.destination)) return "done";
  const elapsed = now - job.startedAt;
  // A clock that moved backwards must not leave a job running for ever.
  if (elapsed < 0) return "done";
  return STAGE_ENDS.find(([, end]) => elapsed < end)?.[0] ?? "done";
}

export function createJob(
  report: Report,
  target: Pick<Job, "destination" | "recipients">,
  meta: { id: string; now: number; scheduled?: boolean },
): Job {
  return {
    id: meta.id,
    template: report.template,
    period: report.period,
    destination: target.destination,
    recipients: target.recipients,
    startedAt: meta.now,
    records: report.expenses.length,
    totalCents: report.totalCents,
    fingerprint: report.fingerprint,
    scheduled: meta.scheduled ?? false,
  };
}

export const addJobs = (state: CloudState, jobs: Job[]): CloudState => ({
  ...state,
  jobs: [...jobs, ...state.jobs].slice(0, MAX_JOBS),
});

// Schedules

/** The first run after a date. */
export function nextRunAfter(frequency: Frequency, date: string): string {
  if (frequency === "daily") return addDays(date, 1);
  if (frequency === "monthly") return `${addMonths(monthOf(date), 1)}-01`;
  return addDays(date, ((8 - weekday(date)) % 7) || 7);
}

/** Runs cover the period up to the day before, so a run on the 1st reports the finished month. */
export const scheduledPeriod = (template: TemplateId, runDate: string) =>
  periodOf(template, addDays(runDate, -1));

export const needsConnection = (state: CloudState, destination: DestinationId) =>
  isServiceId(destination) && !state.connected.includes(destination);

const isDue = (state: CloudState, s: Schedule, today: string) =>
  !s.paused && s.nextRun <= today && !needsConnection(state, s.destination);

export const hasDueSchedules = (state: CloudState, today: string) =>
  state.schedules.some((s) => isDue(state, s, today));

/** Runs what is due. Several missed runs become one, for the latest date missed. */
export function runDueSchedules(
  state: CloudState,
  expenses: Expense[],
  today: string,
  now: number,
  createId: () => string,
): CloudState {
  const jobs: Job[] = [];
  const schedules = state.schedules.map((s) => {
    if (!isDue(state, s, today)) return s;
    let runDate = s.nextRun;
    let nextRun = nextRunAfter(s.frequency, runDate);
    while (nextRun <= today) {
      runDate = nextRun;
      nextRun = nextRunAfter(s.frequency, runDate);
    }
    const report = buildReport(expenses, s.template, scheduledPeriod(s.template, runDate));
    jobs.push(createJob(report, s, { id: createId(), now, scheduled: true }));
    return { ...s, nextRun };
  });
  return addJobs({ ...state, schedules }, jobs);
}

// Storage

type Store = Pick<Storage, "getItem" | "setItem">;
type Unknown<T> = { [K in keyof T]?: unknown };

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;
const isRecipients = (value: unknown) =>
  Array.isArray(value) && value.every((r) => typeof r === "string");
const isPeriod = (template: TemplateId, period: unknown) =>
  typeof period === "string" &&
  isValidISODate(period.length === 4 ? `${period}-01-01` : `${period}-01`) &&
  period === periodOf(template, `${period}-01-01`);

function isJob(value: unknown): value is Job {
  if (!isObject(value)) return false;
  const j = value as Unknown<Job>;
  return (
    typeof j.id === "string" &&
    isTemplateId(j.template) &&
    isPeriod(j.template, j.period) &&
    isDestinationId(j.destination) &&
    isRecipients(j.recipients) &&
    Number.isFinite(j.startedAt) &&
    Number.isSafeInteger(j.records) &&
    Number.isSafeInteger(j.totalCents) &&
    typeof j.fingerprint === "string" &&
    typeof j.scheduled === "boolean"
  );
}

function isSchedule(value: unknown): value is Schedule {
  if (!isObject(value)) return false;
  const s = value as Unknown<Schedule>;
  return (
    typeof s.id === "string" &&
    isTemplateId(s.template) &&
    isDestinationId(s.destination) &&
    isSimulated(s.destination) &&
    isRecipients(s.recipients) &&
    Object.keys(FREQUENCIES).includes(s.frequency as string) &&
    isValidISODate(s.nextRun) &&
    typeof s.paused === "boolean"
  );
}

/** Skips anything unreadable: this is only settings and history, never expenses. */
export function loadCloud(store: Store): CloudState {
  let data: Unknown<CloudState> | null = null;
  try {
    data = JSON.parse(store.getItem(CLOUD_KEY) ?? "null");
  } catch {
    // Treated as empty.
  }
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  return {
    connected: list(data?.connected).filter(isServiceId),
    jobs: list(data?.jobs).filter(isJob),
    schedules: list(data?.schedules).filter(isSchedule),
  };
}

/** Throws if storage is full or unavailable. */
export function saveCloud(store: Store, state: CloudState): void {
  store.setItem(CLOUD_KEY, JSON.stringify(state));
}
