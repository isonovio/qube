import type { BackupRecord } from "./record.ts";
import type { BackupFile } from "./file.ts";
import type { Checkpoint } from "./checkpoint.ts";

export type BackupPlan = { file: BackupFile; checkpoint: Checkpoint };
export type PlanRequest =
    | { kind: "snapshot"; records: BackupRecord[]; previous: Checkpoint | null; chainId: string; now: number }
    | { kind: "increment"; records: BackupRecord[]; deleted: string[]; previous: Checkpoint; chainId: string; now: number };

export interface BackupPlanner {
    prepare(input: PlanRequest): Promise<BackupPlan | null>;
}
