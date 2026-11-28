import type { Case } from "./domain";
const key = "haqbol.case.v1";
export function saveCase(c: Case) {
  localStorage.setItem(key, JSON.stringify(c));
}
export function loadCase(): Case | null {
  try {
    const c = JSON.parse(localStorage.getItem(key) || "null");
    return c?.facts && c?.history ? c : null;
  } catch {
    return null;
  }
}
export function clearCase() {
  localStorage.removeItem(key);
  indexedDB.deleteDatabase("haqbol-media");
}
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("haqbol-media", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function putFile(key: string, blob: Blob) {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction("files", "readwrite");
    tx.objectStore("files").put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  d.close();
}
export async function getFile(key: string): Promise<Blob | undefined> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const r = d.transaction("files").objectStore("files").get(key);
    r.onsuccess = () => {
      d.close();
      resolve(r.result);
    };
    r.onerror = () => reject(r.error);
  });
}
