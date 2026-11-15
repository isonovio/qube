<script lang="ts">
    import type { DashboardModel } from "../../app/contracts/dashboard";
    import Section from "../shared/Section.svelte";
    import ControlGroup from "../shared/ControlGroup.svelte";
    import ActiveJobs from "./ActiveJobs.svelte";
    interface Props {
        model: DashboardModel;
    }
    let { model }: Props = $props();
</script>

<header class="dashboard-header shrink-0 border-b p-4">
    <div class="section-stack">
        <Section kind="title"><h1>Qube</h1></Section>
        {#each model.header as group (group.id)}<ControlGroup {group} />{/each}
    </div>
    <div class="relative min-w-0"><ActiveJobs jobs={model.jobs} /></div>
</header>
