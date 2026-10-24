<script lang="ts">
  import DashboardLayout from '../../layouts/DashboardLayout.svelte';
  import VideoQueue from '../../components/VideoQueue.svelte';
</script>

<svelte:head>
  <meta name="description" content="Qube — your personal video queue." />
</svelte:head>

<DashboardLayout>
  <VideoQueue />
</DashboardLayout>
