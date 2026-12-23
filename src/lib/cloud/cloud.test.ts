import { describe, expect, it } from "vitest";
import type { Expense } from "../types";
import { parseRecipients } from "./destinations";
import { availablePeriods, buildReport, reportFilename, reportToCsv } from "./reports";
import { decodeShare, encodeShare } from "./share";
import {
  addJobs,
  CLOUD_KEY,
  createJob,
  EMPTY_CLOUD,
  hasDueSchedules,
  jobStage,
  loadCloud,
  nextRunAfter,
  runDueSchedules,
  saveCloud,
  scheduledPeriod,
  type CloudState,
  type Schedule,
} from "./store";

let next = 0;
const id = () => `id${++next}`;
const expense = (over: Partial<Expense> = {}): Expense => ({
  id: id(),
  createdAt: next,
  date: "2026-03-10",
  amountCents: 1000,
  category: "Food",
  description: "Lunch",
  ...over,
});
const DATA = [
  expense({ date: "2026-03-15", amountCents: 3000, category: "Bills", description: "Power" }),
  expense(),
  expense({ date: "2026-03-01", amountCents: 500, description: "=Tea, 日本 🍕" }),
  expense({ date: "2026-07-04", amountCents: 200 }),
  expense({ date: "2025-12-31", amountCents: 999 }),
];

describe("reports", () => {
  it("lists a year's expenses by category for tax", () => {
    expect(reportToCsv(buildReport(DATA, "tax", "2026")).split("\r\n")).toEqual([
      "Category,Date,Description,Amount",
      "Bills,2026-03-15,Power,30.00",
      "Bills subtotal,,,30.00",
      `Food,2026-03-01,"'=Tea, 日本 🍕",5.00`,
      "Food,2026-03-10,Lunch,10.00",
      "Food,2026-07-04,Lunch,2.00",
      "Food subtotal,,,17.00",
      "Total,,,47.00",
      "",
    ]);
  });
  it("summarises a month", () => {
    expect(reportToCsv(buildReport(DATA, "monthly", "2026-03"))).toBe(
      "Category,Expenses,Share,Amount\r\nBills,1,66.7%,30.00\r\nFood,2,33.3%,15.00\r\nTotal,3,100.0%,45.00\r\n",
    );
  });
  it("splits a year into quarters", () => {
    expect(reportToCsv(buildReport(DATA, "analysis", "2026"))).toBe(
      "Category,Q1,Q2,Q3,Q4,Total\r\nBills,30.00,0.00,0.00,0.00,30.00\r\nFood,15.00,0.00,2.00,0.00,17.00\r\nTotal,45.00,0.00,2.00,0.00,47.00\r\n",
    );
  });
  it("handles an empty period", () => {
    const report = buildReport(DATA, "monthly", "2026-05");
    expect(report).toMatchObject({ totalCents: 0, categories: [] });
    expect(reportToCsv(report)).not.toContain("NaN");
  });
  it("offers periods with data and the current one", () => {
    expect(availablePeriods(DATA, "monthly", "2026-08-01")).toEqual(["2026-08", "2026-07", "2026-03", "2025-12"]);
    expect(availablePeriods(DATA, "tax", "2026-08-01")).toEqual(["2026", "2025"]);
  });
  it("changes its fingerprint only when its own contents change", () => {
    const print = (data: Expense[]) => buildReport(data, "monthly", "2026-03").fingerprint;
    expect(print([...DATA].reverse())).toBe(print(DATA));
    expect(print([...DATA, expense({ date: "2026-04-01" })])).toBe(print(DATA));
    expect(print([...DATA, expense()])).not.toBe(print(DATA));
  });
  it("names files", () => {
    expect(reportFilename({ template: "monthly", period: "2026-03" })).toBe("monthly-summary-2026-03");
  });
});

describe("jobs", () => {
  const report = buildReport(DATA, "tax", "2026");
  const job = (destination: "dropbox" | "download") =>
    createJob(report, { destination, recipients: [] }, { id: id(), now: 10_000 });

  it("moves through its stages with time", () => {
    const stages = [10_000, 11_000, 12_500, 14_000].map((now) => jobStage(job("dropbox"), now));
    expect(stages).toEqual(["queued", "preparing", "sending", "done"]);
    expect(jobStage(job("dropbox"), 5_000)).toBe("done");
    expect(jobStage(job("download"), 10_000)).toBe("done");
  });
  it("keeps the latest 50", () => {
    let state: CloudState = EMPTY_CLOUD;
    for (let i = 0; i < 60; i++) state = addJobs(state, [job("download")]);
    const latest = job("download");
    state = addJobs(state, [latest]);
    expect(state.jobs).toHaveLength(50);
    expect(state.jobs[0]).toBe(latest);
  });
});

