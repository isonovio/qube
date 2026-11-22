<script lang="ts">
    import type { DashboardController } from "#src/app/composition/create-app.svelte.ts";

    import Header from "./header/Header.svelte";
    import Queue from "./queue/Queue.svelte";
    import Sidebar from "./sidebar/Sidebar.svelte";
    interface Props {
        model: DashboardController;
    }
    let { model }: Props = $props();
</script>

<div class="flex h-dvh flex-col overflow-hidden font-sans">
    <Header groups={model.header} jobs={model.jobs} />
    <div class="grid min-h-0 flex-1 grid-cols-[10rem_minmax(0,1fr)] sm:grid-cols-[15rem_minmax(0,1fr)]">
        <aside class="min-h-0 border-r"><Sidebar model={model.sidebar} /></aside>
        <Queue model={model.queue} />
    </div>
</div>
