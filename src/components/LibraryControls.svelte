<script lang="ts">
    import Section from "./Section.svelte";
    import { setJob } from "../app/jobs.svelte";
    import { onDestroy, onMount } from "svelte";
    import { readRefreshSchedule, finishRefresh, refreshDue, refreshIntervalMs } from "../app/refresh-schedule";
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
    onDestroy(() => { destroyed = true; setJob("bilibili", null); });
    let working = $state(false);
    let automatic = $state(false);

    $effect(() => {
        setJob("bilibili", working && message && !destroyed ? { label: message,
            ...(loadingAll && !stopRequested ? { stop: () => { stopRequested = true; } } : {}) } : null);
    });

    function periodic(): void {
        if (!busy && !pending && !destroyed && refreshDue(readRefreshSchedule(localStorage), Date.now())) void load("refresh", true);
    }

    onMount(() => {
        const timer = setInterval(periodic, refreshIntervalMs);
        return () => clearInterval(timer);
    });

    async function showProgress(result: HistoryLoadResult): Promise<void> {
        if (destroyed) return;
        message = result.accountStatus.historyStopReason || `${result.accountStatus.historyPages} history page(s) loaded for ${result.account.name ?? result.account.id}.`;
        await changed();
    }

    async function load(mode: LoadMode, periodic = false): Promise<void> {
        if (busy || destroyed) return;
        automatic = periodic;
        busy = true;
        try {
            await navigator.locks.request("qube:bilibili:load", { ifAvailable: true }, async (lock) => {
                if (!lock) {
                    if (!periodic) error = "Bilibili is loading in another Qube tab.";
                    return;
                }
                if (periodic && !refreshDue(readRefreshSchedule(localStorage), Date.now())) return;
                await runLoad(mode);
            });
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not start refresh."; }
        finally { busy = false; }
    }

    async function runLoad(mode: LoadMode): Promise<void> {
        working = true;
        pending = null;
        pendingMode = mode;
        stopRequested = false;
        loadingAll = mode === "all" || mode === "feeds" || mode === "refresh";
        message = mode === "all" ? "Load all history…" : mode === "resume" ? "Load older history…" : "Load history…";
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
                        }, () => stopRequested || destroyed, automatic ? 3600000 : 0);
                        if (result && !destroyed) await changed();
                    } catch (cause) {
                        if (cause instanceof UnknownAccountError) pending = cause.account;
                        else error = [error, cause instanceof Error ? cause.message : "Could not refresh followed feeds."].filter(Boolean).join(" ");
                    }
                }
                if (!stopRequested && !destroyed && !pending) {
                    message = "Refreshing dynamics…";
                    await refreshDynamics(dynamicsAccess(storage), async (loaded) => {
                        message = `Refresh dynamics: ${loaded} videos processed.`;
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
            working = false;
            if (mode === "refresh") {
                try {
                    finishRefresh(localStorage, Date.now(), pending ? "Account confirmation required." : error, stopRequested || destroyed);
                } catch { error = [error, "Could not save refresh status."].filter(Boolean).join(" "); }
            }
        }
    }

    async function confirm(): Promise<void> {
        if (!pending || busy) return;
        automatic = false;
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

<div class="section-stack">
    <Section label="Bilibili controls">
        <h2>Bilibili</h2>
        <button disabled={busy} onclick={() => load("refresh")}>Refresh updates</button>
        <button disabled={busy} onclick={() => load("recent")}>Load history</button>
        <button disabled={busy} onclick={() => load("resume")}>Load older history</button>
        <button disabled={busy} onclick={() => load("all")}>Load all history</button>
        <button disabled={busy} onclick={() => load("feeds")}>Load followed feeds</button>
    </Section>
    {#if pending}
        <Section label="Confirm account">
            <span>Add Bilibili account {pending.name ?? ""} ({pending.id}) to this library?</span>
            <button disabled={busy} onclick={confirm}>Confirm</button>
            <button disabled={busy} onclick={() => pending = null}>Cancel</button>
        </Section>
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
</div>
