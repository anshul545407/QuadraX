import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { API, api } from "../lib/api";
import { idbDel, idbGet, idbSet } from "../lib/idb";
import {
  CASE_ID_RE, aesEncrypt, decryptMessage, deriveComplainantKeys, encryptJSON, genCaseId, hex,
  normalizeCaseId, normalizePasscode, randomBytes, sha256hex, unwrapCaseKeyWithPass, utf8,
} from "../lib/crypto";
import { sanitizeFile } from "../lib/sanitize";

const Ctx = createContext(null);
export const useCaseSession = () => useContext(Ctx);

const cacheKeyFor = (caseId) => sha256hex(utf8(`shadowreport-cache:${caseId}`));

export function CaseSessionProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [outbox, setOutbox] = useState([]);
  const [heartbeatOn, setHeartbeatOn] = useState(true);
  const [pollLog, setPollLog] = useState([]);
  const [lastBeat, setLastBeat] = useState(null);
  const [requestCount, setRequestCount] = useState(0);

  const sessionRef = useRef(null);
  const keysRef = useRef(null);
  const cursorRef = useRef(0);
  const rawRef = useRef([]);
  const materialRef = useRef(null);
  const busyRef = useRef(false);

  useEffect(() => {
    api("/relay/config").then(setConfig).catch(() => setConfig(null));
  }, []);

  const rawPoll = useCallback(async (caseId, after, kind) => {
    const url = `${API}/relay/poll/${encodeURIComponent(caseId)}?after=${String(after).padStart(6, "0")}`;
    const res = await fetch(url, { cache: "no-store", referrerPolicy: "no-referrer" });
    const buf = await res.arrayBuffer();
    const entry = {
      at: Date.now(), bytes: buf.byteLength, header: res.headers.get("content-length"), kind,
      ref: kind === "cover" ? "decoy ID" : `${caseId.slice(0, 12)}…`,
    };
    setPollLog((l) => [entry, ...l].slice(0, 30));
    setLastBeat(entry.at);
    setRequestCount((n) => n + 1);
    if (!res.ok) throw new Error("The relay is not reachable right now.");
    return JSON.parse(new TextDecoder().decode(buf));
  }, []);

  const persist = useCallback(async (statusValue) => {
    const s = sessionRef.current;
    if (!s) return;
    await idbSet("cases", s.cacheKey, {
      kdf_salt: materialRef.current.kdf_salt, wk: materialRef.current.wk, status: statusValue,
      cursor: cursorRef.current, messages: rawRef.current, updatedAt: Date.now(),
    });
  }, []);

  const ingest = useCallback(async (body) => {
    setStatus(body.status);
    const fresh = (body.messages || []).filter((m) => m.seq > cursorRef.current);
    if (fresh.length) {
      const decrypted = await Promise.all(fresh.map((m) => decryptMessage(keysRef.current.caseKey, m)));
      rawRef.current = [...rawRef.current, ...fresh];
      cursorRef.current = Math.max(...fresh.map((m) => m.seq));
      setMessages((prev) => [...prev, ...decrypted]);
      setOutbox((o) => o.filter((x) => !fresh.some((m) => m.id === x.id)));
    }
    await persist(body.status);
  }, [persist]);

  const beat = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const s = sessionRef.current;
      if (s) await ingest(await rawPoll(s.caseId, cursorRef.current, "case"));
      else await rawPoll(genCaseId(), 0, "cover");
    } catch {
      /* network hiccup: next heartbeat retries */
    } finally {
      busyRef.current = false;
    }
  }, [ingest, rawPoll]);

  useEffect(() => {
    if (!heartbeatOn) return undefined;
    const t = setInterval(beat, (config?.heartbeat_seconds || 5) * 1000);
    return () => clearInterval(t);
  }, [heartbeatOn, config, beat]);

  const unlock = useCallback(async (caseIdIn, passcodeIn) => {
    const caseId = normalizeCaseId(caseIdIn);
    const passcode = normalizePasscode(passcodeIn);
    if (!CASE_ID_RE.test(caseId)) throw new Error("That Case ID format is not recognised.");
    const cacheKey = await cacheKeyFor(caseId);
    const cached = await idbGet("cases", cacheKey);
    const material = cached || (await rawPoll(caseId, 0, "case"));
    const { wrapKey, authToken } = await deriveComplainantKeys(passcode, material.kdf_salt);
    let caseKey;
    try {
      caseKey = await unwrapCaseKeyWithPass(wrapKey, material.wk);
    } catch {
      throw new Error("Could not unlock. Check your Case ID and Secret Passcode.");
    }
    keysRef.current = { caseKey, authToken };
    materialRef.current = { kdf_salt: material.kdf_salt, wk: material.wk };
    const s = { caseId, cacheKey, source: cached ? "cache" : "network", unlockedAt: Date.now() };
    sessionRef.current = s;
    cursorRef.current = 0;
    rawRef.current = [];
    setMessages([]);
    setOutbox([]);
    if (cached) {
      rawRef.current = cached.messages;
      cursorRef.current = cached.cursor;
      setMessages(await Promise.all(cached.messages.map((m) => decryptMessage(caseKey, m))));
      setStatus(cached.status);
    } else {
      await ingest(material);
    }
    setSession(s);
    return s;
  }, [ingest, rawPoll]);

  const lock = useCallback(() => {
    keysRef.current = null;
    sessionRef.current = null;
    materialRef.current = null;
    setSession(null);
    setStatus(null);
    setMessages([]);
    setOutbox([]);
  }, []);

  const clearCache = useCallback(async () => {
    if (sessionRef.current) await idbDel("cases", sessionRef.current.cacheKey);
    lock();
  }, [lock]);

  const sendFollowup = useCallback(async (text, files) => {
    const s = sessionRef.current;
    const { caseKey, authToken } = keysRef.current;
    const sanitized = await Promise.all(files.map((f, i) => sanitizeFile(f, i)));
    const attachments = [];
    const refs = [];
    for (const f of sanitized) {
      const id = hex(randomBytes(16));
      attachments.push({ id, ...(await aesEncrypt(caseKey, f.bytes)) });
      refs.push({ id, name: f.name, type: f.type, size: f.bytes.length, removed: f.removed });
    }
    const id = hex(randomBytes(16));
    const message = await encryptJSON(caseKey, { text, attachments: refs, kind: "complainant" });
    if (message.ct.length > 2900) throw new Error("Message is too long for the fixed-size envelope. Please shorten it.");
    await api(`/relay/followup/${s.caseId}`, { method: "POST", body: { id, auth_token: authToken, message, attachments } });
    setRequestCount((n) => n + 1);
    setOutbox((o) => [...o, { id, text, attachments: refs, at: Date.now() }]);
  }, []);

  const value = {
    config, session, status, messages, outbox, heartbeatOn, setHeartbeatOn, pollLog, lastBeat,
    requestCount, unlock, lock, clearCache, sendFollowup, beatNow: beat,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
