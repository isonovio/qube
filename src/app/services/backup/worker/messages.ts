import type { BackupPlan } from "#src/app/services/backup/models/plan.ts";

export type PlanResponse = { plan: BackupPlan | null } | { error: string };
