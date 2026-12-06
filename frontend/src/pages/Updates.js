import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, Database, Loader2, Lock, MessageSquareLock, Paperclip, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../components/PageHeader";
import { StatusChip } from "../components/StatusShield";
import { useCaseSession } from "../context/CaseSession";
import { ALLOWED_TYPES } from "../lib/sanitize";

function MessageItem({ m, active, onOpen }) {
  const mine = m.sender === "complainant";
  return (
    <button onClick={onOpen} data-testid={`updates-message-${m.seq}`}
      className={`w-full rounded-xl border p-4 text-left transition-[border-color,background-color] ${active ? "border-teal bg-teal/10" : "border-line bg-navy/40 hover:border-teal/40"}`}>
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-widest">
        <span className={mine ? "text-slate-400" : "text-cyan"}>{mine ? "You" : "ICC"} · #{m.seq}</span>
        <span className="text-slate-500">{new Date(m.released_at).toLocaleDateString()}</span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-slate-300">{m.text}</p>
    </button>
  );
}

function Reader({ m }) {
  if (!m) return <div className="grid h-full place-items-center p-10 text-center text-sm text-slate-500">Select a message to read it.</div>;
  return (
    <div className="p-6" data-testid="updates-reader">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="chip border-teal/40 bg-teal/10 text-teal" data-testid="updates-cache-badge"><Database size={11} />{" "}<span>Rendered from local decrypted cache</span></span>
        <span className="chip border-cyan/40 bg-cyan/10 text-cyan" data-testid="updates-zero-requests-badge">0 network requests to open</span>
      </div>
      <div className="font-mono text-[11px] text-slate-500">{m.sender === "icc" ? "From the ICC" : "Your follow-up"} · released {new Date(m.released_at).toLocaleString()}</div>
      <p className="mt-4 whitespace-pre-wrap leading-relaxed text-slate-200" data-testid="updates-reader-text">{m.text}</p>
      {m.attachments?.length > 0 && (
        <div className="mt-5 space-y-1">
          {m.attachments.map((a) => <div key={a.id} className="font-mono text-xs text-slate-400"><Paperclip size={11} className="mr-1 inline" />{a.name} · {a.size} B (encrypted, sent to ICC)</div>)}
        </div>
      )}
    </div>
  );
}

function Composer() {
  const { sendFollowup } = useCaseSession();
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await sendFollowup(text.trim(), files);
      setText("");
      setFiles([]);
      toast.success("Encrypted follow-up delivered to the relay");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send} className="card space-y-4 p-6" data-testid="updates-followup-form">
      <div className="flex items-center gap-2 font-display font-semibold text-white"><MessageSquareLock size={16} className="text-teal" /> Confidential follow-up</div>
      <textarea rows={4} maxLength={1500} className="input resize-y" placeholder="Reply to the ICC or add context. Encrypted with your case key before sending." value={text} onChange={(e) => setText(e.target.value)} data-testid="updates-followup-input" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="btn-ghost btn-sm cursor-pointer" data-testid="updates-attach-label">
          <Paperclip size={13} /> {files.length ? `${files.length} file(s) — metadata will be stripped` : "Attach evidence"}
          <input type="file" multiple accept={ALLOWED_TYPES.join(",")} className="hidden" onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))} data-testid="updates-attach-input" />
        </label>
        <div className="flex items-center gap-2">
          {files.length > 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => setFiles([])}><Trash2 size={13} /></button>}
          <button className="btn-primary btn-sm" disabled={busy || !text.trim()} data-testid="updates-followup-send-button">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Encrypt & Send
          </button>
        </div>
      </div>
      <div className="text-right font-mono text-[10px] text-slate-500">{text.length}/1500 · fits the fixed-size envelope</div>
    </form>
  );
}

export default function Updates() {
  const { session, status, messages, outbox, clearCache, requestCount } = useCaseSession();
  const [openSeq, setOpenSeq] = useState(null);

  if (!session) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-24 text-center lg:px-8" data-testid="updates-locked">
        <Lock className="mx-auto text-teal" size={28} />
        <h1 className="h-display mt-5 text-3xl">Your updates are locked</h1>
        <p className="mt-3 text-slate-400">Unlock your case on the Track page. If this browser has seen it before, it opens from the local encrypted cache without any network request.</p>
        <Link to="/track" className="btn-primary mt-8" data-testid="updates-go-track-button">Go to Track My Report</Link>
      </div>
    );
  }
  const current = messages.find((m) => m.seq === openSeq);
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
      <PageHeader eyebrow="Encrypted updates" title="Two-way confidential thread" testId="updates-header">
        Messages are decrypted in this tab. Ciphertext is cached in IndexedDB so re-opening never touches the network.
      </PageHeader>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <StatusChip status={status} testId="updates-status-chip" />
        <span className="chip border-line text-slate-400 font-mono" data-testid="updates-request-counter">relay requests this session: {requestCount}</span>
        <button className="btn-ghost btn-sm ml-auto" onClick={clearCache} data-testid="updates-clear-cache-button"><Trash2 size={13} /> Clear local cache & lock</button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3" data-testid="updates-message-list">
          {messages.length === 0 && outbox.length === 0 && <div className="card p-6 text-sm text-slate-400">No messages yet. The ICC's replies arrive in randomised batches.</div>}
          {messages.map((m) => <MessageItem key={m.id} m={m} active={m.seq === openSeq} onOpen={() => setOpenSeq(m.seq)} />)}
          {outbox.map((o) => (
            <div key={o.id} className="rounded-xl border border-dashed border-line p-4 text-sm text-slate-400" data-testid="updates-outbox-item">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-slate-500"><Clock size={11} /> Sent · syncing on next heartbeat</div>
              <p className="mt-1 line-clamp-2">{o.text}</p>
            </div>
          ))}
        </div>
        <div className="space-y-6">
          <div className="card min-h-[220px]"><Reader m={current} /></div>
          <Composer />
        </div>
      </div>
    </div>
  );
}
