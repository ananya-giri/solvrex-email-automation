import JSZip from 'jszip';
import { createHash } from 'crypto';
import { checkDoc } from './analyze';
export interface Extracted { name: string; path: string; buf: Buffer }
export interface Limits { maxFiles: number; maxTotal: number; maxEach: number }
const DEFAULTS: Limits = { maxFiles: 1000, maxTotal: 200 * 1024 * 1024, maxEach: 10 * 1024 * 1024 };
const unsafe = (p: string) => p.includes('\0') || p.startsWith('/') || p.includes('\\') || /^[a-zA-Z]:/.test(p) || p.split('/').includes('..');
/** Extracts only safe PDF/DOCX entries. Nested folders are flattened to basenames; nothing is written to disk. */
export async function extractZip(buf: Buffer, lim: Limits = DEFAULTS) {
  const zip = await JSZip.loadAsync(buf);
  const files: Extracted[] = []; const rejected: { name: string; reason: string }[] = [];
  const seen = new Map<string, string>(); let total = 0;
  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir || path.startsWith('__MACOSX/') || path.split('/').pop()!.startsWith('.')) continue;
    if (unsafe(path)) { rejected.push({ name: path, reason: 'Unsafe path (traversal blocked)' }); continue; }
    if (files.length >= lim.maxFiles) { rejected.push({ name: path, reason: 'Too many files' }); continue; }
    const declared = (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (declared > lim.maxEach) { rejected.push({ name: path, reason: 'File too large' }); continue; }
    const b = Buffer.from(await entry.async('nodebuffer')); const name = path.split('/').pop()!;
    const err = checkDoc(name, b); if (err) { rejected.push({ name: path, reason: err }); continue; }
    total += b.length; if (total > lim.maxTotal) { rejected.push({ name: path, reason: 'Archive exceeds total size limit' }); break; }
    const h = createHash('sha256').update(b).digest('hex'); const prev = seen.get(name);
    if (prev === h) continue; // exact duplicate: attach once
    if (prev) { rejected.push({ name: path, reason: 'Same filename, different content in another folder' }); continue; }
    seen.set(name, h); files.push({ name, path, buf: b });
  }
  return { files, rejected };
}
export function assertNoDuplicateNames(names: string[]) {
  const seen = new Set<string>();
  for (const n of names) { const k = n.toLowerCase(); if (seen.has(k)) throw new Error(`Duplicate document filename: ${n}`); seen.add(k); }
}
