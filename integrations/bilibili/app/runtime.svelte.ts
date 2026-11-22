import type { Library } from "../../../src/data/library/library.ts";
import type { IntegrationDefinition, IntegrationRuntime } from "../../../src/app/contracts/integration.ts";
import type { FeedView } from "../../../src/app/contracts/library.ts";
import { feedKey } from "../../../src/data/models/feed.ts";
import { bilibiliUp } from "../data/models/feed.ts";
import { createBilibiliControl } from "./controls/bilibili.svelte.ts";
import { createFeedVideoControl, type FeedVideoControl } from "./controls/feed-controller.svelte.ts";
import { loadMetadata } from "./controls/metadata.ts";
import { needsMetadata } from "./metadata/policy.ts";
import { bilibiliGroups, feedVideoGroups } from "./presentation/controls.ts";
import { bilibiliLibrary } from "./presentation/provider.ts";

export const bilibiliIntegration: IntegrationDefinition = {
    library: bilibiliLibrary,
    create: createRuntime,
};

function createRuntime(library: Library): IntegrationRuntime {
    let busy = $state(false);
    let feed = $state.raw<FeedView | null>(null);
    let feedControl = $state.raw<FeedVideoControl | null>(null);
    let automaticStarted = false;
    const control = createBilibiliControl(
        library,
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
            if ((feed ? feedKey(feed.identity) : null) === (next ? feedKey(next.identity) : null)) {
                feed = next;
                return;
            }
            feedControl?.dispose();
            feed = next;
            automaticStarted = false;
            feedControl = next
                ? createFeedVideoControl(
                      library,
                      bilibiliUp(next.identity.id, next.metadata.name, next.metadata.thumbnailUrl),
                      () => busy,
                      (value) => {
                          busy = value;
                      },
                  )
                : null;
        },
        feedControls(current) {
            if (!feedControl || feedKey(current.identity) !== (feed ? feedKey(feed.identity) : null)) return [];
            return feedVideoGroups(current, feedControl, !busy);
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
