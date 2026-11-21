import type { ControlContext } from "../../../../src/app/contracts/context.ts";
import { type HistoryAccess } from "../../data/access/history.ts";
import { loadAllHistory } from "../sync/history/load-all.ts";
import { loadHistory, type HistoryLoadResult } from "../sync/history/load.ts";

export async function loadHistoryControl(access: HistoryAccess, mode: "recent" | "resume" | "all", context: ControlContext): Promise<void> {
    async function progress(result: HistoryLoadResult): Promise<void> {
        context.progress(result.accountStatus.historyStopReason || `${result.accountStatus.historyPages} history page(s) loaded for ${result.account.name ?? result.account.id}.`);
    }
    if (mode === "all") await loadAllHistory(access, progress, context.shouldStop);
    else await progress(await loadHistory(access, { mode }));
}
