<script lang="ts">
    interface Props {
        label: string;
        count: number;
        selected: boolean;
        select: () => void;
        accessibleLabel?: string;
        disabled?: boolean;
    }
    let { label, count, selected, select, accessibleLabel = label, disabled = false }: Props = $props();
</script>

<button class="flex min-w-0 items-center justify-between gap-2 text-left" aria-label={`${accessibleLabel}, ${count} unwatched videos`} aria-pressed={selected} {disabled} onclick={select}>
    <span class="min-w-0 break-words">{label}</span><span class="shrink-0 tabular-nums">{count}</span>
</button>
