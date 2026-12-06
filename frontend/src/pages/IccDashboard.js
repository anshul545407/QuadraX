import React, { useCallback, useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { CheckCircle2, Clock, FolderOpen, Layers, LogOut, RefreshCw, Zap } from "lucide-react";
import { toast } from "sonner";
import { useIcc } from "../context/IccSession";
import { decryptJSON, rsaUnwrapCaseKey } from "../lib/crypto";
import { StatusChip } from "../components/StatusShield";
import CaseDetail from "../components/CaseDetail";
import AdminSettings from "../components/AdminSettings";

const PRIORITY_STYLE = {
  Critical: "text-rose-300 border-rose-400/40 bg-rose-400/10",
  High: "text-amber-300 border-amber-400/40 bg-amber-400/10",
  Medium: "text-cyan border-cyan/40 bg-cyan/10",
  Low: "text-slate-300 border-slate-500/40 bg-slate-500/10",
  Unassessed: "text-slate-400 border-line bg-white/[0.02]",
};

function Stat({ icon: Icon, label, value, sub, testId }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between"><span className="text-xs text-slate-400">{label}</span><Icon size={16} className="text-teal" /></div>
      <div className="mt-3 font-display text-3xl font-bold text-white" data-testid={testId}>{value}</div>
      {sub && <div className="mt-1 font-mono text-[10px] text-slate-500">{sub}</div>}
    </div>
  );
}

