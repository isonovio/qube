import { feedKey } from "../../../../data/models/feed.ts";
import type { FeedView } from "../../../contracts/library.ts";
import type { FeedPreferences } from "../../../contracts/feed-preferences.ts";
import { action, type ControlGroup } from "../../../contracts/controls.ts";
import { priorities } from "../../filters/choices.ts";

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
