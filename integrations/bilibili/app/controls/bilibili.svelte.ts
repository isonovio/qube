import { createJobControl } from "../../../../src/app/services/jobs/control.ts";
import { libraryStorage } from "../../../../src/app/services/storage/connection.ts";
import { approveAccount } from "../../../../src/data/library/updates/account.ts";
import type { BilibiliSession } from "../../api/endpoints/session.ts";
import { dynamicsAccess } from "../../data/access/storage/dynamics.ts";
import { followingsAccess } from "../../data/access/storage/followings.ts";
import { historyAccess } from "../../data/access/storage/history.ts";
import { UnknownAccountError } from "../accounts/unknown-account.ts";
import { runBilibiliLoad } from "../services/execution.ts";
import { finishRefresh, readRefreshSchedule, refreshDue, refreshIntervalMs } from "../services/scheduling.ts";
import { loadFollowingsControl } from "./followings.ts";
import { loadHistoryControl } from "./history.ts";
import { refreshUpdates } from "./refresh.ts";

export type LoadMode = "recent" | "resume" | "all" | "feeds" | "refresh";

export interface BilibiliControl {
    readonly pending: BilibiliSession | null;
    readonly error: string;
    load(mode: LoadMode, periodic?: boolean): Promise<void>;
    confirm(): Promise<void>;
    cancel(): void;
    start(): () => void;
    dispose(): void;
}

export function createBilibiliControl(isBusy: () => boolean, setBusy: (busy: boolean) => void): BilibiliControl {
    let pending = $state<BilibiliSession | null>(null);
    let error = $state("");

    let pendingMode: LoadMode = "recent";
    const job = createJobControl("bilibili");
    let automatic = false;

    function periodic(): void {
        if (!isBusy() && !pending && !job.disposed() && refreshDue(readRefreshSchedule(localStorage), Date.now())) void load("refresh", true);
    }

    function start(): () => void {
        const timer = setInterval(periodic, refreshIntervalMs);
        return () => clearInterval(timer);
    }

    async function load(mode: LoadMode, periodic = false): Promise<void> {
        if (isBusy() || job.disposed()) return;
        automatic = periodic;
        setBusy(true);
        try {
            await runBilibiliLoad(async () => {
                if (periodic && !refreshDue(readRefreshSchedule(localStorage), Date.now())) return;
                await runLoad(mode);
            }, periodic);
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not start refresh.";
        } finally {
            setBusy(false);
        }
    }

    async function runLoad(mode: LoadMode): Promise<void> {
        pending = null;
        pendingMode = mode;
        job.start("Loading Bilibili…", mode === "all" || mode === "feeds" || mode === "refresh");
        error = "";
        try {
            const storage = await libraryStorage();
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
            } else if (mode === "feeds") await loadFollowingsControl(followingsAccess(storage), context);
            else await loadHistoryControl(historyAccess(storage), mode, context);
        } catch (cause) {
            if (cause instanceof UnknownAccountError) pending = cause.account;
            else error = [error, cause instanceof Error ? cause.message : "Could not load updates."].filter(Boolean).join(" ");
        } finally {
            job.finish();
            if (mode === "refresh") {
                try {
                    finishRefresh(localStorage, Date.now(), pending ? "Account confirmation required." : error, job.shouldStop());
                } catch {
                    error = [error, "Could not save refresh status."].filter(Boolean).join(" ");
                }
            }
        }
    }

    async function confirm(): Promise<void> {
        if (!pending || isBusy()) return;
        automatic = false;
        setBusy(true);
        error = "";
        try {
            await approveAccount(await libraryStorage(), { integration: "bilibili", id: pending.id }, pending.name);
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
        dispose: job.dispose,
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
