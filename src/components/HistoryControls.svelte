<script lang="ts">
    import { approveAccount } from "../app/account-operations";
    import { libraryStorage } from "../app/storage";
    import { historyAccess } from "../app/source-operations";
    import { loadHistory } from "../../integrations/bilibili/history-source";
    import { UnknownAccountError } from "../../integrations/bilibili/api/account-history";
    import type { BilibiliSession } from "../../integrations/bilibili/api/account";

    interface Props { changed: () => Promise<void> }
    let { changed }: Props = $props();
    let busy = $state(false);
    let pending = $state<BilibiliSession | null>(null);
    let message = $state("");
    let error = $state("");

    async function load(mode: "recent" | "resume"): Promise<void> {
        if (busy) return;
        busy = true;
        pending = null;
        error = "";
        try {
            const result = await loadHistory(historyAccess(await libraryStorage()), { mode });
            message = result.accountStatus.historyStopReason || `History updated for ${result.account.name ?? result.account.id}.`;
            await changed();
        } catch (cause) {
            if (cause instanceof UnknownAccountError) pending = cause.account;
            else error = cause instanceof Error ? cause.message : "Could not load history.";
        } finally { busy = false; }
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
        await load("recent");
    }
</script>

<div class="flex flex-col gap-2">
    <div class="flex flex-wrap gap-2">
        <button class="rounded border p-2" disabled={busy} onclick={() => load("recent")}>Load history</button>
        <button class="rounded border p-2" disabled={busy} onclick={() => load("resume")}>Load older history</button>
        {#if busy}<span role="status">Loading…</span>{/if}
    </div>
    {#if pending}
        <div class="flex flex-wrap items-center gap-2 border p-2">
            <span>Add Bilibili account {pending.name ?? ""} ({pending.id}) to this library?</span>
            <button class="rounded border p-2" disabled={busy} onclick={confirm}>Confirm</button>
            <button class="rounded border p-2" disabled={busy} onclick={() => pending = null}>Cancel</button>
        </div>
    {/if}
    {#if message}<p class="text-sm" role="status">{message}</p>{/if}
    {#if error}<p role="alert">{error}</p>{/if}
</div>
