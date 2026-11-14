<script lang="ts">
    import { parseHistoryBackup, type HistoryBackup } from "../history-backup";
    import type { AccountRecord } from "../../../src/models/account";
    import { libraryStorage } from "../../../src/app/storage";
    import { importHistoryBackup } from "../../../src/app/history-backup-operations";

    interface Props { changed: () => Promise<void>; busy?: boolean }
    let { changed, busy = $bindable(false) }: Props = $props();
    let input: HTMLInputElement;
    let backup = $state.raw<HistoryBackup | null>(null);
    let accounts = $state.raw<AccountRecord[]>([]);
    let accountId = $state("");
    let filename = $state("");
    let message = $state("");
    let error = $state("");

    async function choose(): Promise<void> {
        const file = input.files?.[0];
        if (!file || busy) return;
        busy = true;
        backup = null;
        message = "";
        error = "";
        accountId = "";
        try {
            const parsed = parseHistoryBackup(await file.text());
            accounts = await (await libraryStorage()).read(async (access) =>
                (await access.loadAccountRecords()).filter((record) => record.account.integration === "bilibili"));
            filename = file.name;
            backup = parsed;
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not read backup."; }
        finally { busy = false; input.value = ""; }
    }

    async function confirm(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        if (!backup || busy) return;
        busy = true;
        error = "";
        try {
            const current = backup;
            await importHistoryBackup(await libraryStorage(), accountId.trim(), current);
            backup = null;
            message = `Imported ${current.records.length} watch events for ${current.videos} videos. Skipped ${current.unsupported} unsupported entries, ${current.invalid} invalid entries, and ${current.duplicates} duplicate events.`;
            await changed();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not import backup."; }
        finally { busy = false; }
    }
</script>

<div class="flex flex-col gap-2">
    <input bind:this={input} type="file" accept=".json,application/json" class="hidden" onchange={choose} />
    <button class="self-start" disabled={busy} onclick={() => input.click()}>Import history backup</button>
    {#if backup}
        <form class="flex flex-col gap-2 border p-2" onsubmit={confirm}>
            <p>{filename}: {backup.videos} videos, {backup.records.length} watch events.</p>
            <p class="text-sm">Skipped: {backup.unsupported} unsupported entries, {backup.invalid} invalid entries, {backup.duplicates} duplicate events.</p>
            <p>This backup has no account identity. Confirm which Bilibili account it belongs to. A new UID will be added to known accounts.</p>
            {#if accounts.length}
                <label class="flex flex-wrap items-center gap-2">Known account
                    <select class="border px-3 py-1" value="" disabled={busy} onchange={(event) => accountId = event.currentTarget.value}>
                        <option value="">Choose an account or enter its UID below</option>
                        {#each accounts as { account } (account.accountId)}
                            <option value={account.accountId}>{account.metadata.name ?? "Bilibili"} ({account.accountId})</option>
                        {/each}
                    </select>
                </label>
            {/if}
            <label class="flex flex-wrap items-center gap-2">Bilibili UID
                <input class="border px-3 py-1" bind:value={accountId} inputmode="numeric" pattern="[1-9][0-9]*" required disabled={busy} />
            </label>
            <p class="text-sm">Existing labels and newer playback are preserved. Only videos from followed feeds appear in the queue.</p>
            <div class="flex flex-wrap gap-2">
                <button disabled={busy || !backup.records.length || !/^[1-9]\d*$/.test(accountId.trim())}>Confirm account and import</button>
                <button type="button" disabled={busy} onclick={() => backup = null}>Cancel</button>
                {#if busy}<span role="status">Importing…</span>{/if}
            </div>
        </form>
    {/if}
    {#if message}<p role="status">{message}</p>{/if}
    {#if error}<p role="alert">{error}</p>{/if}
</div>