describe("schedules", () => {
  const schedule = (over: Partial<Schedule> = {}): Schedule => ({
    id: id(),
    template: "monthly",
    destination: "dropbox",
    recipients: [],
    frequency: "monthly",
    nextRun: "2026-04-01",
    paused: false,
    ...over,
  });
  const state = (s: Schedule): CloudState => ({ connected: ["dropbox"], jobs: [], schedules: [s] });
  const run = (s: CloudState, today: string) => runDueSchedules(s, DATA, today, 1, id);

  it("finds the next run", () => {
    expect(nextRunAfter("daily", "2026-12-31")).toBe("2027-01-01");
    expect(nextRunAfter("monthly", "2026-12-01")).toBe("2027-01-01");
    // 2026-12-21 is a Monday.
    expect(nextRunAfter("weekly", "2026-12-20")).toBe("2026-12-21");
    expect(nextRunAfter("weekly", "2026-12-21")).toBe("2026-12-28");
    expect(nextRunAfter("weekly", "2026-12-22")).toBe("2026-12-28");
  });
  it("reports the month that just finished when run on the 1st", () => {
    expect(scheduledPeriod("monthly", "2027-01-01")).toBe("2026-12");
    expect(scheduledPeriod("tax", "2027-01-01")).toBe("2026");
  });
  it("runs only once it is due", () => {
    expect(hasDueSchedules(state(schedule()), "2026-03-31")).toBe(false);
    const after = run(state(schedule()), "2026-04-01");
    expect(after.jobs).toMatchObject([{ period: "2026-03", scheduled: true, records: 3 }]);
    expect(after.schedules[0].nextRun).toBe("2026-05-01");
    expect(run(after, "2026-04-01").jobs).toHaveLength(1);
  });
  it("catches up on missed runs once", () => {
    const after = run(state(schedule()), "2026-08-20");
    expect(after.jobs).toMatchObject([{ period: "2026-07" }]);
    expect(after.schedules[0].nextRun).toBe("2026-09-01");
  });
  it("waits while paused or disconnected", () => {
    expect(hasDueSchedules(state(schedule({ paused: true })), "2026-04-01")).toBe(false);
    expect(hasDueSchedules({ ...state(schedule()), connected: [] }, "2026-04-01")).toBe(false);
    expect(hasDueSchedules({ ...state(schedule({ destination: "email" })), connected: [] }, "2026-04-01")).toBe(true);
  });
});

describe("cloud storage", () => {
  const memory = (raw: string | null) => ({
    raw,
    getItem(key: string) {
      return key === CLOUD_KEY ? this.raw : null;
    },
    setItem(_: string, value: string) {
      this.raw = value;
    },
  });
  it("round-trips and skips damaged entries", () => {
    const job = createJob(buildReport(DATA, "monthly", "2026-03"), { destination: "email", recipients: ["a@b.co"] }, { id: "j", now: 1 });
    const saved: CloudState = { connected: ["sheets"], jobs: [job], schedules: [] };
    const store = memory(null);
    saveCloud(store, saved);
    expect(loadCloud(store)).toEqual(saved);
    const bad = { connected: ["sheets", "x"], jobs: [job, null, { ...job, period: "2026" }], schedules: [{}] };
    expect(loadCloud(memory(JSON.stringify(bad)))).toEqual(saved);
  });
  it.each([null, "{oops", "null", "5", '{"jobs":5}'])("treats %j as empty", (raw) =>
    expect(loadCloud(memory(raw))).toEqual(EMPTY_CLOUD),
  );
});

describe("share links", () => {
  const report = buildReport(DATA, "monthly", "2026-03");
  const pack = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

  it("carries totals, and expenses only when asked", () => {
    const totals = decodeShare(encodeShare(report, "2026-03-20", false));
    expect(totals).toEqual({
      template: "monthly",
      period: "2026-03",
      createdOn: "2026-03-20",
      count: 3,
      totalCents: 4500,
      categories: [
        { category: "Bills", cents: 3000 },
        { category: "Food", cents: 1500 },
      ],
      expenses: [],
    });
    const full = encodeShare(report, "2026-03-20", true);
    expect(full).toMatch(/^[\w-]+$/);
    expect(decodeShare(full)?.expenses.map((e) => e.description)).toEqual(["=Tea, 日本 🍕", "Lunch", "Power"]);
  });
  it("rejects damaged or invented links", () => {
    const good = [1, "monthly", "2026-03", "2026-03-20", 1, [[0, 500]], [["2026-03-01", 0, 500, "Tea"]]];
    const change = (index: number, value: unknown) => pack(good.map((v, i) => (i === index ? value : v)));
    expect(decodeShare(pack(good))).not.toBeNull();
    const bad = [
      "", "%%%", pack(null), pack({}), encodeShare(report, "2026-03-20", true).slice(0, 40),
      change(0, 2), change(1, "x"), change(2, "2026"), change(2, "2026-13"), change(3, "soon"),
      change(4, -1), change(4, 2), change(5, [[9, 500]]), change(5, [[0, -5]]), change(5, [[0, 400]]),
      change(5, [null]), change(6, [["2026-04-01", 0, 500, "Tea"]]), change(6, [["2026-03-01", 0, 500, {}]]),
    ];
    for (const text of bad) expect(decodeShare(text), text).toBeNull();
  });
});

it("reads email recipients", () => {
  expect(parseRecipients(" a@b.co, c@d.org;a@b.co ")).toEqual(["a@b.co", "c@d.org"]);
  for (const text of ["", "a", "a@b", "a@b.co, nope", "a@@b.co", "a@b..co"]) expect(parseRecipients(text)).toBeNull();
});
