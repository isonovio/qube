<script lang="ts">
    import { feedKey } from "../../../../src/data/models/feed.ts";
    import { untrack } from "svelte";
    import type { AppFeedRecord } from "../../../../src/data/library/queries/feeds";

    interface Props {
        record: AppFeedRecord;
        save: (feedId: string, priority: number | null) => Promise<void>;
    }
    let { record, save }: Props = $props();
    let priority = $state<number | undefined>(untrack(() => record.status.priority ?? undefined));
    let saving = $state(false);
    let error = $state("");
    let saved = $state(false);

    async function submit(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        if (saving) return;
        saving = true;
        error = "";
        saved = false;
        try {
            await save(feedKey(record.identity), priority ?? null);
            saved = true;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not save preferences.";
        } finally {
            saving = false;
        }
    }
</script>

<form class="rounded-xl border border-line bg-white p-5" onsubmit={submit}>
    <a href={record.metadata.url}>{record.metadata.name}</a>
    <p class="mt-2 text-sm text-muted">{record.status.followed ? "Followed" : "Not followed"}</p>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <label class="grid gap-1 text-sm"
            >Priority (blank means unassigned)
            <input class="rounded-lg border border-line px-3 py-2" type="number" min="1" step="1" bind:value={priority} disabled={saving} oninput={() => (saved = false)} />
        </label>
    </div>
    <button class="mt-3 rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-60" disabled={saving}>{saving ? "Saving…" : "Save preferences"}</button>
    {#if saved}<p class="mt-2 text-sm text-muted" role="status">Preferences saved.</p>{/if}
    {#if error}<p class="mt-2 text-sm text-red-800" role="alert">{error}</p>{/if}
</form>
