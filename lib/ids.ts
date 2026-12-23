import { createHash, randomUUID } from "node:crypto";

export function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/** "Jordan Rivera" -> "Jordan"; "Dr. Sam Lee" -> "Dr. Lee". */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (/^(dr|mr|mrs|ms|mx)\.?$/i.test(parts[0]) && parts.length > 1) return `${parts[0]} ${parts[parts.length - 1]}`;
  return parts[0];
}
