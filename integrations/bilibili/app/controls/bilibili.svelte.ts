import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { errorMessage } from "#src/app/services/operations/operation.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import { approveAccount } from "#src/data/library/updates/account.ts";
import type { BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";
import { UnknownAccountError } from "#integrations/bilibili/app/accounts/unknown-account.ts";
import type { LoadGate } from "#integrations/bilibili/app/services/load-gate.svelte.ts";
import { refreshDue, refreshIntervalMs, refreshOutcome } from "#integrations/bilibili/app/services/scheduling.ts";
import { loadFollowings } from "#integrations/bilibili/app/sync/followings/load.ts";
import { type HistoryLoadResult, loadHistory } from "#integrations/bilibili/app/sync/history/load.ts";
import { loadAllHistory } from "#integrations/bilibili/app/sync/history/load-all.ts";
import { accountIdentity } from "#integrations/bilibili/data/models/account.ts";
import { readRefreshState, saveRefreshState } from "#integrations/bilibili/data/storage/refresh-state.ts";

import { refreshUpdates } from "./refresh.ts";

export type BilibiliLoad = "refresh" | "recentHistory" | "olderHistory" | "allHistory" | "followedFeeds";

export type BilibiliState =
    | { phase: "idle" }
    | { phase: "loading"; load: BilibiliLoad }
    // The signed-in account is not approved yet; confirming approves it and starts the same load again.
    // failure reports an approval that could not be saved.
    | { phase: "confirming"; account: BilibiliSession; load: BilibiliLoad; failure: string | null }
    | { phase: "failed"; message: string };

export interface BilibiliControl {
    readonly state: BilibiliState;
    refresh(): Promise<void>;
    loadRecentHistory(): Promise<void>;
    loadOlderHistory(): Promise<void>;
    loadAllHistory(): Promise<void>;
    loadFollowedFeeds(): Promise<void>;
    confirm(): Promise<void>;
    cancel(): void;
    start(): void;
    dispose(): void;
}

export function createBilibiliControl(library: Library, jobs: Jobs, gate: LoadGate): BilibiliControl {
    let state = $state.raw<BilibiliState>({ phase: "idle" });
    let timer: ReturnType<typeof setInterval> | undefined;
    const job = createJobControl(jobs, "bilibili");

    function refreshIsDue(): boolean {
        return refreshDue(readRefreshState(localStorage), Date.now());
    }

    function refreshPeriodically(): void {
        if (!gate.busy && state.phase !== "confirming" && !job.disposed() && refreshIsDue()) void run("refresh", true);
    }

    async function reportHistory(result: HistoryLoadResult): Promise<void> {
        job.progress(result.accountStatus.history.stopReason || `${result.accountStatus.history.pages} history page(s) loaded for ${result.account.name ?? result.account.id}.`);
    }

    function reportFollowings(loaded: number, total: number): void {
        job.progress(`Loading followed feeds: ${loaded} / ${total}`);
    }

    // What each load does, and whether its job offers Stop. Only a refresh distinguishes an automatic run and collects step failures.
    const loads: Record<BilibiliLoad, { stoppable: boolean; perform(failures: string[], automatic: boolean): Promise<unknown> }> = {
        refresh: {
            stoppable: true,
            perform: (failures, automatic) =>
                refreshUpdates(library, { shouldStop: job.shouldStop, progress: job.progress, failed: (message) => failures.push(message) }, automatic),
        },
        recentHistory: { stoppable: false, perform: async () => reportHistory(await loadHistory(library, { mode: "recent" })) },
        olderHistory: { stoppable: false, perform: async () => reportHistory(await loadHistory(library, { mode: "resume" })) },
        allHistory: { stoppable: true, perform: () => loadAllHistory(library, reportHistory, job.shouldStop) },
        followedFeeds: { stoppable: true, perform: () => loadFollowings(library, reportFollowings, job.shouldStop) },
    };

    function recordRefresh(outcome: BilibiliState): BilibiliState {
        const summary = outcome.phase === "confirming" ? "Account confirmation required." : bilibiliFailure(outcome);
        try {
            saveRefreshState(localStorage, refreshOutcome(Date.now(), summary, job.shouldStop()));
            return outcome;
        } catch {
            return outcome.phase === "confirming" ? outcome : { phase: "failed", message: [summary, "Could not save refresh status."].filter(Boolean).join(" ") };
        }
    }

    function settled(failures: string[]): BilibiliState {
        return failures.length ? { phase: "failed", message: failures.join(" ") } : { phase: "idle" };
    }

    async function runLoad(load: BilibiliLoad, automatic: boolean): Promise<BilibiliState> {
        const failures: string[] = [];
        let outcome: BilibiliState;
        job.start("Loading Bilibili…", loads[load].stoppable);
        try {
            await library.ready();
            if (!job.shouldStop()) await loads[load].perform(failures, automatic);
            outcome = settled(failures);
        } catch (cause) {
            if (cause instanceof UnknownAccountError) outcome = { phase: "confirming", account: cause.account, load, failure: null };
            else outcome = settled([...failures, errorMessage(cause, "Could not load updates.")]);
        } finally {
            job.finish();
        }
        return load === "refresh" ? recordRefresh(outcome) : outcome;
    }

    async function run(load: BilibiliLoad, automatic: boolean = false): Promise<void> {
        if (job.disposed()) return;
        try {
            await gate.run(async () => {
                if (job.disposed() || (automatic && !refreshIsDue())) return;
                state = { phase: "loading", load };
                state = await runLoad(load, automatic);
            }, automatic);
        } catch (cause) {
            state = { phase: "failed", message: errorMessage(cause, "Could not start refresh.") };
        }
    }

    async function approve(account: BilibiliSession): Promise<boolean> {
        await library.ready();
        if (job.disposed()) return false;
        await approveAccount(library, accountIdentity(account.id), account.name);
        return true;
    }

    return {
        get state() {
            return state;
        },
        refresh: () => run("refresh"),
        loadRecentHistory: () => run("recentHistory"),
        loadOlderHistory: () => run("olderHistory"),
        loadAllHistory: () => run("allHistory"),
        loadFollowedFeeds: () => run("followedFeeds"),
        async confirm() {
            if (state.phase !== "confirming" || gate.busy || job.disposed()) return;
            const { account, load } = state;
            let approved = false;
            try {
                await gate.run(async () => {
                    approved = await approve(account);
                });
            } catch (cause) {
                state = { phase: "confirming", account, load, failure: errorMessage(cause, "Could not save account.") };
            }
            if (!approved) return;
            state = { phase: "idle" };
            await run(load);
        },
        cancel() {
            if (state.phase === "confirming") state = { phase: "idle" };
        },
        start() {
            if (timer === undefined && !job.disposed()) timer = setInterval(refreshPeriodically, refreshIntervalMs);
        },
        dispose() {
            if (timer !== undefined) clearInterval(timer);
            timer = undefined;
            job.dispose();
        },
    };
}

export function bilibiliFailure(state: BilibiliState): string {
    return state.phase === "failed" ? state.message : state.phase === "confirming" ? (state.failure ?? "") : "";
}
