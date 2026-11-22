import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { FeedView } from "#src/app/contracts/library.ts";
import type { FeedPreferences } from "#src/app/controls/feeds/preferences.svelte.ts";
import { priorities } from "#src/app/presentation/filters/choices.ts";
import { isRunning } from "#src/app/services/operations/operation.svelte.ts";
import { feedKey } from "#src/data/models/feed.ts";

export function priorityGroup(feed: FeedView, preferences: Pick<FeedPreferences, "priority" | "assignPriority">): ControlGroup {
    return {
        id: "feed-priority",
        title: "Priority",
        controls: priorities.map((priority) => ({
            ...action(
                String(priority),
                String(priority ?? "None"),
                () => preferences.assignPriority(feedKey(feed.identity), priority),
                !isRunning(preferences.priority),
                feed.status.priority === priority,
            ),
            title: priority === null ? "Clear priority" : `Assign priority ${priority}`,
        })),
    };
}
