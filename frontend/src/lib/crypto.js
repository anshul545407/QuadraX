// Browser-native Web Crypto utilities. Nothing here ever logs secrets.
const enc = new TextEncoder();
const dec = new TextDecoder();
export const PBKDF2_ITERATIONS = 310000;
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CASE_ID_RE = /^(QX|SR)(-[0-9A-HJKMNP-TV-Z]{4}){7}$/;

export const utf8 = (s) => enc.encode(s);

export function b64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
export const unhex = (s) => Uint8Array.from(s.match(/.{2}/g), (h) => parseInt(h, 16));
export const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

const randomChars = (n) => Array.from(randomBytes(n), (b) => ALPHABET[b & 31]).join("");
// 28 Crockford base32 chars = 140 bits of entropy.
export const genCaseId = () => "QX-" + randomChars(28).match(/.{4}/g).join("-");
// 30 chars = 150 bits of entropy.
export const genPasscode = () => randomChars(30).match(/.{5}/g).join("-");
// Shared Crockford-style normalisation: ignore spaces/any dash variant, fix look-alikes (O→0, I/L→1), regroup.
const crockford = (s) => s.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
export function normalizeCaseId(s) {
  const m = crockford(s).match(/^(QX|SR)([0-9A-HJKMNP-TV-Z]{28})$/);
  return m ? `${m[1]}-${m[2].match(/.{4}/g).join("-")}` : s.trim().toUpperCase();
}
export function normalizePasscode(s) {
  const t = crockford(s);
  return /^[0-9A-HJKMNP-TV-Z]{30}$/.test(t) ? t.match(/.{5}/g).join("-") : s.trim().toUpperCase();
}

export async function sha256hex(bytes) {
  return hex(await crypto.subtle.digest("SHA-256", bytes));
}

async function pbkdf2Bits(secret, salt, bits) {
  const base = await crypto.subtle.importKey("raw", utf8(secret), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, base, bits)
  );
}

const importAes = (raw) => crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);

export async function aesEncrypt(key, bytes) {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
  return { iv: b64(iv), ct: b64(ct) };
}
export async function aesDecrypt(key, blob) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(blob.iv) }, key, unb64(blob.ct)));
}
export const encryptJSON = (key, obj) => aesEncrypt(key, utf8(JSON.stringify(obj)));
export const decryptJSON = async (key, blob) => JSON.parse(dec.decode(await aesDecrypt(key, blob)));

// Per-case AES-256 key. The raw bytes are only kept long enough to wrap them twice.
export async function newCaseKey() {
  const raw = randomBytes(32);
  return { raw, key: await importAes(raw) };
}

// Complainant: one PBKDF2 run → 256-bit wrap key + 256-bit auth token (only its SHA-256 is stored server-side).
export async function deriveComplainantKeys(passcode, saltB64) {
  const bits = await pbkdf2Bits(passcode, unb64(saltB64), 512);
  return { wrapKey: await importAes(bits.slice(0, 32)), authToken: hex(bits.slice(32)) };
}
export async function unwrapCaseKeyWithPass(wrapKey, blob) {
  return importAes(await aesDecrypt(wrapKey, blob));
}

// ICC: org RSA-OAEP public key wraps each case key; private key is unwrapped only in the investigator's browser.
export const importIccPublicKey = (spkiB64) =>
  crypto.subtle.importKey("spki", unb64(spkiB64), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
export async function rsaWrap(pub, raw) {
  return b64(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, pub, raw));
}
export async function rsaUnwrapCaseKey(priv, wrappedB64) {
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, priv, unb64(wrappedB64)));
  return importAes(raw);
}
export async function deriveIccAuthKey(username, password) {
  return hex(await pbkdf2Bits(password, utf8(`shadowreport-icc-auth:${username.trim().toLowerCase()}`), 256));
}
export async function unlockIccPrivateKey(password, kwSaltB64, wrapped) {
  const kek = await importAes(await pbkdf2Bits(password, unb64(kwSaltB64), 256));
  const pkcs8 = await aesDecrypt(kek, wrapped);
  return crypto.subtle.importKey("pkcs8", pkcs8, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["decrypt"]);
}

export async function decryptMessage(key, m) {
  try {
    return { ...m, ...(await decryptJSON(key, m)), decrypted: true };
  } catch {
    return { ...m, text: "[Unable to decrypt this message]", attachments: [], decrypted: false };
  }
}
