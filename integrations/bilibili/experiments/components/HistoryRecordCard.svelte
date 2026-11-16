<script lang="ts">
    import type { VideoSnapshot } from "../../models/video-refresh";
    import type { Snippet } from "svelte";
    import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../../models/video";
    import type { HistoryRecord } from "../../apis/history";

    import VideoDetails from "./VideoDetails.svelte";

    interface Props {
        record: HistoryRecord;
        saveMetadata: (snapshot: VideoSnapshot) => Promise<import("../../data/item").AppItemRecord>;
        renderItem: Snippet<[BilibiliVideoMetadata, BilibiliVideoStatus]>;
    }
    let { record, renderItem, saveMetadata }: Props = $props();
</script>

<article class="rounded-xl border border-line bg-white p-5">
    <a
        class="wrap-break-word font-semibold hover:text-accent hover:underline"
        href={`https://www.bilibili.com/video/${record.identifier}/${record.part ? `?p=${record.part}` : ""}`}
        target="_blank"
        rel="noreferrer">{record.title}</a
    >
    <p class="mt-2 text-sm text-muted">
        {record.author ?? "Unknown creator"} · Creator ID: {record.authorId ?? "unknown"}
    </p>
    <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
            <dt class="text-muted">Video ID</dt>
            <dd>{record.identifier}</dd>
        </div>
        <div>
            <dt class="text-muted">Reported part</dt>
            <dd>{record.part ?? "Unknown"}</dd>
        </div>
        <div>
            <dt class="text-muted">History progress</dt>
            <dd>{record.progress === null ? "Unknown" : record.progress === 1 ? "100%" : `${Math.floor(record.progress * 100)}%`}</dd>
        </div>
        <div>
            <dt class="text-muted">History CID</dt>
            <dd>{record.contentId ?? "Unknown"}</dd>
        </div>
        <div>
            <dt class="text-muted">History playback position</dt>
            <dd>{record.completionReported ? "Completion reported" : record.positionSeconds === null ? "Unknown" : `${record.positionSeconds}s`}</dd>
        </div>
        <div>
            <dt class="text-muted">History duration</dt>
            <dd>{record.durationSeconds === null ? "Unknown" : `${record.durationSeconds}s`}</dd>
        </div>
        <div>
            <dt class="text-muted">Last viewed</dt>
            <dd>{record.viewedAt === null ? "Unknown" : new Date(record.viewedAt).toLocaleString()}</dd>
        </div>
    </dl>
    {#key record}
        <VideoDetails {record} {renderItem} {saveMetadata} />
    {/key}
</article>
