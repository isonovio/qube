import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

export const collections = [
    "items",
    "itemStatuses",
    "feeds",
    "feedStatuses",
    "categories",
    "accounts",
    "accountStatuses",
] as const;
export type Collection = (typeof collections)[number];
export type BackupRecord = {
    collection: Collection;
    id: string;
    value: unknown;
};
export type BackupPayload = {
    format: "qube-backup";
    version: 1;
    chainId: string;
    sequence: number;
    createdAt: number;
    kind: "snapshot" | "increment";
    previousChecksum: string | null;
    records: BackupRecord[];
    deleted: string[];
};
export type BackupFile = { checksum: string; payload: BackupPayload };
export type Checkpoint = {
    chainId: string;
    sequence: number;
    checksum: string;
    filename: string;
    snapshotSequence: number;
    snapshotDay: string;
    hashes: Record<string, string>;
};

export function recordKey(
    record: Pick<BackupRecord, "collection" | "id">,
): string {
    return JSON.stringify([record.collection, record.id]);
}

export function canonical(value: unknown): string {
    if (value === null || typeof value !== "object")
        return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    const object = value as Record<string, unknown>;
    return (
        "{" +
        Object.keys(object)
            .filter((key) => object[key] !== undefined)
            .sort()
            .map((key) => JSON.stringify(key) + ":" + canonical(object[key]))
            .join(",") +
        "}"
    );
}

export function checksum(value: unknown): string {
    return bytesToHex(sha256(new TextEncoder().encode(canonical(value))));
}

export function backupDay(time: number): string {
    const date = new Date(time);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

export function filename(payload: BackupPayload): string {
    return `qube-${payload.chainId}-${String(payload.sequence).padStart(12, "0")}.json.gz`;
}

export function prepareBackup(
    records: BackupRecord[],
    previous: Checkpoint | null,
    chainId: string,
    now: number,
): { file: BackupFile; checkpoint: Checkpoint } | null {
    const hashes: Record<string, string> = {};
    const changed: BackupRecord[] = [];
    for (const record of records) {
        const key = recordKey(record);
        if (Object.hasOwn(hashes, key))
            throw new Error("Duplicate record in backup.");
        hashes[key] = checksum(record.value);
        if (hashes[key] !== previous?.hashes[key]) changed.push(record);
    }
    const deleted = Object.keys(previous?.hashes ?? {}).filter(
        (key) => !Object.hasOwn(hashes, key),
    );
    const snapshot = !previous || previous.snapshotDay !== backupDay(now);
    if (!snapshot && !changed.length && !deleted.length) return null;
    const payload: BackupPayload = {
        format: "qube-backup",
        version: 1,
        chainId,
        sequence: (previous?.sequence ?? 0) + 1,
        createdAt: now,
        kind: snapshot ? "snapshot" : "increment",
        previousChecksum: snapshot ? null : previous!.checksum,
        records: snapshot ? records : changed,
        deleted: snapshot ? [] : deleted,
    };
    const file: BackupFile = { payload, checksum: checksum(payload) };
    return {
        file,
        checkpoint: {
            chainId,
            sequence: payload.sequence,
            checksum: file.checksum,
            filename: filename(payload),
            snapshotSequence: snapshot
                ? payload.sequence
                : previous!.snapshotSequence,
            snapshotDay: snapshot ? backupDay(now) : previous!.snapshotDay,
            hashes,
        },
    };
}

export async function encodeBackup(file: BackupFile): Promise<Blob> {
    return new Response(
        new Blob([JSON.stringify(file)])
            .stream()
            .pipeThrough(new CompressionStream("gzip")),
    ).blob();
}

export async function decodeBackup(blob: Blob): Promise<BackupFile> {
    const text = await new Response(
        blob.stream().pipeThrough(new DecompressionStream("gzip")),
    ).text();
    const file = JSON.parse(text) as BackupFile;
    const payload = file?.payload;
    if (
        !payload ||
        payload.format !== "qube-backup" ||
        payload.version !== 1 ||
        !/^[a-f0-9-]{36}$/.test(payload.chainId) ||
        !Number.isSafeInteger(payload.sequence) ||
        payload.sequence < 1 ||
        !Number.isSafeInteger(payload.createdAt) ||
        payload.createdAt < 0 ||
        !["snapshot", "increment"].includes(payload.kind) ||
        !Array.isArray(payload.records) ||
        !Array.isArray(payload.deleted) ||
        payload.records.some(
            (record) =>
                !record ||
                !collections.includes(record.collection) ||
                typeof record.id !== "string" ||
                !record.id ||
                record.value === undefined,
        ) ||
        payload.deleted.some((key) => typeof key !== "string") ||
        (payload.kind === "snapshot"
            ? payload.previousChecksum !== null || payload.deleted.length > 0
            : typeof payload.previousChecksum !== "string") ||
        file.checksum !== checksum(payload)
    )
        throw new Error("Backup is invalid or its checksum does not match.");
    const keys = payload.records.map(recordKey);
    if (new Set(keys).size !== keys.length)
        throw new Error("Backup contains duplicate records.");
    return file;
}

export function replayBackups(files: BackupFile[]): BackupRecord[] {
    const records = new Map<string, BackupRecord>();
    let previous: BackupFile | undefined;
    for (const file of files) {
        const payload = file.payload;
        if (file.checksum !== checksum(payload))
            throw new Error("Backup checksum does not match.");
        if (!previous) {
            if (
                payload.kind !== "snapshot" ||
                payload.previousChecksum !== null
            )
                throw new Error("Restoration must start with a snapshot.");
        } else if (
            payload.chainId !== previous.payload.chainId ||
            payload.sequence !== previous.payload.sequence + 1 ||
            payload.kind !== "increment" ||
            payload.previousChecksum !== previous.checksum
        ) {
            throw new Error("Backup chain has a missing or unrelated file.");
        }
        for (const key of payload.deleted) records.delete(key);
        for (const record of payload.records)
            records.set(recordKey(record), record);
        previous = file;
    }
    if (!previous) throw new Error("No backup snapshot found.");
    return [...records.values()];
}
