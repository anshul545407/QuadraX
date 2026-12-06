import React from "react";
import { Link } from "react-router-dom";
import { ShieldHalf } from "lucide-react";
import { TEAM } from "../lib/constants";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-navy" data-testid="site-footer">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <ShieldHalf size={18} className="text-teal" />
            <span className="font-display text-lg font-bold text-white">QuadraX</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
            Anonymous Workplace Protection. Zero-knowledge, metadata-resistant reporting for lean Internal Complaints Committees.
            Strong protection, honestly described — never a promise of perfect anonymity.
          </p>
        </div>
        <div>
          <div className="eyebrow mb-3">Navigate</div>
          <ul className="space-y-2 text-sm text-slate-400">
            <li><Link to="/report" className="hover:text-teal">Raise a Complaint</Link></li>
            <li><Link to="/track" className="hover:text-teal">Track My Case</Link></li>
            <li><Link to="/privacy" className="hover:text-teal">Threat Model</Link></li>
            <li><Link to="/icc/login" className="hover:text-teal">Investigator Portal</Link></li>
          </ul>
        </div>
        <div data-testid="footer-team-credits">
          <div className="eyebrow mb-3">Built by Team QuadraX</div>
          <ul className="space-y-1.5 text-sm text-slate-300">
            {TEAM.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      </div>
      <div className="border-t border-line px-5 py-5 text-center font-mono text-[11px] text-slate-500">
        © 2026 Team QuadraX · QuadraX Anonymous Workplace Protection · All cryptography runs in your browser via the Web Crypto API
      </div>
    </footer>
  );
}
