import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, Clock, Download, FileText, Loader2, Lock, Send, Workflow } from "lucide-react";
import { toast } from "sonner";
import { useIcc } from "../context/IccSession";
import { aesDecrypt, decryptJSON, decryptMessage, encryptJSON } from "../lib/crypto";
import { PRIORITIES, STAGES, stageToExternal } from "../lib/constants";
import { StatusChip } from "./StatusShield";

function Attachment({ a, caseKey }) {
  const { call } = useIcc();
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const att = await call(`/icc/attachments/${a.id}`);
      const bytes = await aesDecrypt(caseKey, att);
      const u = URL.createObjectURL(new Blob([bytes], { type: a.type }));
      setUrl(u);
      if (!a.type.startsWith("image/")) {
        const link = document.createElement("a");
        link.href = u;
        link.download = a.name;
        link.click();
      }
    } catch (e) { toast.error("Could not decrypt attachment"); }
    setBusy(false);
  };
  return (
    <div className="rounded-xl border border-line bg-navy/50 p-3" data-testid={`icc-attachment-${a.id.slice(0, 8)}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-xs text-slate-300">{a.name} · {a.size} B</span>
        <button className="btn-ghost btn-sm" onClick={open} disabled={busy} data-testid={`icc-attachment-decrypt-${a.id.slice(0, 8)}`}>
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />} Decrypt
        </button>
      </div>
      {a.removed?.length > 0 && <div className="mt-1 font-mono text-[10px] text-teal/80">sanitised: {a.removed.join(" · ")}</div>}
      {url && a.type.startsWith("image/") && <img src={url} alt="Decrypted evidence" className="mt-3 max-h-64 rounded-lg border border-line" />}
    </div>
  );
}

function Workflow_({ row, caseKey, users, detail, onSaved }) {
  const { call } = useIcc();
  const [stage, setStage] = useState(row.meta?.stage || "Intake Triage");
  const [priority, setPriority] = useState(row.meta?.priority || "Unassessed");
  const [assignee, setAssignee] = useState(row.meta?.assignee || "");
  const [busy, setBusy] = useState(false);
  const external = stageToExternal(stage);
  const save = async () => {
    setBusy(true);
    try {
      const meta = await encryptJSON(caseKey, { ...row.meta, stage, priority, assignee: assignee || null });
      await call(`/icc/cases/${row.case_id}/meta`, { method: "PUT", body: { meta } });
      const pendingStatus = [...(detail.queued || [])].reverse().find((q) => q.kind === "status")?.payload?.status;
      if (external !== (pendingStatus || detail.stage_status)) {
        await call(`/icc/cases/${row.case_id}/status`, { method: "POST", body: { status: external } });
        toast.success(`Saved. External label "${external}" queued for jittered batch release.`);
      } else toast.success("Internal workflow saved (encrypted). External label unchanged.");
      onSaved();
    } catch (e) { toast.error(e.message); }
    setBusy(false);
  };
  return (
    <div className="space-y-4 rounded-xl border border-line p-4" data-testid="icc-workflow-panel">
      <div className="flex items-center gap-2 font-display font-semibold text-white"><Workflow size={15} className="text-teal" /> Internal workflow</div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <label className="label">Investigation stage</label>
          <select className="input" value={stage} onChange={(e) => setStage(e.target.value)} data-testid="icc-stage-select">
            {STAGES.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Priority</label>
          <select className="input" value={priority} onChange={(e) => setPriority(e.target.value)} data-testid="icc-priority-select">
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label">Assigned member</label>
          <select className="input" value={assignee} onChange={(e) => setAssignee(e.target.value)} data-testid="icc-assignee-select">
            <option value="">Unassigned</option>
            {users.map((u) => <option key={u.username} value={u.username}>{u.display_name}</option>)}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400" data-testid="icc-stage-mapping">
          <span className="font-mono">{stage}</span><ArrowRight size={12} /><StatusChip status={external} />
        </div>
        <button className="btn-primary btn-sm" onClick={save} disabled={busy} data-testid="icc-workflow-save-button">
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Lock size={13} />} Encrypt & Save
        </button>
      </div>
    </div>
  );
}

function Thread({ row, caseKey, messages, queued, onSent }) {
  const { call } = useIcc();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const message = await encryptJSON(caseKey, { text: text.trim(), attachments: [], kind: "icc" });
      if (message.ct.length > 2900) throw new Error("Reply too long for the fixed-size envelope.");
      const r = await call(`/icc/cases/${row.case_id}/messages`, { method: "POST", body: { message } });
      toast.success(`Encrypted reply queued · releases in ~${Math.ceil(r.next_release_in)}s (jittered)`);
      setText("");
      onSent();
    } catch (err) { toast.error(err.message); }
    setBusy(false);
  };
  return (
    <div className="space-y-3" data-testid="icc-thread">
      <div className="font-display font-semibold text-white">Encrypted two-way thread</div>
      {messages.map((m) => (
        <div key={m.id} className={`rounded-xl border p-3 text-sm ${m.sender === "icc" ? "border-cyan/30 bg-cyan/5" : "border-line bg-navy/50"}`} data-testid={`icc-thread-message-${m.seq}`}>
          <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">{m.sender === "icc" ? "ICC" : "Complainant"} · #{m.seq} · {new Date(m.released_at).toLocaleString()}</div>
          <p className="mt-1 whitespace-pre-wrap text-slate-200">{m.text}</p>
          {m.attachments?.map((a) => <div key={a.id} className="mt-2"><Attachment a={a} caseKey={caseKey} /></div>)}
        </div>
      ))}
      {queued.map((q) => (
        <div key={q.id} className="rounded-xl border border-dashed border-amber-400/40 p-3 text-sm" data-testid="icc-thread-queued-item">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-amber-300"><Clock size={11} /> Queued for jittered batch release · {q.kind}</div>
          <p className="mt-1 text-slate-300">{q.kind === "status" ? `External label → ${q.payload.status}` : q.text}</p>
        </div>
      ))}
      <form onSubmit={send} className="space-y-2">
        <textarea rows={3} maxLength={1500} className="input" placeholder="Post a confidential update or question to the complainant…" value={text} onChange={(e) => setText(e.target.value)} data-testid="icc-reply-input" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-slate-500">{text.length}/1500 · AES-256-GCM with the case key</span>
          <button className="btn-primary btn-sm" disabled={busy || !text.trim()} data-testid="icc-reply-send-button">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Encrypt & Queue
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CaseDetail({ row, caseKey, users, onChanged }) {
  const { call } = useIcc();
  const [detail, setDetail] = useState(null);
  const [report, setReport] = useState(null);
  const [messages, setMessages] = useState([]);
  const [queued, setQueued] = useState([]);

  const load = useCallback(async () => {
    try {
      const d = await call(`/icc/cases/${row.case_id}`);
      setDetail(d);
      setReport(await decryptJSON(caseKey, d.report));
      setMessages(await Promise.all(d.messages.map((m) => decryptMessage(caseKey, m))));
      setQueued(await Promise.all(d.queued.map(async (q) => (q.kind === "message" ? { ...q, ...(await decryptMessage(caseKey, q.payload)), id: q.id } : q))));
    } catch (e) { toast.error(e.message); }
  }, [call, row.case_id, caseKey]);

  useEffect(() => {
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [load]);

  const refresh = () => { load(); onChanged(); };
  if (!detail || !report) {
    return <div className="card grid min-h-[300px] place-items-center"><Loader2 className="animate-spin text-teal" /></div>;
  }
  return (
    <div className="card space-y-6 p-6" data-testid="icc-case-detail">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">Decrypted locally · RSA-OAEP → AES-256-GCM</div>
          <div className="break-all font-mono text-sm text-cyan" data-testid="icc-detail-case-id">{row.case_id}</div>
        </div>
        <StatusChip status={detail.external_status} testId="icc-detail-external-status" />
      </div>
      <div className="rounded-xl border border-line bg-navy/50 p-4" data-testid="icc-decrypted-report">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-teal"><FileText size={12} /> {report.category} · incident {report.incident_date || "date not given"}</div>
        <h3 className="mt-2 font-display text-lg font-semibold text-white" data-testid="icc-report-title">{report.title}</h3>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-300" data-testid="icc-report-description">{report.description}</p>
        {report.attachments?.length > 0 && (
          <div className="mt-4 space-y-2">{report.attachments.map((a) => <Attachment key={a.id} a={a} caseKey={caseKey} />)}</div>
        )}
      </div>
      <Workflow_ row={row} caseKey={caseKey} users={users} detail={detail} onSaved={refresh} />
      <Thread row={row} caseKey={caseKey} messages={messages} queued={queued} onSent={refresh} />
    </div>
  );
}
