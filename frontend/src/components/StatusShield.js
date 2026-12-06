import React from "react";
import { CheckCircle2, Inbox, Search, BellRing } from "lucide-react";
import { EXTERNAL_STATUSES, STATUS_STYLE } from "../lib/constants";

const ICONS = { Received: Inbox, "In Review": Search, "Update Available": BellRing, Closed: CheckCircle2 };

export function StatusChip({ status, testId }) {
  return (
    <span data-testid={testId} className={`chip ${STATUS_STYLE[status] || STATUS_STYLE.Received}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export function StatusShield({ status }) {
  const idx = EXTERNAL_STATUSES.indexOf(status);
  return (
    <div data-testid="status-shield" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {EXTERNAL_STATUSES.map((s, i) => {
        const Icon = ICONS[s];
        const active = i === idx;
        const past = i < idx;
        return (
          <div
            key={s}
            data-testid={`status-step-${s.toLowerCase().replace(/\s+/g, "-")}`}
            className={`relative rounded-xl border p-4 transition-[border-color,background-color] duration-300 ${
              active ? "border-teal bg-teal/10 shadow-[0_0_30px_-12px_rgba(20,184,166,.8)]" : past ? "border-teal/30 bg-white/[0.02]" : "border-line bg-white/[0.02]"
            }`}
          >
            <Icon size={20} className={active ? "text-teal" : past ? "text-teal/60" : "text-slate-500"} />
            <div className={`mt-3 font-display text-sm font-semibold ${active ? "text-white" : "text-slate-400"}`}>{s}</div>
            <div className="mt-1 font-mono text-[10px] text-slate-500">STATE {i + 1}/4</div>
            {active && <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-teal animate-beat" />}
          </div>
        );
      })}
    </div>
  );
}
