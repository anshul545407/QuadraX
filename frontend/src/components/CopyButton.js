import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value, testId, label = "Copy" }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const t = document.createElement("textarea");
      t.value = value;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  };
  return (
    <button type="button" onClick={copy} data-testid={testId} className="btn-ghost btn-sm shrink-0">
      {done ? <Check size={14} className="text-teal" /> : <Copy size={14} />}
      {done ? "Copied" : label}
    </button>
  );
}
