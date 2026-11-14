<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { formatDateTime } from "../app/date";
    import { readRefreshSchedule, saveRefreshSchedule, finishRefresh, refreshDue, refreshIntervals, refreshScheduleKey } from "../app/refresh-schedule";
    import { approveAccount } from "../app/account-operations";
    import { libraryStorage } from "../app/storage";
    import { followingsAccess } from "../app/followings-operations";
    import { loadFollowings } from "../../integrations/bilibili/followings-source";
    import { dynamicsAccess } from "../app/dynamics-operations";
    import { refreshDynamics } from "../../integrations/bilibili/dynamics-source";
    import { historyAccess } from "../app/source-operations";
    import { loadHistory, loadAllHistory, refreshHistory, type HistoryLoadResult } from "../../integrations/bilibili/history-source";
    import { UnknownAccountError } from "../../integrations/bilibili/api/account-history";
    import type { BilibiliSession } from "../../integrations/bilibili/api/account";

    interface Props { changed: () => Promise<void>; busy?: boolean }
    let { changed, busy = $bindable(false) }: Props = $props();
    let pending = $state<BilibiliSession | null>(null);
    let message = $state("");
    let error = $state("");

    type LoadMode = "recent" | "resume" | "all" | "feeds" | "refresh";
    let pendingMode: LoadMode = "recent";
    let stopRequested = $state(false);
    let loadingAll = $state(false);
    let destroyed = false;
    onDestroy(() => { destroyed = true; });
    let schedule = $state(readRefreshSchedule(localStorage));

    function periodic(): void {
        schedule = readRefreshSchedule(localStorage);
        if (!busy && !pending && !destroyed && refreshDue(schedule, Date.now())) void load("refresh", true);
    }

    function setIntervalMinutes(minutes: number): void {
        try { schedule = saveRefreshSchedule(localStorage, { minutes }); }
        catch { error = "Could not save the refresh interval."; }
    }

    onMount(() => {
        void load("refresh");
        const timer = setInterval(periodic, 15000);
        const visible = () => { if (document.visibilityState === "visible") periodic(); };
        const sync = (event: StorageEvent) => { if (event.key === refreshScheduleKey) schedule = readRefreshSchedule(localStorage); };
        document.addEventListener("visibilitychange", visible);
        window.addEventListener("storage", sync);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", visible);
            window.removeEventListener("storage", sync);
        };
    });

    async function showProgress(result: HistoryLoadResult): Promise<void> {
        if (destroyed) return;
        message = result.accountStatus.historyStopReason || `${result.accountStatus.historyPages} history page(s) loaded for ${result.account.name ?? result.account.id}.`;
        await changed();
    }

    async function load(mode: LoadMode, periodic = false): Promise<void> {
        if (busy || destroyed) return;
        busy = true;
        try {
            await navigator.locks.request("qube:bilibili:load", { ifAvailable: true }, async (lock) => {
                if (!lock) {
                    if (!periodic) message = "Bilibili is loading in another Qube tab.";
                    return;
                }
                if (periodic && !refreshDue(readRefreshSchedule(localStorage), Date.now())) return;
                await runLoad(mode);
            });
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not start refresh."; }
        finally { busy = false; }
    }

    async function runLoad(mode: LoadMode): Promise<void> {
        pending = null;
        pendingMode = mode;
        stopRequested = false;
        loadingAll = mode === "all" || mode === "feeds" || mode === "refresh";
        message = "";
        error = "";
        try {
            const access = historyAccess(await libraryStorage());
            if (mode === "refresh") {
                const storage = await libraryStorage();
                message = "Refreshing history…";
                try {
                    await refreshHistory(access, async (pages) => {
                        message = `Refreshing history: ${pages} page(s).`;
                        await changed();
                    }, () => stopRequested || destroyed);
                } catch (cause) {
                    if (cause instanceof UnknownAccountError) pending = cause.account;
                    else error = cause instanceof Error ? cause.message : "Could not refresh history.";
                }
                if (!stopRequested && !destroyed && !pending) {
                    message = "Refreshing followed feeds…";
                    try {
                        const result = await loadFollowings(followingsAccess(storage), (loaded, total) => {
                            if (!destroyed) message = `Refreshing followed feeds: ${loaded} / ${total}`;
                        }, () => stopRequested || destroyed);
                        if (result && !destroyed) await changed();
                    } catch (cause) {
                        if (cause instanceof UnknownAccountError) pending = cause.account;
                        else error = [error, cause instanceof Error ? cause.message : "Could not refresh followed feeds."].filter(Boolean).join(" ");
                    }
                }
                if (!stopRequested && !destroyed && !pending) {
                    message = "Refreshing dynamics…";
                    await refreshDynamics(dynamicsAccess(storage), async (loaded) => {
                        message = `Refreshing dynamics: ${loaded} videos.`;
                        await changed();
                    }, () => stopRequested || destroyed);
                }
                message = stopRequested ? "Refresh stopped. Saved progress is retained." : pending ? "Refresh needs account confirmation." : error ? "Refresh finished with errors." : "Refresh finished.";
            } else if (mode === "feeds") {
                const result = await loadFollowings(followingsAccess(await libraryStorage()), (loaded, total) => {
                    if (!destroyed) message = `Loading followed feeds: ${loaded} / ${total}`;
                }, () => stopRequested || destroyed);
                if (!destroyed) {
                    message = result ? `Loaded ${result.count} followed feeds for ${result.account.name ?? result.account.id}.` : "Stopped. Saved follows were not changed.";
                    if (result) await changed();
                }
            } else if (mode === "all") {
                const result = await loadAllHistory(access, showProgress, () => stopRequested || destroyed);
                if (stopRequested && !destroyed && result?.accountStatus.historyCursor) message = "Stopped. Loaded pages are saved; Load older history continues from the saved position.";
            } else await showProgress(await loadHistory(access, { mode }));
        } catch (cause) {
            if (cause instanceof UnknownAccountError) pending = cause.account;
            else error = [error, cause instanceof Error ? cause.message : "Could not load updates."].filter(Boolean).join(" ");
        } finally {
            loadingAll = false;
            if (mode === "refresh") {
                try {
                    schedule = finishRefresh(localStorage, Date.now(), pending ? "Account confirmation required." : error, stopRequested || destroyed);
                } catch { error = [error, "Could not save refresh status."].filter(Boolean).join(" "); }
            }
        }
    }

    async function confirm(): Promise<void> {
        if (!pending || busy) return;
        busy = true;
        error = "";
        try {
            await approveAccount(await libraryStorage(), { integration: "bilibili", accountId: pending.id }, pending.name);
            pending = null;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not save account.";
            return;
        } finally { busy = false; }
        await load(pendingMode);
    }
</script>

<section class="flex flex-col gap-2" aria-label="Bilibili loading controls">
    <div class="flex flex-wrap items-center gap-2">
        <h2 class="font-semibold">Bilibili</h2>
        <button disabled={busy} onclick={() => load("refresh")}>Refresh updates</button>
        <button disabled={busy} onclick={() => load("recent")}>Load history</button>
        <button disabled={busy} onclick={() => load("resume")}>Load older history</button>
        <button disabled={busy} onclick={() => load("all")}>Load all history</button>
        <button disabled={busy} onclick={() => load("feeds")}>Load followed feeds</button>
        {#if loadingAll}<button disabled={stopRequested} onclick={() => stopRequested = true}>{stopRequested ? "Stopping…" : "Stop"}</button>{/if}
        {#if busy}<span role="status">Loading…</span>{/if}
    </div>
    <div class="flex flex-wrap items-center gap-2 text-sm">
        <label class="flex items-center gap-2">Auto refresh
            <select class="border px-2 py-1" value={schedule.minutes} onchange={(event) => setIntervalMinutes(Number(event.currentTarget.value))}>
                {#each refreshIntervals as minutes}<option value={minutes}>{minutes === 0 ? "Off" : `Every ${minutes} minutes`}</option>{/each}
            </select>
        </label>
        <span>While Qube is open</span>
        {#if schedule.lastSuccessAt !== null}<span>Last success: {formatDateTime(schedule.lastSuccessAt)}</span>{/if}
        {#if schedule.lastFailureAt !== null && schedule.lastError}<span>Last failure: {formatDateTime(schedule.lastFailureAt)} · {schedule.lastError}</span>{/if}
    </div>
    {#if pending}
        <div class="flex flex-wrap items-center gap-2 border p-2">
            <span>Add Bilibili account {pending.name ?? ""} ({pending.id}) to this library?</span>
            <button disabled={busy} onclick={confirm}>Confirm</button>
            <button disabled={busy} onclick={() => pending = null}>Cancel</button>
        </div>
    {/if}
    {#if message}<p class="text-sm" role="status">{message}</p>{/if}
    {#if error}<p role="alert">{error}</p>{/if}
</section>
