import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { createOperation, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import { type FeedIdentity, feedKey } from "#src/data/models/feed.ts";
import type { LoadGate } from "#integrations/bilibili/app/services/load-gate.svelte.ts";
import { loadFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load.ts";
import { loadAllFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load-all.ts";
import { refreshFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/refresh.ts";

export interface FeedVideoControl {
    readonly state: OperationState;
    loadLatest(): Promise<void>;
    loadOlder(): Promise<void>;
    loadAll(): Promise<void>;
    refresh(): Promise<void>;
    dispose(): void;
}

export function createFeedVideoControl(library: Library, jobs: Jobs, identity: FeedIdentity, gate: LoadGate): FeedVideoControl {
    const key = feedKey(identity);
    const operation = createOperation();
    const job = createJobControl(jobs, `feed:${key}`, (message) => `${library.feed(key)?.metadata.name ?? identity.id}: ${message}`);

    function report(verb: string): (count: number) => Promise<void> {
        return async (count) => job.progress(`${verb} ${count} videos.`);
    }

    // What each load does, and whether its job offers Stop.
    const loads = {
        latest: { stoppable: false, perform: async () => report("Loaded")(await loadFeedVideos(library, key, true)) },
        older: { stoppable: false, perform: async () => report("Loaded")(await loadFeedVideos(library, key, false)) },
        all: { stoppable: true, perform: () => loadAllFeedVideos(library, key, report("Loaded"), job.shouldStop) },
        refresh: { stoppable: true, perform: () => refreshFeedVideos(library, key, report("Refreshed"), job.shouldStop) },
    };

    async function runLoad(load: keyof typeof loads): Promise<void> {
        if (job.disposed()) return;
        job.start("Loading videos…", loads[load].stoppable);
        try {
            await library.ready();
            if (!job.shouldStop()) await loads[load].perform();
        } finally {
            job.finish();
        }
    }

    async function run(load: keyof typeof loads): Promise<void> {
        if (gate.busy || job.disposed()) return;
        await operation.run(() => gate.run(() => runLoad(load)), "Could not load feed videos.");
    }

    return {
        get state() {
            return operation.state;
        },
        loadLatest: () => run("latest"),
        loadOlder: () => run("older"),
        loadAll: () => run("all"),
        refresh: () => run("refresh"),
        dispose: job.dispose,
    };
}
