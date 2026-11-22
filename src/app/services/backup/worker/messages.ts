import type { BackupPlan } from "../models/plan.ts";

export type PlanResponse = { plan: BackupPlan | null } | { error: string };
