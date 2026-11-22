<script lang="ts">
    import type { FilterEntry } from "#src/app/contracts/sidebar.ts";

    import Action from "./Action.svelte";
    interface Props {
        entry: FilterEntry;
    }
    let { entry }: Props = $props();
</script>

<Action control={entry.action} count={entry.count} accessibleLabel={entry.count === undefined ? undefined : `${entry.action.label}, ${entry.count} unwatched videos`} fill />
