import type {
    IntegrationDefinition,
    IntegrationRuntime,
} from "../../src/app/contracts/integration.ts";
import { action, type ControlGroup } from "../../src/app/contracts/controls.ts";
import type { LibraryFeed } from "../../src/data/models/library.ts";
import { bilibiliData, bilibiliRecord } from "./data/provider.ts";
import { needsMetadata } from "./data/metadata.ts";
import { fetchVideoSnapshot } from "./adapters/video-details.ts";
import { saveVideoSnapshot } from "./data/item.ts";
import { createBilibiliControl } from "./presentation/bilibili.svelte.ts";
import { createFeedVideoControl } from "./presentation/feed-videos.svelte.ts";
import type { BilibiliUp, BilibiliUpStatus } from "./models/feed.ts";

export const bilibiliIntegration: IntegrationDefinition = {
    data: bilibiliData,
    create: createRuntime,
};

function createRuntime(): IntegrationRuntime {
    let busy = $state(false);
    let feed = $state.raw<LibraryFeed | null>(null);
    let feedControl = $state.raw<ReturnType<
        typeof createFeedVideoControl
    > | null>(null);
    let automaticStarted = false;
    let stopTimer: (() => void) | undefined;
    const control = createBilibiliControl(
        async () => {},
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
        controls() {
            const groups: ControlGroup[] = [
                {
                    id: "bilibili",
                    title: "Bilibili",
                    error: control.error,
                    controls: [
                        action(
                            "refresh",
                            "Refresh updates",
                            () => control.load("refresh"),
                            !busy,
                        ),
                        action(
                            "recent",
                            "Load history",
                            () => control.load("recent"),
                            !busy,
                        ),
                        action(
                            "resume",
                            "Load older history",
                            () => control.load("resume"),
                            !busy,
                        ),
                        action(
                            "all",
                            "Load all history",
                            () => control.load("all"),
                            !busy,
                        ),
                        action(
                            "feeds",
                            "Load followed feeds",
                            () => control.load("feeds"),
                            !busy,
                        ),
                    ],
                },
            ];
            if (control.pending)
                groups.push({
                    id: "confirm-account",
                    controls: [
                        {
                            kind: "text",
                            id: "account",
                            text: `Add Bilibili account ${control.pending.name ?? ""} (${control.pending.id}) to this library?`,
                        },
                        action("confirm", "Confirm", control.confirm, !busy),
                        action("cancel", "Cancel", control.cancel, !busy),
                    ],
                });
            return groups;
        },
        openFeed(next) {
            if (feed?.feed.id === next?.feed.id) {
                feed = next;
                return;
            }
            feedControl?.dispose();
            feed = next;
            automaticStarted = false;
            feedControl = next
                ? createFeedVideoControl(
                      next.feed as BilibiliUp,
                      async () => {},
                      () => busy,
                      (value) => {
                          busy = value;
                      },
                  )
                : null;
        },
        feedControls(current) {
            const controller = feedControl;
            if (!controller || current.feed.id !== feed?.feed.id) return [];
            const cursor = (current.preferences as BilibiliUpStatus)
                .videoCursor;
            return [
                {
                    id: "feed-loading",
                    error: controller.error,
                    controls: [
                        action(
                            "latest",
                            "Load latest videos",
                            () => controller.load("latest"),
                            !busy,
                        ),
                        action(
                            "older",
                            "Load older videos",
                            () => controller.load("older"),
                            !busy && !!cursor?.nextPage,
                        ),
                        action(
                            "all",
                            "Load all videos",
                            () => controller.load("all"),
                            !busy,
                        ),
                        ...(cursor?.nextPage === null
                            ? [
                                  {
                                      kind: "text" as const,
                                      id: "end",
                                      text: "Reached the end of this upload list.",
                                  },
                              ]
                            : []),
                    ],
                },
            ];
        },
        needsMetadata,
        async loadMetadata(storage, record) {
            await saveVideoSnapshot(
                storage,
                await fetchVideoSnapshot(bilibiliRecord(record).item.bvid),
            );
        },
        start() {
            stopTimer = control.start();
        },
        dispose() {
            cleanup();
            stopTimer?.();
            control.dispose();
            feedControl?.dispose();
        },
    };
}
