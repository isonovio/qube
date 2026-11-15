import { runExclusive } from "../../../src/app/services/scheduling/exclusive.ts";
import { createJobControl } from "../../../src/app/services/jobs/control.ts";
import type { BilibiliUp } from "../models/feed";
import {
    loadFeedVideosControl,
    type FeedVideoMode,
} from "../controls/feed-videos.ts";
import { libraryStorage } from "../../../src/app/services/storage/library";
import { feedVideosAccess } from "../data/feed-video.ts";

export function createFeedVideoControl(
    feed: BilibiliUp,
    changed: () => Promise<void>,
    isBusy: () => boolean,
    setBusy: (busy: boolean) => void,
) {
    const job = createJobControl(
        `feed:${feed.id}`,
        (message) => `${feed.metadata.name}: ${message}`,
    );
    let error = $state("");

    async function load(mode: FeedVideoMode): Promise<void> {
        if (isBusy() || job.disposed()) return;
        setBusy(true);
        try {
            await runExclusive("qube:bilibili:load", async () => {
                await runLoad(mode);
            });
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not start loading videos.";
        } finally {
            setBusy(false);
        }
    }

    async function runLoad(mode: FeedVideoMode): Promise<void> {
        job.start("Loading videos…", mode === "all" || mode === "refresh");
        error = "";
        try {
            const access = feedVideosAccess(await libraryStorage());
            await loadFeedVideosControl(access, feed.id, mode, {
                stopped: job.stopped,
                progress: job.progress,
                changed,
            });
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not load feed videos.";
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
