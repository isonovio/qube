<script lang="ts">
  import DashboardLayout from '../../layouts/DashboardLayout.svelte';
  import VideoQueue from '../../components/VideoQueue.svelte';
  import HistoryExperiment from '../../experiments/components/HistoryExperiment.svelte';
</script>

<svelte:head>
  <meta name="description" content="Qube — your personal video queue." />
</svelte:head>

<DashboardLayout>
  <VideoQueue />
  <HistoryExperiment />
</DashboardLayout>
