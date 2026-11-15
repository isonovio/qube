import { runExclusive } from "../../../src/app/services/scheduling/exclusive.ts";
import { createJobControl } from "../../../src/app/services/jobs/control.ts";
import {
    readRefreshSchedule,
    finishRefresh,
    refreshDue,
    refreshIntervalMs,
} from "../scheduling";
import { approveAccount } from "../../../src/data/updates/account";
import { libraryStorage } from "../../../src/app/services/storage/library";
import { followingsAccess } from "../data/followings";
import { loadFollowingsControl } from "../controls/followings.ts";
import { dynamicsAccess } from "../data/dynamics";
import { refreshUpdates } from "../controls/refresh.ts";
import { historyAccess } from "../data/source";
import { loadHistoryControl } from "../controls/history.ts";
import { UnknownAccountError } from "../adapters/account-history";
import type { BilibiliSession } from "../apis/account";

export function createBilibiliControl(
    changed: () => Promise<void>,
    isBusy: () => boolean,
    setBusy: (busy: boolean) => void,
) {
    let pending = $state<BilibiliSession | null>(null);
    let error = $state("");

    type LoadMode = "recent" | "resume" | "all" | "feeds" | "refresh";
    let pendingMode: LoadMode = "recent";
    const job = createJobControl("bilibili");
    let automatic = false;

    function periodic(): void {
        if (
            !isBusy() &&
            !pending &&
            !job.disposed() &&
            refreshDue(readRefreshSchedule(localStorage), Date.now())
        )
            void load("refresh", true);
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
            await runExclusive(
                "qube:bilibili:load",
                async () => {
                    if (
                        periodic &&
                        !refreshDue(
                            readRefreshSchedule(localStorage),
                            Date.now(),
                        )
                    )
                        return;
                    await runLoad(mode);
                },
                navigator.locks,
                periodic,
            );
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not start refresh.";
        } finally {
            setBusy(false);
        }
    }

    async function runLoad(mode: LoadMode): Promise<void> {
        pending = null;
        pendingMode = mode;
        job.start(
            "Loading Bilibili…",
            mode === "all" || mode === "feeds" || mode === "refresh",
        );
        error = "";
        try {
            const storage = await libraryStorage();
            const context = {
                stopped: job.stopped,
                progress: job.progress,
                changed: async () => {
                    if (!job.disposed()) await changed();
                },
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
            } else if (mode === "feeds")
                await loadFollowingsControl(followingsAccess(storage), context);
            else
                await loadHistoryControl(historyAccess(storage), mode, context);
        } catch (cause) {
            if (cause instanceof UnknownAccountError) pending = cause.account;
            else
                error = [
                    error,
                    cause instanceof Error
                        ? cause.message
                        : "Could not load updates.",
                ]
                    .filter(Boolean)
                    .join(" ");
        } finally {
            job.finish();
            if (mode === "refresh") {
                try {
                    finishRefresh(
                        localStorage,
                        Date.now(),
                        pending ? "Account confirmation required." : error,
                        job.stopped(),
                    );
                } catch {
                    error = [error, "Could not save refresh status."]
                        .filter(Boolean)
                        .join(" ");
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
            await approveAccount(
                await libraryStorage(),
                { integration: "bilibili", accountId: pending.id },
                pending.name,
            );
            pending = null;
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not save account.";
            return;
        } finally {
            setBusy(false);
        }
        await load(pendingMode);
    }
    return {
        load,
        confirm,
        periodic,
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
