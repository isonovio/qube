import type { BackupRecord } from "./record.ts";

export type BackupPayload = {
    format: "qube-backup";
    version: 1 | 2 | 3 | 4 | 5 | 6;
    chainId: string;
    sequence: number;
    createdAt: number;
    kind: "snapshot" | "increment";
    previousChecksum: string | null;
    records: BackupRecord[];
    deleted: string[];
};
export type BackupFile = { checksum: string; payload: BackupPayload };
