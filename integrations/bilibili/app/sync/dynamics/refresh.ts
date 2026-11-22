import { day, minute } from "#src/data/duration.ts";
import type { Library } from "#src/data/library/library.ts";
import { fetchDynamicsPage } from "#integrations/bilibili/api/adapters/dynamics/page.ts";
import { fetchWithAccountChecks, signedInAccount } from "#integrations/bilibili/app/accounts/checks.ts";
import { pauseBetweenPages } from "#integrations/bilibili/app/sync/pause.ts";
import { bilibiliAccountKey } from "#integrations/bilibili/data/models/account.ts";
import { applyDynamics } from "#integrations/bilibili/data/updates/dynamics.ts";

import { advanceScan, planScan } from "./scan.ts";

const coverageWindowMs = 7 * day;
const runBudgetMs = minute;
const accountChanged = {
    before: "The Bilibili account changed during dynamics refresh.",
    after: "The Bilibili account changed. This dynamics page was not saved.",
};

export async function refreshDynamics(library: Library, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean, maxPages: number = 50): Promise<void> {
    await library.ready();
    if (shouldStop()) return;
    const startedAt = Date.now();
    const signedIn = await signedInAccount(library);
    const key = bilibiliAccountKey(signedIn.account.id);
    let status = signedIn.status;
    let loaded = 0;
    for (let pages = 0; !shouldStop(); pages++) {
        const update = planScan(status.dynamics, startedAt, startedAt - coverageWindowMs);
        if (!update) return;
        if (pages >= maxPages || Date.now() - startedAt >= runBudgetMs)
            throw new Error("Dynamics refresh paused at its work limit. Saved progress will continue on the next refresh.");
        const { result: page } = await fetchWithAccountChecks(library, signedIn.account.id, accountChanged, () => fetchDynamicsPage(update.offset));
        if (shouldStop()) return;
        status = await applyDynamics(library, key, { ...status, dynamics: advanceScan(status.dynamics, update, page) }, page.videos);
        loaded += page.videos.length;
        await onPage(loaded);
        if (shouldStop()) return;
        await pauseBetweenPages();
    }
}
