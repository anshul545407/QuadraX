import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Boxes, EyeOff, HeartPulse, KeyRound, Lock, Radar, Ruler, ShieldCheck, Timer } from "lucide-react";

const PILLARS = [
  { icon: KeyRound, title: "Zero-Knowledge Encryption", text: "AES-256-GCM in your browser. The case key is wrapped by your passcode (PBKDF2, 310k rounds) and by the ICC's RSA-OAEP key. The server holds neither." },
  { icon: Ruler, title: "Constant-Size Responses", text: "Every status poll is padded to exactly 4,096 bytes. Empty, busy, long-reply and non-existent cases look identical on the wire." },
  { icon: Timer, title: "Jittered Batch Release", text: "Investigator replies and status changes wait in a queue and leave in groups at randomised 5–15s intervals, breaking timing correlation." },
  { icon: HeartPulse, title: "Robotic Heartbeat", text: "Your browser checks in on a fixed 5-second rhythm — even with no case open — so a nervous refresh never stands out." },
];

function WireRow({ label, uniform }) {
  const sizes = uniform ? Array(9).fill(40) : [18, 62, 28, 90, 14, 46, 74, 22, 56];
  const gaps = uniform ? Array(9).fill(14) : [4, 26, 8, 40, 6, 18, 30, 3, 12];
  return (
    <div>
      <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest">
        <span className={uniform ? "text-teal" : "text-rose-300"}>{label}</span>
        <span className="text-slate-500">{uniform ? "4096 B · every 5.0s" : "varies · on demand"}</span>
      </div>
      <div className="relative flex h-16 items-end overflow-hidden rounded-xl border border-line bg-navy/70 px-3 pb-3">
        {sizes.map((h, i) => (
          <div key={i} style={{ height: h * 0.45, marginLeft: gaps[i] }}
            className={`w-5 shrink-0 rounded-sm ${uniform ? "bg-teal/70" : "bg-rose-400/60"}`} />
        ))}
        <div className="absolute inset-y-0 w-16 animate-slide bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div>
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-16 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pt-24">
        <div className="stagger">
          <div className="chip w-fit border-teal/40 bg-teal/10 text-teal"><ShieldCheck size={12} /> Zero-knowledge · Metadata-resistant</div>
          <h1 className="h-display mt-6 text-4xl leading-[1.05] sm:text-5xl lg:text-6xl" data-testid="landing-hero-title">
            Encryption hides <span className="text-slate-500 line-through decoration-rose-400/70">what</span> you said.
            <br />ShadowReport also hides <span className="text-teal">that you said it.</span>
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-slate-400">
            Most "anonymous" hotlines encrypt the message but leak everything around it — response sizes, timing, how often you check.
            On a corporate network that metadata alone can point to you. ShadowReport makes every check-in look the same.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/report" className="btn-primary" data-testid="landing-raise-complaint-button">Raise a Complaint <ArrowRight size={16} /></Link>
            <Link to="/track" className="btn-ghost" data-testid="landing-track-case-button">Track My Case</Link>
            <Link to="/icc/login" className="btn-ghost" data-testid="landing-investigator-portal-button">Investigator Portal</Link>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 pt-4 font-mono text-[11px] text-slate-500">
            <span>No name · email · employee ID · phone</span><span>No IP or user-agent logging</span>
          </div>
        </div>
        <div className="card animate-rise p-6 [animation-delay:.2s]" data-testid="landing-wire-comparison">
          <div className="mb-5 flex items-center gap-2"><Radar size={16} className="text-cyan" /><span className="font-display font-semibold text-white">What a network observer sees</span></div>
          <div className="space-y-5">
            <WireRow label="Typical encrypted hotline" />
            <WireRow label="ShadowReport" uniform />
          </div>
          <p className="mt-5 text-xs leading-relaxed text-slate-400">
            Top: bursty, variable-size responses reveal when a case got a reply and when someone anxiously refreshed. Bottom: constant-size, constant-rhythm envelopes carry the same information — invisibly.
          </p>
        </div>
      </section>

      <section className="border-y border-line bg-plum/40">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 lg:grid-cols-[1fr_2fr] lg:px-8">
          <div>
            <div className="eyebrow">Content vs. metadata</div>
            <h2 className="h-display mt-3 text-3xl">Two different surveillance problems</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="card-navy p-6">
              <Lock size={18} className="text-teal" />
              <h3 className="mt-4 font-display text-lg font-semibold text-white">Content encryption</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">Protects the words. Your report, evidence and every follow-up are encrypted before they leave the browser; the server stores opaque blobs only.</p>
            </div>
            <div className="card-navy p-6">
              <EyeOff size={18} className="text-cyan" />
              <h3 className="mt-4 font-display text-lg font-semibold text-white">Metadata resistance</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">Protects the pattern. Padding, batching and a steady heartbeat stop IT logs and proxies from linking a case's activity to one employee's traffic.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
        <div className="eyebrow">Four pillars</div>
        <h2 className="h-display mt-3 max-w-2xl text-3xl">Working defenses, not decorations — verify each one in the Inspector.</h2>
        <div className="stagger mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p, i) => (
            <div key={p.title} className="card group p-6 transition-[border-color,transform] duration-300 hover:-translate-y-1 hover:border-teal/50" data-testid={`landing-pillar-${i + 1}`}>
              <div className="flex items-center justify-between">
                <p.icon size={22} className="text-teal" />
                <span className="font-mono text-xs text-slate-600">0{i + 1}</span>
              </div>
              <h3 className="mt-6 font-display text-lg font-semibold text-white">{p.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="card flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center lg:p-12">
          <div>
            <div className="flex items-center gap-2 text-cyan"><Boxes size={16} /><span className="font-mono text-xs uppercase tracking-widest">For judges</span></div>
            <h3 className="h-display mt-3 text-2xl">Open DevTools → Network, then unlock both demo cases.</h3>
            <p className="mt-2 text-sm text-slate-400">One has a long ICC reply, one is empty. Their poll responses are byte-for-byte the same size.</p>
          </div>
          <Link to="/track" className="btn-primary shrink-0" data-testid="landing-judge-demo-button">Try the demo cases <ArrowRight size={16} /></Link>
        </div>
      </section>
    </div>
  );
}
