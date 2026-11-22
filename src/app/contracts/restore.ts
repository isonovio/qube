import type { PreparedRestore } from "../../data/snapshot/library/restore.ts";

export interface RestoreCandidate {
    readonly preview: PreparedRestore["preview"];
    restore(): Promise<void | { warning: string }>;
}
export interface RestoreControl {
    readonly busy: boolean;
    readonly error: string;
    readonly preview: (PreparedRestore["preview"] & { name: string }) | null;
    select(): Promise<void>;
    restore(): Promise<void>;
    cancel(): void;
    dispose(): void;
}

export interface RestoreSelection {
    name: string;
    candidate: RestoreCandidate;
}
