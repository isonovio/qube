<script lang="ts">
    import { onDestroy, onMount } from "svelte";

    import { createApp } from "#src/app/composition/create-app.svelte.ts";
    import Dashboard from "#src/ui/Dashboard.svelte";
    const app = createApp();
    onMount(app.start);
    onDestroy(app.dispose);
</script>

<svelte:head><meta name="description" content="Qube — your personal video library." /></svelte:head>
<Dashboard model={app} />
