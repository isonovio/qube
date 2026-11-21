import type { Storage } from "../../../../../src/data/library/access.ts";
import { applyVideoUpdates } from "../../updates/history.ts";
import type { HistoryAccess } from "../history.ts";
import { loadBilibiliAccountStatus } from "./account.ts";

export function historyAccess(storage: Storage): HistoryAccess {
    return {
        loadAccountStatus: (identity) => loadBilibiliAccountStatus(storage, identity),
        applyUpdates: (identity, status, updates) => applyVideoUpdates(storage, identity, status, updates),
    };
}
