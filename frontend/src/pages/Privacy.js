import React from "react";
import { Laptop, Network, Users } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Pillars from "../components/Pillars";

const ACTORS = [
  {
    who: "Corporate IT administrator",
    can: ["That a device contacted the ShadowReport domain, and when", "Device-level evidence on company-managed devices (MDM, endpoint agents, browser history)"],
    cannot: ["Report content, evidence or replies", "Which case a device belongs to (uniform size & rhythm)", "Whether a case just got a reply (jittered batches)"],
  },
  {
    who: "Manager / respondent",
    can: ["That a complaint exists, once the ICC acts on it", "Inferences from details unique to you"],
    cannot: ["Your name, email, employee ID or phone (never collected)", "Server logs linking you (no IP or user-agent logging)"],
  },
  {
    who: "Network observer (proxy, ISP, Wi-Fi owner)",
    can: ["Your IP address and that you use ShadowReport", "Total traffic volume over time"],
    cannot: ["Content (HTTPS + AES-256-GCM)", "Case activity from sizes — every poll is 4,096 B", "Refresh spikes — constant 5s heartbeat"],
  },
  {
    who: "Relay server operator / database leak",
    can: ["Ciphertext, IVs, salts, wrapped keys, hour-rounded timestamps", "Which of the 4 external labels each case shows"],
    cannot: ["Passcodes or any plaintext", "Categories, priorities, stages, assignees (encrypted)", "Investigator private keys (password-wrapped)"],
  },
];

const LIMITS = [
  { icon: Laptop, t: "Endpoint / device compromise", d: "Monitoring software, keyloggers or malicious extensions can read what you type before it is encrypted. No web app can defend a compromised device." },
  { icon: Network, t: "IP address visibility without VPN/Tor", d: "The relay never logs IPs, but proxies and ISPs on your network path still see them. Use a personal network, a trusted VPN or Tor Browser for high-risk reports." },
  { icon: Users, t: "Small anonymity sets", d: "In a small team, the content of a report can identify its author. Padding hides traffic, not context — describe facts, avoid details only you would know." },
];

function Cell({ items, tone }) {
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i} className="flex gap-2 text-sm text-slate-300">
          <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${tone}`} />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Privacy() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
      <PageHeader eyebrow="About privacy & security" title="An honest threat model." testId="privacy-header">
        ShadowReport significantly reduces what can be learned about a reporter. It does not, and cannot, guarantee 100% anonymity.
      </PageHeader>

      <section data-testid="privacy-pillars">
        <div className="eyebrow mb-5">Four pillars · verify each in the Inspector</div>
        <Pillars />
      </section>

      <section className="mt-16" data-testid="privacy-threat-model">
        <div className="eyebrow">Threat model</div>
        <h2 className="h-display mt-3 text-2xl">Who can learn what</h2>
        <div className="card mt-6 overflow-hidden">
          <div className="scroll-thin overflow-x-auto">
            <table className="min-w-[760px] w-full text-left" data-testid="privacy-threat-table">
              <thead className="bg-white/[0.03] font-mono text-[10px] uppercase tracking-widest">
                <tr>
                  <th className="w-1/4 px-5 py-3 text-slate-400">Observer</th>
                  <th className="px-5 py-3 text-rose-300">Can learn</th>
                  <th className="px-5 py-3 text-teal">Cannot learn</th>
                </tr>
              </thead>
              <tbody>
                {ACTORS.map((a, i) => (
                  <tr key={a.who} className="border-t border-line align-top" data-testid={`privacy-threat-row-${i}`}>
                    <td className="px-5 py-4 font-display font-semibold text-white">{a.who}</td>
                    <td className="px-5 py-4"><Cell items={a.can} tone="bg-rose-300" /></td>
                    <td className="px-5 py-4"><Cell items={a.cannot} tone="bg-teal" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="mt-16">
        <div className="eyebrow">Cryptography</div>
        <h2 className="h-display mt-3 text-2xl">What runs in your browser</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["Case key", "Random 256-bit AES-GCM key per case. Encrypts the report, evidence, internal meta and every thread message (fresh 96-bit IV each)."],
            ["Complainant wrap", "PBKDF2-SHA256 (310,000 iterations, 128-bit salt) turns your passcode into a 256-bit wrap key plus a separate auth token. Only SHA-256(token) is stored."],
            ["ICC wrap", "The case key is also wrapped with the committee's RSA-OAEP-3072 public key. Each investigator's private key is stored encrypted under a key derived from their password."],
          ].map(([t, d]) => (
            <div key={t} className="card-navy p-5"><div className="font-display font-semibold text-white">{t}</div><p className="mt-2 text-sm leading-relaxed text-slate-400">{d}</p></div>
          ))}
        </div>
      </section>

      <section className="mt-16" data-testid="privacy-limitations">
        <div className="eyebrow">Known limitations</div>
        <h2 className="h-display mt-3 text-2xl">Where protection ends</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {LIMITS.map((l, i) => (
            <div key={l.t} className="card p-5" data-testid={`privacy-limit-${i}`}>
              <l.icon size={18} className="text-amber-300" />
              <div className="mt-3 font-display font-semibold text-white">{l.t}</div>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{l.d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
