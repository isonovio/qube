import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { BilibiliControl } from "#integrations/bilibili/app/controls/bilibili.svelte.ts";
import type { FeedVideoControl } from "#integrations/bilibili/app/controls/feed-controller.svelte.ts";
import type { BilibiliUpStatus } from "#integrations/bilibili/data/models/feed.ts";

export function bilibiliGroups(control: BilibiliControl, available: boolean): readonly ControlGroup[] {
    const groups: ControlGroup[] = [
        {
            id: "bilibili",
            title: "Bilibili",
            error: control.error,
            controls: [
                action("refresh", "Refresh updates", () => control.load("refresh"), available),
                action("recent", "Load history", () => control.load("recent"), available),
                action("resume", "Load older history", () => control.load("resume"), available),
                action("all", "Load all history", () => control.load("all"), available),
                action("feeds", "Load followed feeds", () => control.load("feeds"), available),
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
                action("confirm", "Confirm", control.confirm, available),
                action("cancel", "Cancel", control.cancel, available),
            ],
        });
    return groups;
}

export function feedVideoGroups(status: BilibiliUpStatus, controller: FeedVideoControl, available: boolean): readonly ControlGroup[] {
    const cursor = status.uploads.history;
    return [
        {
            id: "feed-loading",
            error: controller.error,
            controls: [
                action("latest", "Load latest videos", () => controller.load("latest"), available),
                action("older", "Load older videos", () => controller.load("older"), available && !!cursor?.nextPage),
                action("all", "Load all videos", () => controller.load("all"), available),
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
}
