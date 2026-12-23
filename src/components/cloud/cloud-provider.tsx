"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ServiceId } from "@/lib/cloud/destinations";
import type { Report } from "@/lib/cloud/reports";
import {
  addJobs,
  CLOUD_KEY,
  createJob,
  EMPTY_CLOUD,
  hasDueSchedules,
  JOB_DURATION,
  jobStage,
  loadCloud,
  nextRunAfter,
  runDueSchedules,
  saveCloud,
  type CloudState,
  type Job,
  type Schedule,
} from "@/lib/cloud/store";
import { todayISO } from "@/lib/dates";
import { useExpenses } from "../expenses-provider";

type Target = Pick<Job, "destination" | "recipients">;

interface CloudContextValue {
  /** False during server render and until storage has been read. */
  ready: boolean;
  state: CloudState;
  /** True while any export is in progress. */
  busy: boolean;
  /** Each change returns false, and changes nothing, if it could not be saved. */
  startJob: (report: Report, target: Target) => boolean;
  clearJobs: () => boolean;
  setConnected: (service: ServiceId, connected: boolean) => boolean;
  addSchedule: (schedule: Pick<Schedule, "template" | "frequency"> & Target) => boolean;
  setPaused: (id: string, paused: boolean) => boolean;
  removeSchedule: (id: string) => boolean;
}

const CloudContext = createContext<CloudContextValue | null>(null);

export function useCloud(): CloudContextValue {
  const value = useContext(CloudContext);
  if (!value) throw new Error("useCloud must be used inside CloudProvider");
  return value;
}

/** The current time, updating only while `active`. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // Also runs when `active` ends, or the last update would be from just before the finish.
    setNow(Date.now());
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Wraps the whole app, so exports carry on and schedules run whichever page is open. */
export function CloudProvider({ children }: { children: ReactNode }) {
  const { status, expenses } = useExpenses();
  const [state, setState] = useState<CloudState>(EMPTY_CLOUD);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () => {
      try {
        setState(loadCloud(window.localStorage));
        setReady(true);
      } catch {
        // Storage is blocked; the app shell already says so.
      }
    };
    load();
    const onStorage = (e: StorageEvent) => {
      if (e.key === CLOUD_KEY || e.key === null) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Reads storage again before each change so a stale tab can't undo another tab's work.
  const commit = useCallback((change: (current: CloudState) => CloudState): boolean => {
    try {
      const next = change(loadCloud(window.localStorage));
      saveCloud(window.localStorage, next);
      setState(next);
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (!ready || status !== "ready" || expenses.length === 0) return;
    const run = () => {
      const today = todayISO();
      if (hasDueSchedules(state, today)) {
        commit((s) => runDueSchedules(s, expenses, today, Date.now(), createId));
      }
    };
    run();
    // Catches midnight passing while the app stays open.
    const timer = setInterval(run, 60_000);
    return () => clearInterval(timer);
  }, [ready, status, expenses, state, commit]);

  useEffect(() => {
    const now = Date.now();
    const running = state.jobs.filter((j) => jobStage(j, now) !== "done");
    setBusy(running.length > 0);
    if (running.length === 0) return;
    const finish = Math.max(...running.map((j) => j.startedAt)) + JOB_DURATION;
    const timer = setTimeout(() => setBusy(false), finish - now + 50);
    return () => clearTimeout(timer);
  }, [state.jobs]);

  const value = useMemo<CloudContextValue>(
    () => ({
      ready,
      state,
      busy,
      startJob: (report, target) =>
        commit((s) => addJobs(s, [createJob(report, target, { id: createId(), now: Date.now() })])),
      clearJobs: () =>
        commit((s) => ({ ...s, jobs: s.jobs.filter((j) => jobStage(j, Date.now()) !== "done") })),
      setConnected: (service, connected) =>
        commit((s) => ({
          ...s,
          connected: [...s.connected.filter((c) => c !== service), ...(connected ? [service] : [])],
        })),
      addSchedule: (schedule) =>
        commit((s) => ({
          ...s,
          schedules: [
            ...s.schedules,
            {
              ...schedule,
              id: createId(),
              nextRun: nextRunAfter(schedule.frequency, todayISO()),
              paused: false,
            },
          ],
        })),
      setPaused: (id, paused) =>
        commit((s) => ({
          ...s,
          schedules: s.schedules.map((x) =>
            x.id === id
              ? // Resuming starts from the next date rather than catching up on the pause.
                { ...x, paused, nextRun: paused ? x.nextRun : nextRunAfter(x.frequency, todayISO()) }
              : x,
          ),
        })),
      removeSchedule: (id) =>
        commit((s) => ({ ...s, schedules: s.schedules.filter((x) => x.id !== id) })),
    }),
    [ready, state, busy, commit],
  );

  return <CloudContext.Provider value={value}>{children}</CloudContext.Provider>;
}
