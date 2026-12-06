// Tiny IndexedDB wrapper. Case caches hold ciphertext only; the ICC store holds a non-extractable CryptoKey.
const DB_NAME = "shadowreport-vault";
const STORES = ["cases", "icc"];

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => STORES.forEach((s) => req.result.objectStoreNames.contains(s) || req.result.createObjectStore(s));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const idbGet = (store, key) => run(store, "readonly", (s) => s.get(key));
export const idbSet = (store, key, val) => run(store, "readwrite", (s) => s.put(val, key));
export const idbDel = (store, key) => run(store, "readwrite", (s) => s.delete(key));
