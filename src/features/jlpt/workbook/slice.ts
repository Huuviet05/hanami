export type Entry = [number, number, string];

export async function readEntry(file: Blob, [offset, size, digest]: Entry) {
  const bytes = await file.slice(offset, offset + size).arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (Array.from(hash, n => n.toString(16).padStart(2, "0")).join("") !== digest) {
    throw new Error("Invalid workbook data");
  }
  return bytes;
}
