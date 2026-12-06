import React, { useEffect, useState } from "react";
import { Loader2, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useIcc } from "../context/IccSession";

export default function AdminSettings() {
  const { call } = useIcc();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api("/relay/config").then(setS).catch(() => {}); }, []);
  if (!s) return null;
  const save = async () => {
    setBusy(true);
    try {
      const r = await call("/icc/settings", { method: "PUT", body: { pad_size: s.pad_size, jitter_min: Number(s.jitter_min), jitter_max: Number(s.jitter_max) } });
      setS({ ...s, ...r });
      toast.success("Relay settings updated");
    } catch (e) { toast.error(e.message); }
    setBusy(false);
  };
  return (
    <div className="card space-y-4 p-6" data-testid="icc-admin-settings">
      <div className="flex items-center gap-2 font-display font-semibold text-white"><Settings2 size={16} className="text-teal" /> Relay defenses (Admin)</div>
      <div>
        <div className="label">Poll response pad size</div>
        <div className="flex gap-2">
          {[4096, 65536].map((p) => (
            <button key={p} onClick={() => setS({ ...s, pad_size: p })} className={`btn-ghost btn-sm ${s.pad_size === p ? "border-teal text-teal" : ""}`} data-testid={`icc-pad-size-${p}`}>{p.toLocaleString()} bytes</button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Jitter min (s)</label>
          <input type="number" min={1} className="input" value={s.jitter_min} onChange={(e) => setS({ ...s, jitter_min: e.target.value })} data-testid="icc-jitter-min-input" />
        </div>
        <div>
          <label className="label">Jitter max (s)</label>
          <input type="number" min={1} className="input" value={s.jitter_max} onChange={(e) => setS({ ...s, jitter_max: e.target.value })} data-testid="icc-jitter-max-input" />
        </div>
      </div>
      <button className="btn-primary btn-sm" onClick={save} disabled={busy} data-testid="icc-settings-save-button">
        {busy && <Loader2 size={13} className="animate-spin" />} Save settings
      </button>
    </div>
  );
}
