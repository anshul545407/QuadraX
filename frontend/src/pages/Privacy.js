import React from "react";
import { AlertTriangle, Check, Fingerprint, Laptop, Network, Server, Users, X } from "lucide-react";
import PageHeader from "../components/PageHeader";

const ACTORS = [
  {
    icon: Server, who: "Corporate IT administrator",
    can: ["That someone on the network contacted the ShadowReport domain, and when", "Device-level evidence if the device is company-managed (MDM, browser history, endpoint agents)"],
    cannot: ["Report content, evidence or replies (end-to-end encrypted)", "Which case a device belongs to — every poll is the same size and rhythm", "Whether a case just got a reply (replies leave in jittered batches)"],
  },
  {
    icon: Users, who: "Manager / respondent",
    can: ["That a complaint exists, if the ICC acts on it", "Inferences from the content itself if details are unique to you"],
    cannot: ["Your name, email, employee ID or phone — never collected", "Server-side logs linking you: no IP or user-agent logging"],
  },
  {
    icon: Network, who: "Network observer (proxy, ISP, Wi-Fi owner)",
    can: ["Your IP address and that you use ShadowReport", "Total traffic volume over time"],
    cannot: ["Content (HTTPS + AES-256-GCM)", "Case activity from response sizes — all 4,096 B (or 65,536 B)", "Refresh panic — the robotic heartbeat keeps a constant 5s rhythm"],
  },
  {
    icon: Server, who: "Relay server operator / database leak",
    can: ["Ciphertext, IVs, salts, wrapped keys, hour-rounded timestamps", "Which of the 4 external labels each case shows"],
    cannot: ["Passcodes (never transmitted) or the plaintext of anything", "Categories, priorities, stages or assignees (encrypted meta)", "Investigator private keys (wrapped by a key derived from their password)"],
  },
];

const LIMITS = [
  { icon: Network, t: "IP addresses", d: "The relay does not log IPs, but your network path still reveals them to proxies and ISPs. Use a personal device on a personal connection, or Tor Browser, for high-risk reports." },
  { icon: Fingerprint, t: "Browser fingerprinting", d: "We set no tracking cookies, but browsers expose fonts, screen size and other traits. A hostile site or extension could fingerprint you. Prefer a clean, private window." },
  { icon: Laptop, t: "Endpoint / device compromise", d: "If your device runs monitoring software, keyloggers or a malicious extension, it can read what you type before encryption. No web app can defend against a compromised endpoint." },
  { icon: Users, t: "Small anonymity sets", d: "In a team of eight, a report about one meeting may identify you by content alone. Padding hides traffic, not context — describe facts, avoid details only you would know." },
  { icon: AlertTriangle, t: "Trust in delivered code", d: "The JavaScript that performs encryption is served by the relay. A malicious operator could ship altered code. Reproducible builds and subresource integrity are on the roadmap." },
  { icon: Server, t: "Residual timing signals", d: "Submissions themselves are not delayed, and a database lookup may differ by microseconds between real and decoy IDs. The demo Inspector endpoint would be disabled in production." },
];

function List({ items, ok }) {
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i} className="flex gap-2 text-sm text-slate-300">
          {ok ? <Check size={15} className="mt-0.5 shrink-0 text-teal" /> : <X size={15} className="mt-0.5 shrink-0 text-rose-300" />}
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
        ShadowReport significantly reduces what can be learned about a reporter. It does not, and cannot, guarantee 100% anonymity. Here is exactly what each party can and cannot learn.
      </PageHeader>

      <div className="grid gap-5 md:grid-cols-2" data-testid="privacy-threat-model">
        {ACTORS.map((a) => (
          <div key={a.who} className="card p-6">
            <div className="flex items-center gap-3"><a.icon size={18} className="text-cyan" /><h3 className="font-display text-lg font-semibold text-white">{a.who}</h3></div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div><div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-rose-300">Can learn</div><List items={a.can} /></div>
              <div><div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-teal">Cannot learn</div><List items={a.cannot} ok /></div>
            </div>
          </div>
        ))}
      </div>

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
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {LIMITS.map((l) => (
            <div key={l.t} className="card p-5">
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
