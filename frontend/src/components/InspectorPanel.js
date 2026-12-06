import React, { useEffect, useState } from "react";
import { Database, Gauge, Timer, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useCaseSession } from "../context/CaseSession";
import { useIcc } from "../context/IccSession";

const TABS = [
  { id: "db", label: "Blind Database", icon: Database },
  { id: "wire", label: "Wire Sizes", icon: Gauge },
  { id: "time", label: "Temporal Decoupling", icon: Timer },
];

function Table({ title, rows, testId }) {
  if (!rows?.length) return <div className="mb-6 text-xs text-slate-500">{title}: no rows</div>;
  const cols = Object.keys(rows[0]);
  const fmt = (v) => (v && typeof v === "object" ? JSON.stringify(v) : String(v));
  return (
    <div className="mb-6" data-testid={testId}>
      <div className="mb-2 font-mono text-[11px] uppercase tracking-widest text-cyan">{title} · {rows.length} rows</div>
      <div className="scroll-thin overflow-x-auto rounded-xl border border-line">
        <table className="min-w-full text-left">
          <thead className="bg-white/[0.03]">
            <tr>{cols.map((c) => <th key={c} className="px-3 py-2 font-mono text-[10px] uppercase text-slate-500">{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                {cols.map((c) => <td key={c} className="mono-cell px-3 py-2">{fmt(r[c])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function WireTab({ state }) {
  const { pollLog } = useCaseSession();
  const sizes = new Set(pollLog.map((p) => p.bytes));
  return (
    <div>
      <div className="mb-4 rounded-xl border border-teal/30 bg-teal/5 p-4 text-sm text-slate-300" data-testid="inspector-wire-verdict">
        {pollLog.length === 0 ? "Waiting for heartbeat polls from this browser…" : sizes.size === 1
          ? `All ${pollLog.length} polls observed by this browser were exactly ${[...sizes][0]} bytes — real cases, empty cases and decoy IDs are indistinguishable by size.`
          : `Observed sizes: ${[...sizes].join(", ")} bytes (pad size was changed during the session).`}
      </div>
      <div className="mb-2 font-mono text-[11px] uppercase tracking-widest text-cyan">This browser · measured response bodies</div>
      <LogList items={pollLog.map((p) => ({ at: p.at, ref: `${p.kind} · ${p.ref}`, bytes: p.bytes, header: p.header }))} testId="inspector-client-wire-log" />
      <div className="mb-2 mt-6 font-mono text-[11px] uppercase tracking-widest text-cyan">Relay · bytes written per poll (all clients)</div>
      <LogList items={(state?.wire_log || []).map((w) => ({ ...w, ref: w.kind, at: w.at * 1000 }))} testId="inspector-server-wire-log" />
    </div>
  );
}

function LogList({ items, testId }) {
  return (
    <div className="scroll-thin max-h-64 overflow-y-auto rounded-xl border border-line" data-testid={testId}>
      {items.length === 0 && <div className="p-3 text-xs text-slate-500">No entries yet.</div>}
      {items.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-3 border-b border-line px-3 py-2 font-mono text-[11px] last:border-0">
          <span className="text-slate-500">{new Date(p.at).toLocaleTimeString()}</span>
          <span className="truncate text-slate-300">{p.ref}</span>
          <span className="text-teal">{p.bytes} B{p.header ? ` · CL ${p.header}` : ""}</span>
        </div>
      ))}
    </div>
  );
}

function TimeTab({ state, countdown, onFlush, onPad, isAdmin, canFlush }) {
  const { heartbeatOn, session } = useCaseSession();
  const b = state?.batch;
  const s = state?.settings;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Metric label="Pending in batch queue" value={b?.pending ?? "–"} testId="inspector-pending-count" />
        <Metric label="Next jittered release" value={`${countdown.toFixed(1)}s`} testId="inspector-release-countdown" />
        <Metric label="Jitter window" value={s ? `${s.jitter_min}–${s.jitter_max}s` : "–"} testId="inspector-jitter-window" />
        <Metric label="Relay polls / 60s" value={state?.cover?.polls_last_60s ?? "–"} testId="inspector-polls-per-minute" />
      </div>
      <div className="rounded-xl border border-line p-4 text-sm text-slate-300" data-testid="inspector-cover-status">
        <div className="font-mono text-[11px] uppercase tracking-widest text-cyan">Cover traffic</div>
        <p className="mt-2">
          Heartbeat is <b className={heartbeatOn ? "text-teal" : "text-amber-300"}>{heartbeatOn ? "ON" : "OFF"}</b> every {s?.heartbeat_seconds || 5}s.{" "}
          {session ? "Polling your unlocked case on a fixed rhythm." : "No case unlocked — polling random decoy IDs so the rhythm never changes."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary btn-sm" onClick={onFlush} disabled={!canFlush} data-testid="inspector-force-flush-button">
          <Zap size={14} /> Force Flush Batch
        </button>
        {[4096, 65536].map((p) => (
          <button key={p} className={`btn-ghost btn-sm ${s?.pad_size === p ? "border-teal text-teal" : ""}`} disabled={!isAdmin}
            onClick={() => onPad(p)} data-testid={`inspector-pad-${p}-button`}>
            Pad {p.toLocaleString()} B
          </button>
        ))}
      </div>
      {!canFlush && <p className="text-xs text-slate-500">Sign in on the Investigator Portal to flush; Admin role changes pad size.</p>}
      <div>
        <div className="mb-2 font-mono text-[11px] uppercase tracking-widest text-cyan">Release history</div>
        <LogList items={(b?.history || []).map((h) => ({ at: h.at * 1000, ref: `${h.trigger} · ${h.cases} case(s)`, bytes: `${h.count} item(s)` })).map((x) => ({ ...x, bytes: x.bytes.replace(" B", "") }))} testId="inspector-release-history" />
      </div>
    </div>
  );
}

function Metric({ label, value, testId }) {
  return (
    <div className="rounded-xl border border-line bg-white/[0.02] p-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="mt-1 font-display text-xl font-semibold text-white" data-testid={testId}>{value}</div>
    </div>
  );
}

export default function InspectorPanel({ open, onClose }) {
  const [tab, setTab] = useState("db");
  const [state, setState] = useState(null);
  const [target, setTarget] = useState(0);
  const [now, setNow] = useState(Date.now());
  const { call, user } = useIcc();

  useEffect(() => {
    if (!open) return undefined;
    const load = () => api("/inspector/state").then((d) => { setState(d); setTarget(Date.now() + d.batch.next_release_in * 1000); }).catch(() => {});
    load();
    const a = setInterval(load, 2000);
    const b = setInterval(() => setNow(Date.now()), 200);
    return () => { clearInterval(a); clearInterval(b); };
  }, [open]);

  if (!open) return null;
  const flush = async () => {
    try {
      const r = await call("/icc/batch/flush", { method: "POST" });
      toast.success(`Batch flushed: ${r.released} item(s) released`);
    } catch (e) { toast.error(e.message); }
  };
  const setPad = async (pad_size) => {
    try {
      await call("/icc/settings", { method: "PUT", body: { pad_size } });
      toast.success(`Poll responses now padded to ${pad_size} bytes`);
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="fixed inset-0 z-50" data-testid="inspector-panel">
      <div className="absolute inset-0 bg-navy/70 backdrop-blur-sm" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-2xl animate-drawer flex-col border-l border-line bg-plum">
        <div className="flex items-start justify-between gap-4 border-b border-line p-5">
          <div>
            <div className="eyebrow">Live · refreshes every 2s</div>
            <h2 className="h-display mt-1 text-xl">Metadata & Blind Relay Inspector</h2>
          </div>
          <button className="btn-ghost btn-sm" onClick={onClose} data-testid="inspector-close-button"><X size={14} /></button>
        </div>
        <div className="flex gap-1 border-b border-line px-3">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} data-testid={`inspector-tab-${t.id}`}
              className={`flex items-center gap-2 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${tab === t.id ? "border-teal text-teal" : "border-transparent text-slate-400 hover:text-white"}`}>
              <t.icon size={14} /> <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto p-5">
          {tab === "db" && (
            <div data-testid="inspector-db-view">
              <p className="mb-5 text-sm text-slate-400">Raw rows exactly as the relay stores them. Only ciphertext, IVs, salts, a hashed verifier and one of four external labels — no names, no categories, no IPs.</p>
              <Table title="cases" rows={state?.db.cases} testId="inspector-db-cases" />
              <Table title="messages" rows={state?.db.messages} testId="inspector-db-messages" />
              <Table title="batch_queue (pending)" rows={state?.db.queue} testId="inspector-db-queue" />
              <Table title="attachments (ciphertext omitted)" rows={state?.db.attachments} testId="inspector-db-attachments" />
            </div>
          )}
          {tab === "wire" && <WireTab state={state} />}
          {tab === "time" && (
            <TimeTab state={state} countdown={Math.max(0, (target - now) / 1000)} onFlush={flush} onPad={setPad}
              isAdmin={user?.role === "Admin"} canFlush={!!user} />
          )}
        </div>
      </aside>
    </div>
  );
}
