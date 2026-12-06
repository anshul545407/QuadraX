import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Activity, Menu, Radar, ShieldHalf, X } from "lucide-react";
import { useCaseSession } from "../context/CaseSession";

const LINKS = [
  { to: "/report", label: "Raise a Complaint", id: "report" },
  { to: "/track", label: "Track My Case", id: "track" },
  { to: "/updates", label: "Encrypted Updates", id: "updates" },
  { to: "/privacy", label: "Privacy & Security", id: "privacy" },
  { to: "/icc/login", label: "Investigator Portal", id: "icc" },
];

function Heartbeat() {
  const { heartbeatOn, lastBeat } = useCaseSession();
  return (
    <div data-testid="navbar-heartbeat-indicator" className="hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 font-mono text-[10px] text-slate-400 lg:flex">
      <span className={`h-2 w-2 rounded-full ${heartbeatOn ? "bg-teal animate-beat" : "bg-slate-600"}`} key={lastBeat} />
      {heartbeatOn ? "HEARTBEAT 5s" : "HEARTBEAT OFF"}
    </div>
  );
}

export default function Navbar({ onInspector }) {
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm transition-colors duration-200 ${isActive ? "text-teal" : "text-slate-300 hover:text-white"}`;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-navy/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 lg:px-8">
        <Link to="/" data-testid="navbar-logo" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-teal/40 bg-teal/10">
            <ShieldHalf size={18} className="text-teal" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Shadow<span className="text-teal">Report</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 xl:flex">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkCls} data-testid={`nav-${l.id}-link`}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Heartbeat />
          <button onClick={onInspector} data-testid="navbar-inspector-button" className="btn-ghost btn-sm border-cyan/40 text-cyan">
            <Radar size={14} /> <span className="hidden sm:inline">Metadata Inspector</span>
          </button>
          <button className="btn-ghost btn-sm xl:hidden" onClick={() => setOpen(!open)} data-testid="navbar-mobile-menu-button" aria-label="Menu">
            {open ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="flex flex-col gap-1 border-t border-line px-5 py-3 xl:hidden" data-testid="navbar-mobile-menu">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkCls} onClick={() => setOpen(false)} data-testid={`mobile-nav-${l.id}-link`}>
              {l.label}
            </NavLink>
          ))}
          <div className="flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-slate-500">
            <Activity size={12} /> Robotic heartbeat keeps a constant 5s rhythm
          </div>
        </nav>
      )}
    </header>
  );
}
