import type { SnapshotRecord } from "./record.ts";

export type SnapshotPayload = {
    format: "qube-backup";
    version: 1 | 2 | 3 | 4 | 5 | 6;
    chainId: string;
    sequence: number;
    createdAt: number;
    kind: "snapshot" | "increment";
    previousChecksum: string | null;
    records: SnapshotRecord[];
    deleted: string[];
};
export type SnapshotFile = { checksum: string; payload: SnapshotPayload };

export type SnapshotHead = {
    chainId: string;
    sequence: number;
    checksum: string;
    hashes: Record<string, string>;
};
export type SnapshotResult = { file: SnapshotFile; hashes: Record<string, string> };
