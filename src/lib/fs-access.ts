"use client";
/* File System Access API + persistência do handle no IndexedDB (Chrome/Edge). */
const DB = "gestaocore-fs", STORE = "handles", KEY = "root";

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export const fsSupported = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

export async function saveRoot(h: FileSystemDirectoryHandle) {
  try { const db = await idb(); db.transaction(STORE, "readwrite").objectStore(STORE).put(h, KEY); } catch { /* ignora */ }
}
export async function loadRoot(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await idb();
    return await new Promise((res) => {
      const r = db.transaction(STORE).objectStore(STORE).get(KEY);
      r.onsuccess = () => res((r.result as FileSystemDirectoryHandle) ?? null);
      r.onerror = () => res(null);
    });
  } catch { return null; }
}
export async function pickRoot() {
  const h: FileSystemDirectoryHandle = await (window as any).showDirectoryPicker({ mode: "readwrite" });
  await saveRoot(h);
  return h;
}
async function ensurePermission(h: FileSystemDirectoryHandle) {
  const anyH = h as any;
  if ((await anyH.queryPermission?.({ mode: "readwrite" })) === "granted") return true;
  return (await anyH.requestPermission?.({ mode: "readwrite" })) === "granted";
}
export const safeName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_").slice(0, 60) || "Fornecedor";

/** Salva em <raiz>/AAAA-MM/Nome_Do_Fornecedor/<arquivo>. Retorna caminho relativo. */
export async function saveOrganized(root: FileSystemDirectoryHandle, file: File, issueDate: string, supplier: string) {
  if (!(await ensurePermission(root))) throw new Error("Permissão de escrita negada na pasta raiz.");
  const ym = issueDate.slice(0, 7);
  const sup = safeName(supplier);
  const d1 = await root.getDirectoryHandle(ym, { create: true });
  const d2 = await d1.getDirectoryHandle(sup, { create: true });
  const fh = await d2.getFileHandle(file.name, { create: true });
  const w = await (fh as any).createWritable();
  await w.write(file);
  await w.close();
  return `${root.name}/${ym}/${sup}/${file.name}`;
}
