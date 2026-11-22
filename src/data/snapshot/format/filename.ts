import type { SnapshotPayload } from "#src/data/snapshot/models/file.ts";

export function filename(payload: SnapshotPayload): string {
    return `qube-${payload.chainId}-${String(payload.sequence).padStart(12, "0")}.json.gz`;
}

export function parseFilename(name: string): { chainId: string; sequence: number } | null {
    const match = /^qube-([a-f0-9-]{36})-(\d{12})\.json\.gz$/.exec(name);
    return match ? { chainId: match[1]!, sequence: Number(match[2]) } : null;
}
