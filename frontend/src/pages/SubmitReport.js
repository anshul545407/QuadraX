import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, FileLock2, Loader2, Lock, Paperclip, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../components/PageHeader";
import { api } from "../lib/api";
import { CATEGORIES } from "../lib/constants";
import {
  aesEncrypt, b64, deriveComplainantKeys, encryptJSON, genCaseId, genPasscode, hex, importIccPublicKey,
  newCaseKey, randomBytes, rsaWrap, sha256hex, unhex,
} from "../lib/crypto";
import { ALLOWED_TYPES, sanitizeFile } from "../lib/sanitize";

const PIPELINE = [
  "Sanitise evidence metadata",
  "Generate 256-bit case key",
  "Encrypt report (AES-256-GCM)",
  "Derive passcode key (PBKDF2 · 310k)",
  "Wrap case key for ICC (RSA-OAEP)",
  "Upload ciphertext to blind relay",
];

function Pipeline({ step }) {
  return (
    <ol className="space-y-3" data-testid="submit-crypto-pipeline">
      {PIPELINE.map((p, i) => {
        const state = step > i ? "done" : step === i ? "run" : "idle";
        return (
          <li key={p} className="flex items-center gap-3 text-sm">
            {state === "done" ? <CheckCircle2 size={16} className="text-teal" /> : state === "run" ? <Loader2 size={16} className="animate-spin text-cyan" /> : <span className="h-4 w-4 rounded-full border border-slate-600" />}
            <span className={state === "idle" ? "text-slate-500" : "text-slate-200"}>{p}</span>
          </li>
        );
      })}
    </ol>
  );
}

