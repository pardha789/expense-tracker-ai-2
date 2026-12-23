"use client";

import { DESTINATION_LABELS, isServiceId, type ServiceId } from "@/lib/cloud/destinations";
import { TEMPLATES } from "@/lib/cloud/reports";
import { FREQUENCIES, needsConnection } from "@/lib/cloud/store";
import { formatDate } from "@/lib/dates";
import { Icon } from "../icons";
import { useUI } from "../ui-provider";
import { useCloud } from "./cloud-provider";
import { DESTINATION_ICONS } from "./composer";

export function Schedules({ onConnect }: { onConnect: (service: ServiceId) => void }) {
  const { state, setPaused, removeSchedule } = useCloud();
  const { notify } = useUI();
  const check = (saved: boolean) => {
    if (!saved) notify("Couldn’t save the change", { tone: "error" });
  };

  return (
    <section aria-labelledby="schedules-title" className="card">
      <h2 id="schedules-title" className="border-b border-line px-5 py-4 font-semibold sm:px-6">
        Schedules
      </h2>
      {state.schedules.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">
          No schedules yet. Choose email or a service above, then set Repeat.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {state.schedules.map((s) => {
            const name = `${TEMPLATES[s.template].label} to ${DESTINATION_LABELS[s.destination]}`;
            const blocked = needsConnection(state, s.destination);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pl-5 pr-3 sm:pl-6">
                <span className="text-muted">
                  <Icon name={DESTINATION_ICONS[s.destination]} />
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">{name}</p>
                  <p className="break-words text-muted">
                    {FREQUENCIES[s.frequency]}.{" "}
                    {s.paused ? "Paused" : blocked ? "Waiting for connection" : `Next: ${formatDate(s.nextRun)}`}
                    {s.recipients.length > 0 && `. ${s.recipients.join(", ")}`}
                  </p>
                </div>
                <div className="flex">
                  {blocked && isServiceId(s.destination) ? (
                    <button
                      type="button"
                      className="btn px-3 text-brand hover:bg-subtle"
                      onClick={() => onConnect(s.destination as ServiceId)}
                    >
                      Reconnect
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn px-3 text-brand hover:bg-subtle"
                      aria-label={`${s.paused ? "Resume" : "Pause"} ${name}`}
                      onClick={() => check(setPaused(s.id, !s.paused))}
                    >
                      {s.paused ? "Resume" : "Pause"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn enabled:hover:text-danger"
                    aria-label={`Delete ${name}`}
                    title="Delete"
                    onClick={() => check(removeSchedule(s.id))}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
