import type { SnapshotHead } from "../../../../data/snapshot/models/file.ts";

export type Checkpoint = SnapshotHead & {
    libraryRevision?: number;
    filename: string;
    snapshotSequence: number;
    snapshotDay: string;
};

export function backupDay(time: number): string {
    const date = new Date(time);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}
