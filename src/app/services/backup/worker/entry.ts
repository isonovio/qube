import type { PlanRequest } from "#src/app/services/backup/models/plan.ts";
import { prepare } from "#src/app/services/backup/planning/prepare.ts";

import type { PlanResponse } from "./messages.ts";

self.onmessage = (event: MessageEvent<PlanRequest>) => {
    let response: PlanResponse;
    try {
        response = { plan: prepare(event.data) };
    } catch (cause) {
        response = {
            error: cause instanceof Error ? cause.message : "Could not compare backup records.",
        };
    }
    self.postMessage(response);
};
