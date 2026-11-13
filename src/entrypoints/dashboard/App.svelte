<script lang="ts">
    import DashboardLayout from "../../layouts/DashboardLayout.svelte";
    import VideoQueue from "../../components/VideoQueue.svelte";
    import SavedItems from "../../experiments/components/SavedItems.svelte";
    import { libraryStorage } from "../../app/storage";
    import { saveVideoSnapshot } from "../../app/item-operations";
    import type { VideoSnapshot } from "../../../integrations/bilibili/models/video-refresh";
    import type { AppItemRecord } from "../../app/item-operations";
    import ItemView from "../../app/ItemView.svelte";
    import HistoryExperiment from "../../../integrations/bilibili/experiments/components/HistoryExperiment.svelte";
    let libraryRevision = $state(0);

    async function saveMetadata(snapshot: VideoSnapshot): Promise<AppItemRecord> {
        const saved = await saveVideoSnapshot(await libraryStorage(), snapshot);
        libraryRevision++;
        return saved;
    }
</script>

<svelte:head>
    <meta name="description" content="Qube — your personal video queue." />
</svelte:head>

<DashboardLayout>
    <VideoQueue />
    <HistoryExperiment {saveMetadata}>
        {#snippet renderItem(item, status)}
            <ItemView {item} {status} />
        {/snippet}
    </HistoryExperiment>
    <SavedItems revision={libraryRevision} />
</DashboardLayout>
