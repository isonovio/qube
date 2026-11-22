import type { PreparedRestore } from "#src/data/snapshot/library/restore.ts";

export interface RestoreCandidate {
    readonly preview: PreparedRestore["preview"];
    restore(): Promise<void | { warning: string }>;
}
export interface RestoreSelection {
    name: string;
    candidate: RestoreCandidate;
}