function CaseTable({ rows, users, selected, onSelect }) {
  const name = (u) => users.find((x) => x.username === u)?.display_name || "Unassigned";
  return (
    <div className="card overflow-hidden" data-testid="icc-case-registry">
      <div className="scroll-thin overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-white/[0.03] font-mono text-[10px] uppercase tracking-widest text-slate-500">
            <tr>{["Case ID", "Category", "Priority", "Assigned", "External status"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.case_id} onClick={() => onSelect(c.case_id)} data-testid={`icc-case-row-${c.case_id}`}
                className={`cursor-pointer border-t border-line transition-colors hover:bg-teal/5 ${selected === c.case_id ? "bg-teal/10" : ""}`}>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-cyan">{c.case_id.slice(0, 13)}…</td>
                <td className="px-4 py-3 text-slate-200">{c.meta?.category || "—"}</td>
                <td className="px-4 py-3"><span className={`chip ${PRIORITY_STYLE[c.meta?.priority] || PRIORITY_STYLE.Unassessed}`}>{c.meta?.priority || "?"}</span></td>
                <td className="px-4 py-3 text-slate-300">{name(c.meta?.assignee)}</td>
                <td className="px-4 py-3"><div className="flex flex-col items-start gap-1"><StatusChip status={c.external_status} />{c.pending > 0 && <span className="chip whitespace-nowrap border-amber-400/40 text-amber-300" data-testid={`icc-case-queued-${c.case_id}`}>{c.pending} queued</span>}</div></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No cases match this filter.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function IccDashboard() {
  const { user, privateKey, ready, call, logout } = useIcc();
  const [stats, setStats] = useState(null);
  const [cases, setCases] = useState([]);
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("all");
  const [countdownTarget, setCountdownTarget] = useState(0);
  const [, setTick] = useState(0);
  const keys = useRef({});

  const load = useCallback(async () => {
    if (!privateKey) return;
    try {
      const [s, cs, us] = await Promise.all([call("/icc/stats"), call("/icc/cases"), call("/icc/users")]);
      const decrypted = await Promise.all(cs.map(async (c) => {
        try {
          keys.current[c.case_id] = keys.current[c.case_id] || (await rsaUnwrapCaseKey(privateKey, c.wrapped_key_icc));
          return { ...c, meta: await decryptJSON(keys.current[c.case_id], c.meta) };
        } catch {
          return { ...c, meta: null };
        }
      }));
      setStats(s);
      setCountdownTarget(Date.now() + s.next_release_in * 1000);
      setCases(decrypted);
      setUsers(us);
    } catch (e) {
      toast.error(e.message);
    }
  }, [call, privateKey]);

  useEffect(() => {
    load();
    const a = setInterval(load, 8000);
    const b = setInterval(() => setTick((t) => t + 1), 500);
    return () => { clearInterval(a); clearInterval(b); };
  }, [load]);

  if (ready && !user) return <Navigate to="/icc/login" replace />;
  if (ready && user && !privateKey) {
    logout();
    return <Navigate to="/icc/login" replace />;
  }

  const flush = async () => {
    try {
      const r = await call("/icc/batch/flush", { method: "POST" });
      toast.success(`Force flush released ${r.released} queued item(s)`);
      load();
    } catch (e) { toast.error(e.message); }
  };

  const rows = cases.filter((c) => filter === "all" || (filter === "mine" ? c.meta?.assignee === user?.username : filter === "open" ? c.external_status !== "Closed" : c.external_status === "Closed"));
  const avg = stats?.avg_resolution_hours;
  const countdown = Math.max(0, (countdownTarget - Date.now()) / 1000);
  const current = cases.find((c) => c.case_id === selected);

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8" data-testid="icc-dashboard">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="eyebrow">ICC dashboard · keys unlocked in this browser</div>
          <h1 className="h-display mt-2 text-3xl sm:text-4xl">Case registry</h1>
          <div className="mt-2 text-sm text-slate-400" data-testid="icc-current-user">{user?.display_name} · <span className="text-teal">{user?.role}</span></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost btn-sm" onClick={load} data-testid="icc-refresh-button"><RefreshCw size={13} /> Refresh</button>
          <button className="btn-primary btn-sm" onClick={flush} data-testid="icc-force-flush-button"><Zap size={13} /> Force Flush Batch</button>
          <button className="btn-ghost btn-sm" onClick={logout} data-testid="icc-logout-button"><LogOut size={13} /> Sign out</button>
        </div>
      </div>

      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={FolderOpen} label="Total open cases" value={stats?.open ?? "–"} sub={`${stats?.total ?? 0} total`} testId="icc-stat-open" />
        <Stat icon={CheckCircle2} label="Closed cases" value={stats?.closed ?? "–"} testId="icc-stat-closed" />
        <Stat icon={Clock} label="Avg resolution time" value={avg == null ? "—" : avg >= 48 ? `${(avg / 24).toFixed(1)}d` : `${avg}h`} sub="hour-rounded timestamps" testId="icc-stat-avg-resolution" />
        <Stat icon={Layers} label="Pending batch queue" value={stats?.pending_batch ?? "–"} sub={countdown > 0 ? `next jittered release in ${countdown.toFixed(1)}s` : "batch releasing…"} testId="icc-stat-pending-batch" />
      </div>

      <div className="mt-8 flex flex-wrap gap-2" data-testid="icc-case-filters">
        {["all", "mine", "open", "closed"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`btn-ghost btn-sm capitalize ${filter === f ? "border-teal text-teal" : ""}`} data-testid={`icc-filter-${f}`}>{f === "mine" ? "Assigned to me" : f}</button>
        ))}
      </div>

      <div className="mt-4 grid gap-6 xl:grid-cols-[1.15fr_1fr]">
        <div className="space-y-6">
          <CaseTable rows={rows} users={users} selected={selected} onSelect={setSelected} />
          {user?.role === "Admin" && <AdminSettings />}
        </div>
        {current ? (
          <CaseDetail key={current.case_id} row={current} caseKey={keys.current[current.case_id]} users={users} onChanged={load} />
        ) : (
          <div className="card grid min-h-[300px] place-items-center p-10 text-center text-sm text-slate-500" data-testid="icc-no-case-selected">
            Select a case to decrypt it locally with your private key.
          </div>
        )}
      </div>
    </div>
  );
}
