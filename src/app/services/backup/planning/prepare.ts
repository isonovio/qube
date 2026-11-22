import type { BackupPlan, PlanRequest } from "#src/app/services/backup/models/plan.ts";
import { prepareSnapshot } from "./snapshot.ts";
import { prepareIncrement } from "./increment.ts";

export function prepare(input: PlanRequest): BackupPlan | null {
    return input.kind === "snapshot"
        ? prepareSnapshot(input.records, input.previous, input.chainId, input.now)
        : prepareIncrement(input.records, input.deleted, input.previous, input.chainId, input.now);
}
