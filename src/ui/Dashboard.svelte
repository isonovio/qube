<script lang="ts">
    import type { DashboardModel } from "../app/contracts/dashboard";
    import Header from "./header/Header.svelte";
    import Sidebar from "./sidebar/Sidebar.svelte";
    import Queue from "./queue/Queue.svelte";
    interface Props { model: DashboardModel }
    let { model }: Props = $props();
</script>

<div class="flex h-dvh flex-col overflow-hidden font-sans">
    <Header {model} />
    <div class="grid min-h-0 flex-1 grid-cols-[10rem_minmax(0,1fr)] sm:grid-cols-[15rem_minmax(0,1fr)]">
        <aside class="overflow-y-auto overscroll-contain border-r p-3"><Sidebar model={model.sidebar} /></aside>
        <Queue model={model.queue} />
    </div>
</div>
