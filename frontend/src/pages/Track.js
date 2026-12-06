import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FlaskConical, HeartPulse, KeyRound, Loader2, LockOpen, LogOut, RefreshCw } from "lucide-react";
import PageHeader from "../components/PageHeader";
import { StatusShield } from "../components/StatusShield";
import { useCaseSession } from "../context/CaseSession";
import { DEMO_CASES } from "../lib/constants";

function DemoCases({ onUse }) {
  return (
    <div className="card-navy p-6" data-testid="track-demo-cases">
      <div className="flex items-center gap-2"><FlaskConical size={16} className="text-cyan" /><span className="font-mono text-xs font-bold uppercase tracking-widest text-cyan">[DEMO DATA] for judges</span></div>
      <p className="mt-2 text-xs text-slate-400">Open DevTools → Network, unlock each case and compare the <span className="font-mono">poll</span> response sizes.</p>
      <div className="mt-4 space-y-3">
        {DEMO_CASES.map((d, i) => (
          <div key={d.caseId} className="rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white">{d.label}</span>
              <button className="btn-ghost btn-sm" onClick={() => onUse(d)} data-testid={`track-demo-use-${i}`}>Use</button>
            </div>
            <div className="mt-2 break-all font-mono text-[11px] text-slate-300" data-testid={`track-demo-case-id-${i}`}>{d.caseId}</div>
            <div className="break-all font-mono text-[11px] text-slate-500" data-testid={`track-demo-passcode-${i}`}>{d.passcode}</div>
            <div className="mt-1 text-[11px] text-slate-500">{d.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function HeartbeatCard() {
  const { heartbeatOn, setHeartbeatOn, pollLog, session, beatNow } = useCaseSession();
  return (
    <div className="card p-6" data-testid="track-heartbeat-card">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <HeartPulse className={heartbeatOn ? "text-teal" : "text-slate-500"} size={20} />
          <div>
            <div className="font-display font-semibold text-white">Robotic heartbeat</div>
            <div className="text-xs text-slate-400">{session ? "Polling your case" : "Polling decoy IDs"} every 5s</div>
          </div>
        </div>
        <button role="switch" aria-checked={heartbeatOn} onClick={() => setHeartbeatOn(!heartbeatOn)} data-testid="track-heartbeat-toggle"
          className={`relative h-7 w-12 rounded-full border transition-colors ${heartbeatOn ? "border-teal bg-teal/30" : "border-line bg-navy"}`}>
          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${heartbeatOn ? "translate-x-5" : "translate-x-0"}`} />
        </button>
      </div>
      <div className="mt-5 space-y-1.5" data-testid="track-wire-log">
        {pollLog.slice(0, 6).map((p, i) => (
          <div key={p.at + "-" + i} className="flex items-center justify-between rounded-lg bg-navy/60 px-3 py-1.5 font-mono text-[11px]">
            <span className="text-slate-500">{new Date(p.at).toLocaleTimeString()}</span>
            <span className="text-slate-400">{p.kind === "cover" ? "decoy" : "case"}</span>
            <span className="text-teal">{p.bytes} bytes</span>
          </div>
        ))}
        {pollLog.length === 0 && <div className="text-xs text-slate-500">First heartbeat in a few seconds…</div>}
      </div>
      {!heartbeatOn && session && (
        <button className="btn-ghost btn-sm mt-4" onClick={beatNow} data-testid="track-manual-refresh-button"><RefreshCw size={13} /> Check once now</button>
      )}
    </div>
  );
}

function Unlocked() {
  const { session, status, messages, lock } = useCaseSession();
  const icc = messages.filter((m) => m.sender === "icc").length;
  return (
    <div className="card space-y-6 p-6 sm:p-8" data-testid="track-unlocked-view">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="label">Unlocked case</div>
          <div className="break-all font-mono text-cyan" data-testid="track-unlocked-case-id">{session.caseId}</div>
          <div className="mt-1 font-mono text-[10px] text-slate-500">Unlocked from {session.source === "cache" ? "local encrypted cache · 0 network requests" : "relay poll"}</div>
        </div>
        <button className="btn-ghost btn-sm" onClick={lock} data-testid="track-lock-button"><LogOut size={13} /> Lock</button>
      </div>
      <StatusShield status={status} />
      <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-line bg-navy/50 p-4 sm:flex-row sm:items-center">
        <div className="text-sm text-slate-300"><span className="font-semibold text-white" data-testid="track-message-count">{messages.length}</span> decrypted message(s) · {icc} from the ICC</div>
        <Link to="/updates" className="btn-primary btn-sm" data-testid="track-open-updates-button">Open Encrypted Updates <ArrowRight size={14} /></Link>
      </div>
    </div>
  );
}

export default function Track() {
  const { session, unlock } = useCaseSession();
  const [caseId, setCaseId] = useState("");
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await unlock(caseId, passcode);
      setPasscode("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
      <PageHeader eyebrow="Track my report" title="Four states. Nothing more leaks." testId="track-header">
        Your Case ID and passcode are checked locally: the relay sends the same 4,096-byte envelope to everyone and only your passcode can open it.
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {session ? <Unlocked /> : (
            <form onSubmit={submit} className="card space-y-5 p-6 sm:p-8" data-testid="track-unlock-form">
              <div>
                <label className="label" htmlFor="cid">Case ID</label>
                <input id="cid" className="input font-mono" placeholder="QX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" value={caseId} onChange={(e) => setCaseId(e.target.value)} autoComplete="off" spellCheck={false} data-testid="track-case-id-input" />
              </div>
              <div>
                <label className="label" htmlFor="pc">Secret passcode</label>
                <input id="pc" type="password" className="input font-mono" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoComplete="off" data-testid="track-passcode-input" />
              </div>
              {error && <div className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-200" data-testid="track-error">{error}</div>}
              <button className="btn-primary" disabled={busy || !caseId || !passcode} data-testid="track-unlock-button">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <LockOpen size={16} />} Unlock locally
              </button>
              <p className="flex items-center gap-2 font-mono text-[10px] text-slate-500"><KeyRound size={12} /> PBKDF2-SHA256 · 310,000 iterations · runs in this tab</p>
            </form>
          )}
          <HeartbeatCard />
        </div>
        <DemoCases onUse={(d) => { setCaseId(d.caseId); setPasscode(d.passcode); }} />
      </div>
    </div>
  );
}
