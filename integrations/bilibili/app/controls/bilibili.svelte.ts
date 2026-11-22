import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import { approveAccount } from "#src/data/library/updates/account.ts";
import type { BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";
import { UnknownAccountError } from "#integrations/bilibili/app/accounts/unknown-account.ts";
import { runBilibiliLoad } from "#integrations/bilibili/app/services/execution.ts";
import { refreshDue, refreshIntervalMs, refreshOutcome } from "#integrations/bilibili/app/services/scheduling.ts";
import { loadFollowings } from "#integrations/bilibili/app/sync/followings/load.ts";
import { type HistoryLoadResult, loadHistory } from "#integrations/bilibili/app/sync/history/load.ts";
import { loadAllHistory } from "#integrations/bilibili/app/sync/history/load-all.ts";
import { readRefreshState, saveRefreshState } from "#integrations/bilibili/data/storage/refresh-state.ts";

import { refreshUpdates } from "./refresh.ts";

export type LoadMode = "recent" | "resume" | "all" | "feeds" | "refresh";

export interface BilibiliControl {
    readonly pending: BilibiliSession | null;
    readonly error: string;
    load(mode: LoadMode, periodic?: boolean): Promise<void>;
    confirm(): Promise<void>;
    cancel(): void;
    start(): void;
    dispose(): void;
}

export function createBilibiliControl(library: Library, jobs: Jobs, isBusy: () => boolean, setBusy: (busy: boolean) => void): BilibiliControl {
    let pending = $state<BilibiliSession | null>(null);
    let error = $state("");

    let pendingMode: LoadMode = "recent";
    const job = createJobControl(jobs, "bilibili");
    let timer: ReturnType<typeof setInterval> | undefined;

    function periodic(): void {
        if (!isBusy() && !pending && !job.disposed() && refreshDue(readRefreshState(localStorage), Date.now())) void load("refresh", true);
    }

    function start(): void {
        if (timer !== undefined || job.disposed()) return;
        timer = setInterval(periodic, refreshIntervalMs);
    }

    function dispose(): void {
        if (timer !== undefined) clearInterval(timer);
        timer = undefined;
        job.dispose();
    }

    async function load(mode: LoadMode, periodic = false): Promise<void> {
        if (isBusy() || job.disposed()) return;
        setBusy(true);
        try {
            await runBilibiliLoad(async () => {
                if (job.disposed()) return;
                if (periodic && !refreshDue(readRefreshState(localStorage), Date.now())) return;
                await runLoad(mode, periodic);
            }, periodic);
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not start refresh.";
        } finally {
            setBusy(false);
        }
    }

    async function runLoad(mode: LoadMode, automatic: boolean): Promise<void> {
        pending = null;
        pendingMode = mode;
        job.start("Loading Bilibili…", mode === "all" || mode === "feeds" || mode === "refresh");
        error = "";
        try {
            await library.ready();
            if (job.shouldStop()) return;
            const context = {
                shouldStop: job.shouldStop,
                progress: job.progress,
                failed: (value: string) => {
                    error = [error, value].filter(Boolean).join(" ");
                },
            };
            if (mode === "refresh") {
                await refreshUpdates(library, context, automatic);
            } else if (mode === "feeds") {
                await loadFollowings(library, (loaded, total) => job.progress(`Loading followed feeds: ${loaded} / ${total}`), job.shouldStop);
            } else {
                async function progress(result: HistoryLoadResult): Promise<void> {
                    job.progress(
                        result.accountStatus.history.stopReason || `${result.accountStatus.history.pages} history page(s) loaded for ${result.account.name ?? result.account.id}.`,
                    );
                }
                if (mode === "all") await loadAllHistory(library, progress, job.shouldStop);
                else await progress(await loadHistory(library, { mode }));
            }
        } catch (cause) {
            if (cause instanceof UnknownAccountError) pending = cause.account;
            else error = [error, cause instanceof Error ? cause.message : "Could not load updates."].filter(Boolean).join(" ");
        } finally {
            job.finish();
            if (mode === "refresh") {
                try {
                    saveRefreshState(localStorage, refreshOutcome(Date.now(), pending ? "Account confirmation required." : error, job.shouldStop()));
                } catch {
                    error = [error, "Could not save refresh status."].filter(Boolean).join(" ");
                }
            }
        }
    }

    async function confirm(): Promise<void> {
        if (!pending || isBusy() || job.disposed()) return;
        setBusy(true);
        error = "";
        try {
            await library.ready();
            if (job.disposed()) return;
            await approveAccount(library, { integration: "bilibili", id: pending.id }, pending.name);
            pending = null;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not save account.";
            return;
        } finally {
            setBusy(false);
        }
        await load(pendingMode);
    }
    return {
        load,
        confirm,
        start,
        dispose,
        cancel: () => {
            pending = null;
        },
        get pending() {
            return pending;
        },
        get error() {
            return error;
        },
    };
}
