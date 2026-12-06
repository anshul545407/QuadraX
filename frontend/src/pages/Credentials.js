import React, { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, Download, KeyRound } from "lucide-react";
import { CopyButton } from "../components/CopyButton";
import PageHeader from "../components/PageHeader";
import { downloadRecoveryCard } from "../lib/recoveryCard";

function SecretField({ label, value, testId }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex-1 break-all rounded-xl border border-teal/30 bg-navy px-4 py-4 font-mono text-base text-cyan sm:text-lg" data-testid={testId}>{value}</div>
        <CopyButton value={value} testId={`${testId}-copy-button`} />
      </div>
    </div>
  );
}

export default function Credentials() {
  const location = useLocation();
  const navigate = useNavigate();
  const [creds] = useState(location.state);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // One-time display: wipe router state so a refresh or back-navigation cannot show it again.
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  if (!creds) return <Navigate to="/track" replace />;

  return (
    <div className="mx-auto max-w-4xl px-5 py-14 lg:px-8">
      <PageHeader eyebrow="Step 2 of 2 · One-time display" title="Your report is encrypted and filed." testId="credentials-header">
        These two values are the only way back into your case. They were generated in this browser and the passcode never left it.
      </PageHeader>

      <div className="mb-8 flex gap-4 rounded-2xl border border-amber-400/50 bg-amber-400/10 p-5" data-testid="credentials-save-warning">
        <AlertTriangle className="mt-0.5 shrink-0 text-amber-300" size={22} />
        <div>
          <div className="font-display text-lg font-bold uppercase tracking-wide text-amber-200">Save this now</div>
          <p className="mt-1 text-sm text-amber-100/80">
            This page will not show them again. Nobody — not the ICC, not IT, not Team QuadraX — can recover a lost passcode. Avoid saving it on a work device or work cloud.
          </p>
        </div>
      </div>

      <div className="card space-y-6 p-6 sm:p-8">
        <SecretField label="Case ID (140-bit)" value={creds.caseId} testId="credentials-case-id" />
        <SecretField label="Secret Passcode (150-bit)" value={creds.passcode} testId="credentials-passcode" />
        <div className="flex flex-wrap gap-3 border-t border-line pt-6">
          <button className="btn-ghost" onClick={() => downloadRecoveryCard(creds.caseId, creds.passcode)} data-testid="credentials-download-card-button">
            <Download size={16} /> Download Recovery Card
          </button>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-300">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-4 w-4 accent-teal-500" data-testid="credentials-saved-checkbox" />
          I have saved my Case ID and passcode somewhere safe.
        </label>
        <button className="btn-primary" disabled={!saved} onClick={() => navigate("/track")} data-testid="credentials-continue-button">
          <KeyRound size={16} /> Continue to Track My Report <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
