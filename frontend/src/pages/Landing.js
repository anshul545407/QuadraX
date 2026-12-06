import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Boxes, Radar, ShieldCheck } from "lucide-react";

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
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-14 pt-16 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pt-20">
        <div className="stagger">
          <div className="chip w-fit border-teal/40 bg-teal/10 text-teal"><ShieldCheck size={12} /> Zero-knowledge · Metadata-resistant</div>
          <h1 className="h-display mt-6 text-4xl leading-[1.05] sm:text-5xl lg:text-6xl" data-testid="landing-hero-title">
            Encryption hides <span className="text-slate-500 line-through decoration-rose-400/70">what</span> you said.
            <br />ShadowReport also hides <span className="text-teal">that you said it.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400" data-testid="landing-hero-subtitle">
            Most hotlines encrypt the message but leak its metadata: response sizes, timing and how often you check. ShadowReport makes every check-in look identical.
          </p>
          <div className="flex flex-wrap gap-3 pt-6">
            <Link to="/report" className="btn-primary" data-testid="landing-raise-complaint-button">Raise a Complaint <ArrowRight size={16} /></Link>
            <Link to="/track" className="btn-ghost" data-testid="landing-track-case-button">Track My Case</Link>
            <Link to="/icc/login" className="btn-ghost" data-testid="landing-investigator-portal-button">Investigator Portal</Link>
          </div>
        </div>
        <div className="card animate-rise p-6 [animation-delay:.2s]" data-testid="landing-wire-comparison">
          <div className="mb-5 flex items-center gap-2"><Radar size={16} className="text-cyan" /><span className="font-display font-semibold text-white">What a network observer sees</span></div>
          <div className="space-y-5">
            <WireRow label="Typical encrypted hotline" />
            <WireRow label="ShadowReport" uniform />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="card flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center lg:p-10" data-testid="landing-judges-banner">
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
