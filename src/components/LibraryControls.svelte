<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { approveAccount } from "../app/account-operations";
    import { libraryStorage } from "../app/storage";
    import { followingsAccess } from "../app/followings-operations";
    import { loadFollowings } from "../../integrations/bilibili/followings-source";
    import { loadSavedFeeds } from "../app/feed-operations";
    import { refreshFeedVideos } from "../app/feed-video-operations";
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
    onMount(() => { void load("refresh"); });

    async function showProgress(result: HistoryLoadResult): Promise<void> {
        if (destroyed) return;
        message = result.accountStatus.historyStopReason || `${result.accountStatus.historyPages} history page(s) loaded for ${result.account.name ?? result.account.id}.`;
        await changed();
    }

    async function load(mode: LoadMode): Promise<void> {
        if (busy) return;
        busy = true;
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
                const feeds = (await loadSavedFeeds(storage)).filter((record) => record.preferences.followed);
                for (const { feed } of feeds) {
                    if (stopRequested || destroyed) break;
                    message = `Refreshing ${feed.metadata.name}…`;
                    await refreshFeedVideos(storage, feed.id, async (loaded) => {
                        message = `Refreshing ${feed.metadata.name}: ${loaded} videos.`;
                        await changed();
                    }, () => stopRequested || destroyed);
                    if (!stopRequested && !destroyed) await new Promise((resolve) => setTimeout(resolve, 500));
                }
                message = stopRequested ? "Refresh stopped. Saved progress is retained." : "Refresh finished.";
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
        } finally { busy = false; loadingAll = false; }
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

<div class="flex flex-col gap-2">
    <div class="flex flex-wrap gap-2">
        <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load("refresh")}>Refresh updates</button>
        <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load("recent")}>Load history</button>
        <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load("resume")}>Load older history</button>
        <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load("all")}>Load all history</button>
        <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load("feeds")}>Load followed feeds</button>
        {#if loadingAll}<button class="rounded border px-3 py-2" disabled={stopRequested} onclick={() => stopRequested = true}>{stopRequested ? "Stopping…" : "Stop"}</button>{/if}
        {#if busy}<span role="status">Loading…</span>{/if}
    </div>
    {#if pending}
        <div class="flex flex-wrap items-center gap-2 border p-2">
            <span>Add Bilibili account {pending.name ?? ""} ({pending.id}) to this library?</span>
            <button class="rounded border px-3 py-2" disabled={busy} onclick={confirm}>Confirm</button>
            <button class="rounded border px-3 py-2" disabled={busy} onclick={() => pending = null}>Cancel</button>
        </div>
    {/if}
    {#if message}<p class="text-sm" role="status">{message}</p>{/if}
    {#if error}<p role="alert">{error}</p>{/if}
</div>
