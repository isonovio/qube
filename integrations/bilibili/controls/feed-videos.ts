import type { ControlContext } from "../../../src/app/contracts/context.ts";
import { loadFeedVideos, type FeedVideosAccess } from "../adapters/feed-videos.ts";
import { loadAllFeedVideos } from "../adapters/load-all-feed-videos.ts";
import { refreshFeedVideos } from "../adapters/refresh-feed-videos.ts";

export type FeedVideoMode = "latest" | "older" | "all" | "refresh";

export async function loadFeedVideosControl(access: FeedVideosAccess, feedId: string, mode: FeedVideoMode, context: ControlContext): Promise<void> {
    async function progress(count: number): Promise<void> {
        context.progress(`${mode === "refresh" ? "Refreshed" : "Loaded"} ${count} videos.`);
    }
    if (mode === "refresh") await refreshFeedVideos(access, feedId, progress, context.shouldStop);
    else if (mode === "all") await loadAllFeedVideos(access, feedId, progress, context.shouldStop);
    else await progress(await loadFeedVideos(access, feedId, mode === "latest"));
}
