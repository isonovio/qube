<script lang="ts">
    import { onMount, onDestroy } from "svelte";
    import { createApp } from "../../app/composition/create-app.svelte.ts";
    import Dashboard from "../../ui/Dashboard.svelte";
    const app = createApp();
    onMount(app.start);
    onDestroy(app.dispose);
</script>

<svelte:head><meta name="description" content="Qube — your personal video library." /></svelte:head>
<Dashboard model={app} />
