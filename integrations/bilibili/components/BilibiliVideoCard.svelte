<script lang="ts">
    import type { Snippet } from "svelte";
    import { type BilibiliVideo, type BilibiliVideoStatus } from "../models/video";
    import { isPartComplete } from "../models/video-status";
    import type { BilibiliUp } from "../models/feed";

    interface Props {
        item: BilibiliVideo;
        status: BilibiliVideoStatus;
        renderFeed: Snippet<[BilibiliUp]>;
    }
    let { item, status, renderFeed }: Props = $props();
    const parts = $derived(item.parts.filter((part) => part.active).toSorted((a, b) => a.position - b.position));
    const completedParts = $derived(parts.filter((part) => isPartComplete(part, status.parts[part.identifier])).length);
</script>

<div class="mt-4 text-sm">
    <a class="font-semibold hover:text-accent hover:underline" href={item.metadata.url} target="_blank" rel="noreferrer">{item.metadata.title}</a>
    <dl class="mt-3 grid gap-3">
        <div>
            <dt class="text-muted">Published</dt>
            <dd>{item.metadata.publishedAt === null ? "Unknown" : new Date(item.metadata.publishedAt).toLocaleString()}</dd>
        </div>
        <div>
            <dt class="text-muted">Creators reported by Bilibili</dt>
            <dd>
                <ul>
                    {#each item.creators as creator (creator.id)}<li>{@render renderFeed(creator)}</li>{/each}
                </ul>
            </dd>
        </div>
    </dl>
    {#if Object.values(status.parts).some((progress) => progress.latestPlayback) || status.unattributedPlayback}
        <details class="mt-4">
            <summary class="cursor-pointer font-semibold">Playback progress</summary>
            <ul class="mt-2 grid gap-1">
                {#each Object.entries(status.parts) as [cid, progress]}
                    {#if progress.latestPlayback}
                        <li>
                            CID {cid} · {progress.latestPlayback.positionSeconds ?? "unknown"}s / {progress.latestPlayback.durationSeconds ?? "unknown"}s · {new Date(
                                progress.latestPlayback.viewedAt,
                            ).toLocaleString()}{progress.reportedCompletedAt != null ? " · Completion reported (unverified)" : ""}
                        </li>
                    {/if}
                {/each}
                {#if status.unattributedPlayback}<li>
                        Part unknown · {status.unattributedPlayback.positionSeconds ?? "unknown"}s / {status.unattributedPlayback.durationSeconds ?? "unknown"}s · {new Date(
                            status.unattributedPlayback.viewedAt,
                        ).toLocaleString()}
                    </li>{/if}
            </ul>
        </details>
    {/if}
    <details class="mt-4" open>
        <summary class="cursor-pointer font-semibold">{parts.length} video part(s)</summary>
        <ul class="mt-2 grid gap-2">
            {#each parts as part (part.identifier)}
                <li class="warp-break-word">
                    <a class="hover:text-accent hover:underline" href={`${item.metadata.url}?p=${part.position}`} target="_blank" rel="noreferrer">{part.position}. {part.title}</a>
                    <span class="text-muted"> · CID {part.identifier} · {part.durationSeconds === null ? "Unknown duration" : `${part.durationSeconds}s`}</span>
                </li>
            {/each}
        </ul>
    </details>
    {#if Object.keys(status.parts).length > 0}
        <p class="mt-3 text-muted">{status.state.replace("_", " ")} · {completedParts} of {parts.length} parts completed in history</p>
    {/if}
</div>
