import type { Library } from "../../../../../src/data/library/library.ts";
import { accountIdentity } from "../../../data/models/account.ts";
import { loadHistory, type HistoryLoadResult } from "./load.ts";

export async function loadAllHistory(library: Library, onPage: (result: HistoryLoadResult) => Promise<void>, shouldStop: () => boolean): Promise<HistoryLoadResult | null> {
    await library.ready();
    let result: HistoryLoadResult | null = null;
    while (!shouldStop()) {
        result = await loadHistory(
            library,
            result ? { mode: "older", previous: { identity: accountIdentity(result.account.id), status: result.accountStatus } } : { mode: "recent" },
        );
        await onPage(result);
        if (!result.accountStatus.history.cursor || shouldStop()) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return result;
}
