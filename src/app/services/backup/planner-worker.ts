import { prepareBackup } from "../../../data/backup/format.ts";
import type { PlanRequest, PlanResponse } from "./planner.ts";

self.onmessage = (event: MessageEvent<PlanRequest>) => {
    let response: PlanResponse;
    try {
        const { records, previous, chainId, now } = event.data;
        response = { plan: prepareBackup(records, previous, chainId, now) };
    } catch (cause) {
        response = {
            error:
                cause instanceof Error
                    ? cause.message
                    : "Could not compare backup records.",
        };
    }
    self.postMessage(response);
};
