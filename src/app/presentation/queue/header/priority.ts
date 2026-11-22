import { feedKey } from "#src/data/models/feed.ts";
import type { FeedView } from "#src/app/contracts/library.ts";
import type { FeedPreferences } from "#src/app/contracts/feed-preferences.ts";
import { action, type ControlGroup } from "#src/app/contracts/controls.ts";
import { priorities } from "#src/app/presentation/filters/choices.ts";

export function priorityGroup(feed: FeedView, preferences: Pick<FeedPreferences, "savingPriority" | "assignPriority">): ControlGroup {
    return {
        id: "feed-priority",
        title: "Priority",
        controls: priorities.map((priority) => ({
            ...action(
                String(priority),
                String(priority ?? "None"),
                () => preferences.assignPriority(feedKey(feed.identity), priority),
                !preferences.savingPriority,
                feed.status.priority === priority,
            ),
            title: priority === null ? "Clear priority" : `Assign priority ${priority}`,
        })),
    };
}
