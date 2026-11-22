import type { IntegrationDefinition, IntegrationRuntime } from "#src/app/contracts/integration.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import { type FeedIdentity, feedKey } from "#src/data/models/feed.ts";
import { savedFeed } from "#integrations/bilibili/data/queries/feed.ts";
import { bilibiliSnapshotValidator } from "#integrations/bilibili/data/snapshot/validation.ts";

import { createBilibiliControl } from "./controls/bilibili.svelte.ts";
import { createFeedVideoControl, type FeedVideoControl } from "./controls/feed-controller.svelte.ts";
import { loadMetadata } from "./controls/metadata.ts";
import { needsMetadata } from "./metadata/policy.ts";
import { bilibiliGroups, feedVideoGroups } from "./presentation/controls.ts";
import { bilibiliLibrary } from "./presentation/provider.ts";

export const bilibiliIntegration: IntegrationDefinition = {
    snapshotValidator: bilibiliSnapshotValidator,
    library: bilibiliLibrary,
    create: createRuntime,
};

function createRuntime(library: Library, jobs: Jobs): IntegrationRuntime {
    let busy = $state(false);
    let feed = $state.raw<FeedIdentity | null>(null);
    let feedControl = $state.raw<FeedVideoControl | null>(null);
    let automaticStarted = false;
    const control = createBilibiliControl(
        library,
        jobs,
        () => busy,
        (value) => {
            busy = value;
        },
    );
    const cleanup = $effect.root(() => {
        $effect(() => {
            if (!busy && feedControl && !automaticStarted) {
                automaticStarted = true;
                void feedControl.load("refresh");
            }
        });
    });
    return {
        id: "bilibili",
        controls: () => bilibiliGroups(control, !busy),
        openFeed(next) {
            if (next?.integration !== "bilibili") next = null;
            if ((feed ? feedKey(feed) : null) === (next ? feedKey(next) : null)) {
                feed = next;
                return;
            }
            feedControl?.dispose();
            feed = next;
            automaticStarted = false;
            feedControl = next
                ? createFeedVideoControl(
                      library,
                      jobs,
                      next,
                      () => busy,
                      (value) => {
                          busy = value;
                      },
                  )
                : null;
        },
        feedControls(current) {
            if (!feedControl || feedKey(current) !== (feed ? feedKey(feed) : null)) return [];
            const record = savedFeed(library, feedKey(current));
            return record ? feedVideoGroups(record.status, feedControl, !busy && record.status.followed) : [];
        },
        needsMetadata,
        loadMetadata: (record) => loadMetadata(library, record),
        start() {
            control.start();
        },
        dispose() {
            cleanup();
            control.dispose();
            feedControl?.dispose();
        },
    };
}
