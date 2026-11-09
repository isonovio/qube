<script lang="ts">
    import DashboardLayout from "../../layouts/DashboardLayout.svelte";
    import VideoQueue from "../../components/VideoQueue.svelte";
    import ItemView from "../../app/ItemView.svelte";
    import HistoryExperiment from "../../../integrations/bilibili/experiments/components/HistoryExperiment.svelte";
</script>

<svelte:head>
    <meta name="description" content="Qube — your personal video queue." />
</svelte:head>

<DashboardLayout>
    <VideoQueue />
    <HistoryExperiment>
        {#snippet renderItem(item, status)}
            <ItemView {item} {status} />
        {/snippet}
    </HistoryExperiment>
</DashboardLayout>
