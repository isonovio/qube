<script lang="ts">
    import type { FilterEntry } from "../../app/contracts/filters";
    interface Props {
        entry: FilterEntry;
    }
    let { entry }: Props = $props();
</script>

<button
    class="flex min-w-0 items-center justify-between gap-2 text-left"
    aria-label={`${entry.action.label}, ${entry.count} unwatched videos`}
    aria-pressed={entry.action.selected}
    disabled={!entry.action.available}
    onclick={entry.action.run}
>
    <span class="min-w-0 wrap-break-word">{entry.action.label}</span><span class="shrink-0 tabular-nums">{entry.count}</span>
</button>
