import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { createOperation, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import { type FeedIdentity, feedKey } from "#src/data/models/feed.ts";
import type { LoadGate } from "#integrations/bilibili/app/services/load-gate.svelte.ts";
import { loadFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load.ts";
import { loadAllFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load-all.ts";
import { refreshFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/refresh.ts";

export type FeedVideoMode = "latest" | "older" | "all" | "refresh";

export interface FeedVideoControl {
    readonly state: OperationState;
    load(mode: FeedVideoMode): Promise<void>;
    dispose(): void;
}

export function createFeedVideoControl(library: Library, jobs: Jobs, identity: FeedIdentity, gate: LoadGate): FeedVideoControl {
    const key = feedKey(identity);
    const operation = createOperation();
    const job = createJobControl(jobs, `feed:${key}`, (message) => `${library.feed(key)?.metadata.name ?? identity.id}: ${message}`);

    async function perform(mode: FeedVideoMode): Promise<void> {
        async function progress(count: number): Promise<void> {
            job.progress(`${mode === "refresh" ? "Refreshed" : "Loaded"} ${count} videos.`);
        }
        if (mode === "refresh") await refreshFeedVideos(library, key, progress, job.shouldStop);
        else if (mode === "all") await loadAllFeedVideos(library, key, progress, job.shouldStop);
        else await progress(await loadFeedVideos(library, key, mode === "latest"));
    }

    async function runLoad(mode: FeedVideoMode): Promise<void> {
        if (job.disposed()) return;
        job.start("Loading videos…", mode === "all" || mode === "refresh");
        try {
            await library.ready();
            if (!job.shouldStop()) await perform(mode);
        } finally {
            job.finish();
        }
    }

    return {
        get state() {
            return operation.state;
        },
        async load(mode) {
            if (gate.busy || job.disposed()) return;
            await operation.run(() => gate.run(() => runLoad(mode)), "Could not load feed videos.");
        },
        dispose: job.dispose,
    };
}
