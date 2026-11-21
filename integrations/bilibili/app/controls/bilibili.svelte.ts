import { createJobControl } from "../../../../src/app/services/jobs/control.ts";
import { libraryStorage } from "../../../../src/app/services/storage/connection.ts";
import { approveAccount } from "../../../../src/data/library/updates/account.ts";
import type { BilibiliSession } from "../../api/endpoints/session.ts";
import { dynamicsAccess } from "../../data/access/storage/dynamics.ts";
import { followingsAccess } from "../../data/access/storage/followings.ts";
import { historyAccess } from "../../data/access/storage/history.ts";
import { UnknownAccountError } from "../accounts/unknown-account.ts";
import { runBilibiliLoad } from "../services/execution.ts";
import { refreshDue, refreshOutcome, refreshIntervalMs } from "../services/scheduling.ts";
import { readRefreshState, saveRefreshState } from "../../data/storage/refresh-state.ts";
import { loadFollowings } from "../sync/followings/load.ts";
import { loadHistory, type HistoryLoadResult } from "../sync/history/load.ts";
import { loadAllHistory } from "../sync/history/load-all.ts";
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

export function createBilibiliControl(isBusy: () => boolean, setBusy: (busy: boolean) => void): BilibiliControl {
    let pending = $state<BilibiliSession | null>(null);
    let error = $state("");

    let pendingMode: LoadMode = "recent";
    const job = createJobControl("bilibili");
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
            const storage = await libraryStorage();
            if (job.shouldStop()) return;
            const context = {
                shouldStop: job.shouldStop,
                progress: job.progress,
                failed: (value: string) => {
                    error = [error, value].filter(Boolean).join(" ");
                },
            };
            if (mode === "refresh") {
                await refreshUpdates(
                    {
                        history: historyAccess(storage),
                        followings: followingsAccess(storage),
                        dynamics: dynamicsAccess(storage),
                    },
                    context,
                    automatic,
                );
            } else if (mode === "feeds") {
                await loadFollowings(followingsAccess(storage), (loaded, total) => job.progress(`Loading followed feeds: ${loaded} / ${total}`), job.shouldStop);
            } else {
                const access = historyAccess(storage);
                async function progress(result: HistoryLoadResult): Promise<void> {
                    job.progress(
                        result.accountStatus.history.stopReason || `${result.accountStatus.history.pages} history page(s) loaded for ${result.account.name ?? result.account.id}.`,
                    );
                }
                if (mode === "all") await loadAllHistory(access, progress, job.shouldStop);
                else await progress(await loadHistory(access, { mode }));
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
            const storage = await libraryStorage();
            if (job.disposed()) return;
            await approveAccount(storage, { integration: "bilibili", id: pending.id }, pending.name);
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
