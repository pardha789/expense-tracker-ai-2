"use client";

import type { ReactNode } from "react";
import { datePresets } from "@/lib/dates";
import type { Sort } from "@/lib/expenses";
import { FORMAT_IDS, FORMATS } from "@/lib/export/formats";
import { suggestFilename } from "@/lib/export/filename";
import type { ExportPlan } from "@/lib/export/plan";
import type { ExportOptions } from "@/lib/export/types";
import { CATEGORIES } from "@/lib/types";
import { Icon } from "../icons";

export function ExportOptionsForm(props: {
  options: ExportOptions;
  plan: ExportPlan;
  onChange: (update: Partial<ExportOptions>) => void;
}) {
  const { options, plan, onChange } = props;
  const presets = datePresets(plan.today);
  const preset = presets.find((p) => p.from === options.from && p.to === options.to);
  const allChosen = options.categories.length === CATEGORIES.length;
  const backwards = plan.problem === "dates";

  return (
    <div className="space-y-6">
      <Group title="Format">
        <div className="grid grid-cols-3 gap-2">
          {FORMAT_IDS.map((id) => (
            <label
              key={id}
              className="cursor-pointer rounded-lg border border-control p-3 text-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand hover:bg-subtle has-[:checked]:border-brand has-[:checked]:bg-subtle has-[:checked]:ring-1 has-[:checked]:ring-brand"
            >
              <input
                type="radio"
                name="export-format"
                className="sr-only"
                checked={options.format === id}
                onChange={() => onChange({ format: id })}
              />
              <span className="block font-semibold">{FORMATS[id].label}</span>
              <span className="mt-0.5 block text-xs text-muted">{FORMATS[id].description}</span>
            </label>
          ))}
        </div>
      </Group>

      <Group title="Dates">
        <select
          className="field"
          aria-label="Period"
          value={preset?.label ?? "custom"}
          onChange={(e) => {
            const next = presets.find((p) => p.label === e.target.value);
            if (next) onChange({ from: next.from, to: next.to });
          }}
        >
          {presets.map((p) => (
            <option key={p.label}>{p.label}</option>
          ))}
          {!preset && <option value="custom">Custom dates</option>}
        </select>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(["from", "to"] as const).map((bound) => (
            <div key={bound} className="min-w-0">
              <label className="label" htmlFor={`export-${bound}`}>
                {bound === "from" ? "Start date" : "End date"}
              </label>
              <input
                id={`export-${bound}`}
                type="date"
                className="field"
                value={options[bound]}
                aria-invalid={backwards}
                aria-describedby={backwards ? "export-dates-error" : undefined}
                onChange={(e) => onChange({ [bound]: e.target.value })}
              />
            </div>
          ))}
        </div>
        {backwards && (
          <p id="export-dates-error" className="mt-1.5 text-sm text-danger">
            The start date is after the end date.
          </p>
        )}
      </Group>

      <Group
        title="Categories"
        action={
          <button
            type="button"
            className="text-sm font-medium text-brand hover:underline"
            onClick={() => onChange({ categories: allChosen ? [] : [...CATEGORIES] })}
          >
            {allChosen ? "Clear all" : "Select all"}
          </button>
        }
      >
        <div className="-mx-2">
          {CATEGORIES.map((category) => (
            <label
              key={category}
              className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-subtle"
            >
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand"
                checked={options.categories.includes(category)}
                onChange={(e) =>
                  onChange({
                    // Rebuilt from CATEGORIES so the order never depends on clicks.
                    categories: CATEGORIES.filter((c) =>
                      c === category ? e.target.checked : options.categories.includes(c),
                    ),
                  })
                }
              />
              <span className="text-muted">
                <Icon name={category} size={16} />
              </span>
              <span className="flex-1">{category}</span>
              <span className="tabular-nums text-muted">{plan.categoryCounts[category]}</span>
            </label>
          ))}
        </div>
      </Group>

      <div>
        <label className="label" htmlFor="export-search">
          Search
        </label>
        <input
          id="export-search"
          type="search"
          className="field"
          placeholder="Description or category"
          value={options.search}
          onChange={(e) => onChange({ search: e.target.value })}
        />
      </div>

      <div>
        <label className="label" htmlFor="export-sort">
          Order
        </label>
        <select
          id="export-sort"
          className="field"
          value={options.sort}
          onChange={(e) => onChange({ sort: e.target.value as Sort })}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="highest">Highest amount first</option>
          <option value="lowest">Lowest amount first</option>
        </select>
      </div>

      <div>
        <label className="label" htmlFor="export-filename">
          File name
        </label>
        <div className="flex items-center gap-2">
          <input
            id="export-filename"
            className="field"
            autoComplete="off"
            spellCheck={false}
            placeholder={suggestFilename(options, plan.today)}
            value={options.filename}
            onChange={(e) => onChange({ filename: e.target.value })}
          />
          <span className="text-sm text-muted">.{options.format}</span>
        </div>
      </div>
    </div>
  );
}

function Group(props: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={props.title}>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium">{props.title}</span>
        {props.action}
      </div>
      {props.children}
    </div>
  );
}
