<script lang="ts">
    import { untrack } from "svelte";
    import FeedView from "../../app/FeedView.svelte";
    import type { AppFeedRecord } from "../../app/feed-operations";

    interface Props {
        record: AppFeedRecord;
        save: (feedId: string, priority: number | null, categories: string[]) => Promise<void>;
    }
    let { record, save }: Props = $props();
    let priority = $state<number | undefined>(untrack(() => record.preferences.priority ?? undefined));
    let categories = $state(untrack(() => record.preferences.categories.join("\n")));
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
            await save(record.feed.id, priority ?? null, categories.split("\n"));
            saved = true;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not save preferences.";
        } finally { saving = false; }
    }
</script>

<form class="rounded-xl border border-line bg-white p-5" onsubmit={submit}>
    <FeedView feed={record.feed} />
    <p class="mt-2 text-sm text-muted">{record.preferences.followed ? "Followed" : "Not followed"}</p>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <label class="grid gap-1 text-sm">Priority (blank means unassigned)
            <input class="rounded-lg border border-line px-3 py-2" type="number" min="1" step="1" bind:value={priority} disabled={saving} oninput={() => saved = false} />
        </label>
        <label class="grid gap-1 text-sm">Categories (one per line)
            <textarea class="rounded-lg border border-line px-3 py-2" rows="3" bind:value={categories} disabled={saving} oninput={() => saved = false}></textarea>
        </label>
    </div>
    <button class="mt-3 rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-60" disabled={saving}>{saving ? "Saving…" : "Save preferences"}</button>
    {#if saved}<p class="mt-2 text-sm text-muted" role="status">Preferences saved.</p>{/if}
    {#if error}<p class="mt-2 text-sm text-red-800" role="alert">{error}</p>{/if}
</form>