function EvidenceList({ items, onRemove }) {
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="rounded-xl border border-line bg-navy/60 p-3" data-testid={`submit-evidence-item-${i}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-mono text-xs text-slate-200">{it.name}</div>
              <div className="font-mono text-[10px] text-slate-500">{it.originalBytes.toLocaleString()} B → {it.bytes.length.toLocaleString()} B sanitised</div>
            </div>
            <button type="button" className="btn-ghost btn-sm" onClick={() => onRemove(i)} data-testid={`submit-evidence-remove-${i}`}><Trash2 size={13} /></button>
          </div>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {it.removed.map((r) => <li key={r} className="chip border-teal/30 bg-teal/5 text-[10px] font-medium text-teal">stripped: {r}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function SubmitReport() {
  const navigate = useNavigate();
  const [caseId] = useState(genCaseId);
  const [form, setForm] = useState({ category: "", title: "", description: "", incident_date: "" });
  const [evidence, setEvidence] = useState([]);
  const [step, setStep] = useState(-1);
  const [error, setError] = useState("");
  const [config, setConfig] = useState(null);
  const busy = step >= 0;

  useEffect(() => { api("/relay/config").then(setConfig).catch(() => setError("Relay unreachable. Please try again shortly.")); }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const addFiles = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - evidence.length);
    e.target.value = "";
    for (const f of files) {
      try {
        const s = await sanitizeFile(f, evidence.length);
        setEvidence((prev) => [...prev, { ...s, name: `evidence-${prev.length + 1}.${s.name.split(".").pop()}` }]);
      } catch (err) {
        toast.error(err.message);
      }
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.category || form.title.trim().length < 4 || form.description.trim().length < 20) {
      setError("Choose a category, add a title (4+ characters) and a description (20+ characters).");
      return;
    }
    try {
      setStep(0);
      const passcode = genPasscode();
      setStep(1);
      const { raw, key } = await newCaseKey();
      setStep(2);
      const attachments = [];
      const refs = [];
      for (const ev of evidence) {
        const id = hex(randomBytes(16));
        attachments.push({ id, ...(await aesEncrypt(key, ev.bytes)) });
        refs.push({ id, name: ev.name, type: ev.type, size: ev.bytes.length, removed: ev.removed });
      }
      const report = await encryptJSON(key, { ...form, title: form.title.trim(), description: form.description.trim(), attachments: refs, v: 1 });
      const meta = await encryptJSON(key, { category: form.category, priority: "Unassessed", stage: "Intake Triage", assignee: null });
      setStep(3);
      const kdf_salt = b64(randomBytes(16));
      const { wrapKey, authToken } = await deriveComplainantKeys(passcode, kdf_salt);
      const wrapped_key_pass = await aesEncrypt(wrapKey, raw);
      setStep(4);
      const wrapped_key_icc = await rsaWrap(await importIccPublicKey(config.icc_public_key), raw);
      raw.fill(0);
      setStep(5);
      await api("/relay/submit", {
        method: "POST",
        body: { case_id: caseId, kdf_salt, wrapped_key_pass, wrapped_key_icc, report, meta, auth_verifier: await sha256hex(unhex(authToken)), attachments },
      });
      setStep(6);
      navigate("/report/credentials", { state: { caseId, passcode } });
    } catch (err) {
      setStep(-1);
      setError(err.message || "Submission failed");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
      <PageHeader eyebrow="Step 1 of 2 · Anonymous intake" title="Raise a complaint, privately." testId="submit-header">
        We never ask for your name, email, employee ID or phone. Everything below is encrypted in this browser before it is sent.
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <form onSubmit={submit} className="card space-y-6 p-6 sm:p-8" data-testid="submit-report-form">
          <div>
            <label className="label">Case ID · generated locally · read-only</label>
            <div className="relative">
              <input className="input cursor-not-allowed pr-11 font-mono text-cyan" value={caseId} readOnly aria-readonly="true" data-testid="submit-case-id-input" />
              <Lock size={15} className="absolute right-4 top-1/2 -translate-y-1/2 text-teal" />
            </div>
            <p className="mt-2 font-mono text-[10px] text-slate-500">140 bits from crypto.getRandomValues · locked to this report</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="cat">Category</label>
              <select id="cat" className="input" value={form.category} onChange={set("category")} data-testid="submit-category-select">
                <option value="">Select a category…</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="date">Date of incident</label>
              <input id="date" type="date" className="input" value={form.incident_date} max={new Date().toISOString().slice(0, 10)} onChange={set("incident_date")} data-testid="submit-incident-date-input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="title">Title</label>
            <input id="title" className="input" maxLength={140} placeholder="A short summary — avoid details that identify you" value={form.title} onChange={set("title")} data-testid="submit-title-input" />
          </div>
          <div>
            <label className="label" htmlFor="desc">Detailed description</label>
            <textarea id="desc" rows={8} maxLength={8000} className="input resize-y leading-relaxed" placeholder="What happened, where, who was involved, any witnesses…" value={form.description} onChange={set("description")} data-testid="submit-description-input" />
            <div className="mt-1 text-right font-mono text-[10px] text-slate-500">{form.description.length}/8000</div>
          </div>
          <div>
            <label className="label">Evidence (optional · up to 3 · 5 MB each)</label>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-navy/50 px-4 py-6 text-center transition-colors hover:border-teal/60" data-testid="submit-evidence-dropzone">
              <Paperclip size={18} className="text-teal" />
              <span className="text-sm text-slate-300">Images, PDF or text — metadata is stripped here, before encryption</span>
              <input type="file" multiple accept={ALLOWED_TYPES.join(",")} className="hidden" onChange={addFiles} disabled={evidence.length >= 3} data-testid="submit-evidence-input" />
            </label>
            {evidence.length > 0 && <div className="mt-3"><EvidenceList items={evidence} onRemove={(i) => setEvidence(evidence.filter((_, j) => j !== i))} /></div>}
          </div>
          {error && <div className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-200" data-testid="submit-error">{error}</div>}
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy || !config} data-testid="submit-report-button">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <FileLock2 size={16} />} Encrypt & Submit Anonymously
          </button>
        </form>
        <aside className="space-y-5">
          <div className="card p-6">
            <div className="eyebrow mb-4">In-browser pipeline</div>
            <Pipeline step={step} />
          </div>
          <div className="card-navy p-6 text-sm leading-relaxed text-slate-400">
            <div className="mb-2 flex items-center gap-2 font-semibold text-amber-200"><ShieldAlert size={16} /> Before you submit</div>
            For the strongest protection use a personal device on a personal network (not office Wi-Fi or VPN), and avoid details only you would know.
          </div>
        </aside>
      </div>
    </div>
  );
}
