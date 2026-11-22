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

export type LoadMode = "recent" | "resume" | "all" | "feeds" | "refresh";

export type BilibiliState =
    | { phase: "idle" }
    | { phase: "loading"; mode: LoadMode }
    // The signed-in account is not approved yet. failure reports an approval that could not be saved.
    | { phase: "confirming"; account: BilibiliSession; mode: LoadMode; failure: string | null }
    | { phase: "failed"; message: string };

export interface BilibiliControl {
    readonly state: BilibiliState;
    load(mode: LoadMode, automatic?: boolean): Promise<void>;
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
        if (!gate.busy && state.phase !== "confirming" && !job.disposed() && refreshIsDue()) void load("refresh", true);
    }

    async function reportHistory(result: HistoryLoadResult): Promise<void> {
        job.progress(result.accountStatus.history.stopReason || `${result.accountStatus.history.pages} history page(s) loaded for ${result.account.name ?? result.account.id}.`);
    }

    async function perform(mode: LoadMode, automatic: boolean, failures: string[]): Promise<void> {
        if (mode === "refresh") await refreshUpdates(library, { shouldStop: job.shouldStop, progress: job.progress, failed: (message) => failures.push(message) }, automatic);
        else if (mode === "feeds") await loadFollowings(library, (loaded, total) => job.progress(`Loading followed feeds: ${loaded} / ${total}`), job.shouldStop);
        else if (mode === "all") await loadAllHistory(library, reportHistory, job.shouldStop);
        else await reportHistory(await loadHistory(library, { mode }));
    }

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

    async function runLoad(mode: LoadMode, automatic: boolean): Promise<BilibiliState> {
        const failures: string[] = [];
        let outcome: BilibiliState;
        job.start("Loading Bilibili…", mode === "all" || mode === "feeds" || mode === "refresh");
        try {
            await library.ready();
            if (!job.shouldStop()) await perform(mode, automatic, failures);
            outcome = settled(failures);
        } catch (cause) {
            if (cause instanceof UnknownAccountError) outcome = { phase: "confirming", account: cause.account, mode, failure: null };
            else outcome = settled([...failures, errorMessage(cause, "Could not load updates.")]);
        } finally {
            job.finish();
        }
        return mode === "refresh" ? recordRefresh(outcome) : outcome;
    }

    async function load(mode: LoadMode, automatic: boolean = false): Promise<void> {
        if (job.disposed()) return;
        try {
            await gate.run(async () => {
                if (job.disposed() || (automatic && !refreshIsDue())) return;
                state = { phase: "loading", mode };
                state = await runLoad(mode, automatic);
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
        load,
        async confirm() {
            if (state.phase !== "confirming" || gate.busy || job.disposed()) return;
            const { account, mode } = state;
            let approved = false;
            try {
                await gate.run(async () => {
                    approved = await approve(account);
                });
            } catch (cause) {
                state = { phase: "confirming", account, mode, failure: errorMessage(cause, "Could not save account.") };
            }
            if (!approved) return;
            state = { phase: "idle" };
            await load(mode);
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
