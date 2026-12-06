import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import { idbDel, idbGet, idbSet } from "../lib/idb";
import { deriveIccAuthKey, unlockIccPrivateKey } from "../lib/crypto";

const Ctx = createContext(null);
export const useIcc = () => useContext(Ctx);
const STORAGE_KEY = "sr-icc-session";

export function IccProvider({ children }) {
  const [auth, setAuth] = useState(() => JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null"));
  const [privateKey, setPrivateKey] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      if (auth) setPrivateKey((await idbGet("icc", "private-key")) || null);
      else await idbDel("icc", "private-key").catch(() => {});
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (username, password, onStep = () => {}) => {
    onStep("derive");
    const auth_key = await deriveIccAuthKey(username, password);
    onStep("verify");
    const data = await api("/icc/login", { method: "POST", body: { username: username.trim().toLowerCase(), auth_key } });
    onStep("unwrap");
    const pk = await unlockIccPrivateKey(password, data.key_bundle.kw_salt, data.key_bundle.wrapped_private_key);
    await idbSet("icc", "private-key", pk);
    const next = { token: data.token, user: data.user };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setPrivateKey(pk);
    setAuth(next);
    onStep("done");
  }, []);

  const logout = useCallback(async () => {
    sessionStorage.removeItem(STORAGE_KEY);
    await idbDel("icc", "private-key").catch(() => {});
    setPrivateKey(null);
    setAuth(null);
  }, []);

  const call = useCallback(async (path, opts = {}) => {
    try {
      return await api(path, { ...opts, token: auth?.token });
    } catch (e) {
      if (e.status === 401) await logout();
      throw e;
    }
  }, [auth, logout]);

  const value = { auth, user: auth?.user, token: auth?.token, privateKey, ready, login, logout, call };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
