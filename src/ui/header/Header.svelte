<script lang="ts">
    import type { ControlGroup as ControlGroupModel } from "#src/app/contracts/controls.ts";
    import type { ActiveJob } from "#src/app/services/jobs/state.svelte.ts";
    import ControlGroup from "#src/ui/shared/ControlGroup.svelte";
    import Section from "#src/ui/shared/Section.svelte";

    import ActiveJobs from "./ActiveJobs.svelte";
    interface Props {
        groups: readonly ControlGroupModel[];
        jobs: readonly ActiveJob[];
    }
    let { groups, jobs }: Props = $props();
</script>

<header class="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4 shrink-0 border-b p-4">
    <div class="flex w-full min-w-0 flex-col gap-2">
        <Section><h1 class="text-lg font-semibold">Qube</h1></Section>
        {#each groups as group (group.id)}<ControlGroup {group} />{/each}
    </div>
    <div class="relative min-w-0"><ActiveJobs {jobs} /></div>
</header>
