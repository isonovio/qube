import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import { type FeedIdentity, feedKey } from "#src/data/models/feed.ts";
import { runBilibiliLoad } from "#integrations/bilibili/app/services/execution.ts";
import { loadFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load.ts";
import { loadAllFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load-all.ts";
import { refreshFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/refresh.ts";

export type FeedVideoMode = "latest" | "older" | "all" | "refresh";

export interface FeedVideoControl {
    readonly error: string;
    load(mode: FeedVideoMode): Promise<void>;
    dispose(): void;
}

export function createFeedVideoControl(library: Library, jobs: Jobs, identity: FeedIdentity, isBusy: () => boolean, setBusy: (busy: boolean) => void): FeedVideoControl {
    const id = feedKey(identity);
    const job = createJobControl(jobs, `feed:${id}`, (message) => `${library.feed(id)?.metadata.name ?? identity.id}: ${message}`);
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
            if (mode === "refresh") await refreshFeedVideos(library, id, progress, job.shouldStop);
            else if (mode === "all") await loadAllFeedVideos(library, id, progress, job.shouldStop);
            else await progress(await loadFeedVideos(library, id, mode === "latest"));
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
