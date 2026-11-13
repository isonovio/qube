<script lang="ts">
    import DashboardLayout from "../../layouts/DashboardLayout.svelte";
    import VideoQueue from "../../components/VideoQueue.svelte";
    import SavedFeeds from "../../experiments/components/SavedFeeds.svelte";
    import SavedItems from "../../experiments/components/SavedItems.svelte";
    import { approveAccount } from "../../app/account-operations";
    import type { BilibiliSession } from "../../../integrations/bilibili/api/account";
    import { historyAccess } from "../../app/source-operations";
    import { loadHistory as loadBilibiliHistory } from "../../../integrations/bilibili/history-source";
    import type { HistoryLoadRequest, HistoryLoadResult } from "../../../integrations/bilibili/history-source";
    import { libraryStorage } from "../../app/storage";
    import { saveVideoSnapshot } from "../../app/item-operations";
    import type { VideoSnapshot } from "../../../integrations/bilibili/models/video-refresh";
    import type { AppItemRecord } from "../../app/item-operations";
    import ItemView from "../../app/ItemView.svelte";
    import HistoryExperiment from "../../../integrations/bilibili/experiments/components/HistoryExperiment.svelte";
    let libraryRevision = $state(0);

    async function loadHistory(request: HistoryLoadRequest): Promise<HistoryLoadResult> {
        const result = await loadBilibiliHistory(historyAccess(await libraryStorage()), request);
        libraryRevision++;
        return result;
    }

    async function rememberAccount(account: BilibiliSession): Promise<void> {
        await approveAccount(await libraryStorage(), { integration: "bilibili", accountId: account.id }, account.name);
    }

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
    <HistoryExperiment {saveMetadata} loadHistorySource={loadHistory} approveAccount={rememberAccount}>
        {#snippet renderItem(item, status)}
            <ItemView {item} {status} />
        {/snippet}
    </HistoryExperiment>
    <SavedItems revision={libraryRevision} />
    <SavedFeeds revision={libraryRevision} />
</DashboardLayout>
