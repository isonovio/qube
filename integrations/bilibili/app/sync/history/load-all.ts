import type { Library } from "#src/data/library/library.ts";
import { pauseBetweenPages } from "#integrations/bilibili/app/sync/pause.ts";
import { bilibiliAccountKey } from "#integrations/bilibili/data/models/account.ts";

import { type HistoryLoadResult, loadHistory } from "./load.ts";

export async function loadAllHistory(library: Library, onPage: (result: HistoryLoadResult) => Promise<void>, shouldStop: () => boolean): Promise<HistoryLoadResult | null> {
    await library.ready();
    let result: HistoryLoadResult | null = null;
    while (!shouldStop()) {
        result = await loadHistory(
            library,
            result ? { mode: "older", previous: { key: bilibiliAccountKey(result.account.id), status: result.accountStatus } } : { mode: "recent" },
        );
        await onPage(result);
        if (!result.accountStatus.history.cursor || shouldStop()) break;
        await pauseBetweenPages();
    }
    return result;
}
