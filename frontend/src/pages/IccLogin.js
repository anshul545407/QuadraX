import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { CheckCircle2, Loader2, LogIn, ShieldCheck, UserCog, Zap } from "lucide-react";
import PageHeader from "../components/PageHeader";
import { useIcc } from "../context/IccSession";
import { DEMO_ICC } from "../lib/constants";

const STEPS = [
  { id: "derive", label: "Derive auth key locally (PBKDF2)" },
  { id: "verify", label: "Verify with relay (password never sent)" },
  { id: "unwrap", label: "Unwrap RSA private key in browser" },
];

export default function IccLogin() {
  const { login, user, ready } = useIcc();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState(null);
  const [error, setError] = useState("");

  if (ready && user) return <Navigate to="/icc/dashboard" replace />;

  const run = async (u, p) => {
    setError("");
    try {
      await login(u, p, setStep);
      navigate("/icc/dashboard");
    } catch (e) {
      setStep(null);
      setError(e.message.includes("decrypt") || e.name === "OperationError" ? "Key unlock failed." : e.message);
    }
  };
  const busy = step && step !== "done";
  const idx = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 lg:px-8">
      <PageHeader eyebrow="ICC · Investigator portal" title="Secure investigator sign-in" testId="icc-login-header">
        Role-based access for the Internal Complaints Committee. Your password derives two separate keys: one proves who you are, the other unlocks your private decryption key — only in this browser.
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <form className="card space-y-5 p-6 sm:p-8" onSubmit={(e) => { e.preventDefault(); run(username, password); }} data-testid="icc-login-form">
          <div>
            <label className="label" htmlFor="u">Username</label>
            <input id="u" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" placeholder="icc.investigator" data-testid="icc-login-username-input" />
          </div>
          <div>
            <label className="label" htmlFor="p">Password</label>
            <input id="p" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" data-testid="icc-login-password-input" />
          </div>
          {error && <div className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-200" data-testid="icc-login-error">{error}</div>}
          <button className="btn-primary w-full" disabled={busy || !username || !password} data-testid="icc-login-submit-button">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />} Sign in
          </button>
          <div className="grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
            <button type="button" className="btn-ghost border-teal/50 text-teal" disabled={busy} onClick={() => run(DEMO_ICC.investigator.username, DEMO_ICC.investigator.password)} data-testid="icc-demo-investigator-login-button">
              <Zap size={15} /> Demo Investigator Login
            </button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => run(DEMO_ICC.admin.username, DEMO_ICC.admin.password)} data-testid="icc-demo-admin-login-button">
              <UserCog size={15} /> Demo Admin Login
            </button>
          </div>
        </form>
        <aside className="space-y-5">
          <div className="card p-6">
            <div className="eyebrow mb-4">Sign-in pipeline</div>
            <ol className="space-y-3">
              {STEPS.map((s, i) => (
                <li key={s.id} className="flex items-center gap-3 text-sm">
                  {step === "done" || idx > i ? <CheckCircle2 size={16} className="text-teal" /> : idx === i ? <Loader2 size={16} className="animate-spin text-cyan" /> : <span className="h-4 w-4 rounded-full border border-slate-600" />}
                  <span className={idx >= i || step === "done" ? "text-slate-200" : "text-slate-500"}>{s.label}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="card-navy p-6 text-sm text-slate-400" data-testid="icc-demo-credentials">
            <div className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-cyan"><ShieldCheck size={14} /> [DEMO DATA] accounts</div>
            <div className="space-y-1 font-mono text-xs">
              <div>Investigator · {DEMO_ICC.investigator.username} / {DEMO_ICC.investigator.password}</div>
              <div>Admin · {DEMO_ICC.admin.username} / {DEMO_ICC.admin.password}</div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
