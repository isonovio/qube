import type { SnapshotRecord } from "../../../../data/snapshot/models/record.ts";
import type { SnapshotFile } from "../../../../data/snapshot/models/file.ts";
import type { Checkpoint } from "./checkpoint.ts";

export type BackupPlan = { file: SnapshotFile; checkpoint: Checkpoint };
export type PlanRequest =
    | { kind: "snapshot"; records: SnapshotRecord[]; previous: Checkpoint | null; chainId: string; now: number }
    | { kind: "increment"; records: SnapshotRecord[]; deleted: string[]; previous: Checkpoint; chainId: string; now: number };

export interface BackupPlanner {
    prepare(input: PlanRequest): Promise<BackupPlan | null>;
}
