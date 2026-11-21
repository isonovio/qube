import type { Storage } from "../../../../../src/data/library/access.ts";
import { applyDynamics } from "../../updates/dynamics.ts";
import type { DynamicsAccess } from "../dynamics.ts";
import { loadBilibiliAccountStatus } from "./account.ts";

export function dynamicsAccess(storage: Storage): DynamicsAccess {
    return {
        loadAccountStatus: (identity) => loadBilibiliAccountStatus(storage, identity),
        applyUpdates: (identity, status, videos) => applyDynamics(storage, identity, status, videos),
    };
}
