import type { Library } from "../../../../src/data/library/library.ts";
import { feedKey } from "../../../../src/data/models/feed.ts";
import { createJobControl } from "../../../../src/app/services/jobs/control.ts";
import type { BilibiliCreator } from "../../data/models/feed.ts";
import { runBilibiliLoad } from "../services/execution.ts";
import { loadFeedVideos } from "../sync/feed-videos/load.ts";
import { loadAllFeedVideos } from "../sync/feed-videos/load-all.ts";
import { refreshFeedVideos } from "../sync/feed-videos/refresh.ts";

export type FeedVideoMode = "latest" | "older" | "all" | "refresh";

export interface FeedVideoControl {
    readonly error: string;
    load(mode: FeedVideoMode): Promise<void>;
    dispose(): void;
}

export function createFeedVideoControl(library: Library, feed: BilibiliCreator, isBusy: () => boolean, setBusy: (busy: boolean) => void): FeedVideoControl {
    const job = createJobControl(`feed:${feedKey(feed.identity)}`, (message) => `${feed.metadata.name}: ${message}`);
    let error = $state("");

    async function load(mode: FeedVideoMode): Promise<void> {
        if (isBusy() || job.disposed()) return;
        setBusy(true);
        try {
            await runBilibiliLoad(async () => {
                if (!job.disposed()) await runLoad(mode);
            });
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not start loading videos.";
        } finally {
            setBusy(false);
        }
    }

    async function runLoad(mode: FeedVideoMode): Promise<void> {
        job.start("Loading videos…", mode === "all" || mode === "refresh");
        error = "";
        try {
            await library.ready();
            if (job.shouldStop()) return;
            async function progress(count: number): Promise<void> {
                job.progress(`${mode === "refresh" ? "Refreshed" : "Loaded"} ${count} videos.`);
            }
            if (mode === "refresh") await refreshFeedVideos(library, feedKey(feed.identity), progress, job.shouldStop);
            else if (mode === "all") await loadAllFeedVideos(library, feedKey(feed.identity), progress, job.shouldStop);
            else await progress(await loadFeedVideos(library, feedKey(feed.identity), mode === "latest"));
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not load feed videos.";
        } finally {
            job.finish();
        }
    }
    return {
        load,
        dispose: job.dispose,
        get error() {
            return error;
        },
    };
}
