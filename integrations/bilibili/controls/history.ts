import type { ControlContext } from "../../../src/app/contracts/context.ts";
import {
    loadHistory,
    type HistoryAccess,
    type HistoryLoadResult,
} from "../adapters/history.ts";
import { loadAllHistory } from "../adapters/load-all-history.ts";

export async function loadHistoryControl(
    access: HistoryAccess,
    mode: "recent" | "resume" | "all",
    context: ControlContext,
): Promise<void> {
    async function progress(result: HistoryLoadResult): Promise<void> {
        context.progress(
            result.accountStatus.historyStopReason ||
                `${result.accountStatus.historyPages} history page(s) loaded for ${result.account.name ?? result.account.id}.`,
        );
        await context.changed();
    }
    if (mode === "all") await loadAllHistory(access, progress, context.stopped);
    else await progress(await loadHistory(access, { mode }));
}
