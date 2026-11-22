import type { DirectoryFiles } from "../../../../../src/data/filesystem/access.ts";
import type { SnapshotRecord } from "../../../../../src/data/snapshot/models/record.ts";
import type { Checkpoint } from "../../../../../src/app/services/backup/models/checkpoint.ts";
import { prepare } from "../../../../../src/app/services/backup/planning/prepare.ts";

export const chain = "11111111-1111-4111-8111-111111111111";
export const today = new Date(2026, 10, 14, 12).getTime();
export const tomorrow = new Date(2026, 10, 15, 12).getTime();
export const item: SnapshotRecord = { collection: "items", id: "video", value: { id: "video", title: "视频", parts: [{ cid: 1 }] } };
export const state: SnapshotRecord = { collection: "itemStatuses", id: "video", value: { itemId: "video", state: "unwatched" } };

export function snapshot(records = [item, state], previous: Checkpoint | null = null, now = today) {
    return prepare({ kind: "snapshot", records, previous, chainId: chain, now })!;
}

export function fixture() {
    const disk = new Map<string, Blob>();
    let saved: Checkpoint | null = null;
    const files: DirectoryFiles = {
        async read(name) {
            const value = disk.get(name);
            if (!value) throw new Error("File missing");
            return value;
        },
        async write(name, value) {
            disk.set(name, value);
        },
        async names() {
            return [...disk.keys()];
        },
        async remove(name) {
            disk.delete(name);
        },
    };
    return {
        disk,
        files,
        get saved() {
            return saved;
        },
        access: {
            files,
            async save(next: Checkpoint) {
                saved = next;
            },
        },
    };
}
