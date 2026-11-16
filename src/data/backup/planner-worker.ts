import { prepareIncrement } from "./increment.ts";
import { prepareBackup } from "./format.ts";
import type { PlanRequest, PlanResponse } from "./planner.ts";

self.onmessage = (event: MessageEvent<PlanRequest>) => {
    let response: PlanResponse;
    try {
        const { records, previous, chainId, now, deleted, forceSnapshot } = event.data;
        response = { plan: deleted && previous ? prepareIncrement(records, deleted, previous, chainId, now) : prepareBackup(records, previous, chainId, now, forceSnapshot) };
    } catch (cause) {
        response = {
            error: cause instanceof Error ? cause.message : "Could not compare backup records.",
        };
    }
    self.postMessage(response);
};
