<script lang="ts">
    import type { VideoSnapshot } from "../../models/video-refresh";
    import type { Snippet } from "svelte";
    import type { BilibiliVideo, BilibiliVideoStatus } from "../../models/video";
    import { historyCursorKey, type HistoryPage } from "../../api/history";
    import { fetchAccountHistoryPage, UnknownAccountError } from "../../api/account-history";
    import type { BilibiliAccount } from "../../api/account";
    import HistoryRecordCard from "./HistoryRecordCard.svelte";

    interface Props {
        isKnownAccount: (account: BilibiliAccount) => Promise<boolean>;
        approveAccount: (account: BilibiliAccount) => Promise<void>;
        renderItem: Snippet<[BilibiliVideo, BilibiliVideoStatus]>;
        saveMetadata: (snapshot: VideoSnapshot) => Promise<{ item: BilibiliVideo; status: BilibiliVideoStatus }>;
    }
    let { renderItem, saveMetadata, isKnownAccount, approveAccount }: Props = $props();

    let loading = $state(false);
    let result = $state<HistoryPage | null>(null);
    let error = $state("");
    let pendingAccount = $state<BilibiliAccount | null>(null);
    let account = $state<BilibiliAccount | null>(null);

    let seenCursors = new Set<string>();
    let stopped = $state("");
    let pages = $state(0);

    async function loadHistory(append: boolean = false): Promise<void> {
        if (loading) return;
        loading = true;
        error = "";
        pendingAccount = null;

        try {
            const cursor = append ? result?.nextCursor ?? null : null;
            if (append && !cursor) return;
            const fetched = await fetchAccountHistoryPage(isKnownAccount, cursor, append ? account?.id ?? null : null);
            const page = fetched.page;
            const seen = append ? new Set(seenCursors) : new Set<string>();
            if (cursor) seen.add(historyCursorKey(cursor));
            const repeated = page.nextCursor !== null && seen.has(historyCursorKey(page.nextCursor));
            const nextCursor = repeated ? null : page.nextCursor;
            stopped = repeated ? "Bilibili repeated a page cursor. Pagination stopped; you can reload recent history."
                : page.received === 0 ? "No more history was returned."
                : !nextCursor ? "Bilibili did not provide a usable next-page cursor." : "";
            result = append && result ? {
                records: [...result.records, ...page.records],
                received: result.received + page.received,
                unsupported: result.unsupported + page.unsupported,
                invalid: result.invalid + page.invalid,
                nextCursor,
            } : { ...page, nextCursor };
            seenCursors = seen;
            pages = append ? pages + 1 : 1;
            account = fetched.account;
        } catch (cause) {
            if (cause instanceof UnknownAccountError) pendingAccount = cause.account;
            error = cause instanceof Error ? cause.message : "Could not load history. Please retry.";
        } finally {
            loading = false;
        }
    }
    async function confirmAccount(): Promise<void> {
        if (loading || !pendingAccount) return;
        const confirmed = pendingAccount;
        loading = true;
        error = "";
        try {
            await approveAccount(confirmed);
            pendingAccount = null;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not save this account. Please retry.";
            return;
        } finally {
            loading = false;
        }
        await loadHistory();
    }
</script>

<section class="mt-10 border-t border-line pt-8" aria-labelledby="history-title" aria-busy={loading}>
    <h2 id="history-title" class="text-xl font-semibold">Bilibili history experiment</h2>
    <p class="mt-3 text-sm leading-relaxed text-muted">
        Sign in to Bilibili in this browser profile, then load recent history or browse older pages.
        History stays in this tab. Loading video details saves metadata locally for review below. Nothing is changed on Bilibili.
    </p>
    <button
        class="mt-5 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:opacity-60"
        onclick={() => loadHistory()}
        disabled={loading}
    >
        {loading ? "Loading…" : "Load recent history"}
    </button>
    {#if pendingAccount}
        <div class="mt-4 rounded-lg border border-line p-4">
            <p>Unknown Bilibili account: {pendingAccount.name ?? "Unnamed account"} · Account ID: {pendingAccount.id}</p>
            <p class="mt-2 text-sm text-muted">Add this account to known accounts? Its history and followed feeds may contribute to your shared library when imports are enabled.</p>
            <div class="mt-3 flex gap-3">
                <button class="rounded-lg bg-accent px-3 py-2 text-sm text-white disabled:opacity-60" onclick={confirmAccount} disabled={loading}>Add known account and continue</button>
                <button class="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-60" onclick={() => { pendingAccount = null; error = ""; }} disabled={loading}>Not now</button>
            </div>
        </div>
    {/if}
    {#if account}
        <p class="mt-3 text-sm text-muted">History preview for {account.name ?? "Bilibili account"} · Account ID: {account.id}</p>
    {/if}
    <div class="mt-4 text-sm text-muted" role="status">
        {#if loading}
            Requesting a page from Bilibili…
        {:else if result}
            Received {result.received} entries across {pages} page(s): {result.records.length} videos,
            {result.unsupported} unsupported entries, {result.invalid} invalid entries.
            {#if result.received === 0}No history was returned.{/if}
        {/if}
    </div>
    {#if result?.nextCursor}
        <button class="mt-3 rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-60" onclick={() => loadHistory(true)} disabled={loading}>Load older history</button>
    {/if}
    {#if stopped}<p class="mt-3 text-sm text-muted" role="status">{stopped}</p>{/if}
    {#if error}<p class="mt-4 text-sm text-red-800" role="alert">{error}</p>{/if}
    {#if result && result.records.length > 0}
        <p class="mt-3 text-sm leading-relaxed text-muted">
            Ordered by recent viewing. Load video details to inspect publication dates, creators, and parts.
            Progress uses the position and duration reported in history; load details to compare it with a part. It does not mark the whole video watched.
        </p>
        <ul class="mt-5 grid gap-3">
            {#each result.records as record}
                <li><HistoryRecordCard {record} {renderItem} {saveMetadata} /></li>
            {/each}
        </ul>
    {/if}
</section>
