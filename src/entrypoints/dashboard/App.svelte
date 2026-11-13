<script lang="ts">
    import DashboardLayout from "../../layouts/DashboardLayout.svelte";
    import VideoQueue from "../../components/VideoQueue.svelte";
    import SavedItems from "../../experiments/components/SavedItems.svelte";
    import { isKnownAccount, approveAccount } from "../../app/account-operations";
    import type { BilibiliAccount } from "../../../integrations/bilibili/api/account";
    import { libraryStorage } from "../../app/storage";
    import { saveVideoSnapshot } from "../../app/item-operations";
    import type { VideoSnapshot } from "../../../integrations/bilibili/models/video-refresh";
    import type { AppItemRecord } from "../../app/item-operations";
    import ItemView from "../../app/ItemView.svelte";
    import HistoryExperiment from "../../../integrations/bilibili/experiments/components/HistoryExperiment.svelte";
    let libraryRevision = $state(0);

    async function knownAccount(account: BilibiliAccount): Promise<boolean> {
        return isKnownAccount(await libraryStorage(), { integration: "bilibili", accountId: account.id });
    }

    async function rememberAccount(account: BilibiliAccount): Promise<void> {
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
    <HistoryExperiment {saveMetadata} isKnownAccount={knownAccount} approveAccount={rememberAccount}>
        {#snippet renderItem(item, status)}
            <ItemView {item} {status} />
        {/snippet}
    </HistoryExperiment>
    <SavedItems revision={libraryRevision} />
</DashboardLayout>
