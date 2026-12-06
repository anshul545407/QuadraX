import React from "react";
import { HeartPulse, KeyRound, Ruler, Timer } from "lucide-react";

const PILLARS = [
  { icon: KeyRound, title: "Zero-Knowledge Encryption", text: "AES-256-GCM in your browser. The case key is wrapped by your passcode (PBKDF2, 310k rounds) and by the ICC's RSA-OAEP key. The server holds neither." },
  { icon: Ruler, title: "Constant-Size Responses", text: "Every status poll is padded to exactly 4,096 bytes. Empty, busy, long-reply and non-existent cases look identical on the wire." },
  { icon: Timer, title: "Jittered Batch Release", text: "Investigator replies and status changes wait in a queue and leave in groups at randomised 5–15s intervals, breaking timing correlation." },
  { icon: HeartPulse, title: "Robotic Heartbeat", text: "Your browser checks in on a fixed 5-second rhythm — even with no case open — so a nervous refresh never stands out." },
];

export default function Pillars() {
  return (
    <div className="stagger grid gap-5 md:grid-cols-2 lg:grid-cols-4" data-testid="pillars-grid">
      {PILLARS.map((p, i) => (
        <div key={p.title} className="card p-6 transition-[border-color,transform] duration-300 hover:-translate-y-1 hover:border-teal/50" data-testid={`pillar-${i + 1}`}>
          <div className="flex items-center justify-between">
            <p.icon size={22} className="text-teal" />
            <span className="font-mono text-xs text-slate-600">0{i + 1}</span>
          </div>
          <h3 className="mt-6 font-display text-lg font-semibold text-white">{p.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">{p.text}</p>
        </div>
      ))}
    </div>
  );
}
