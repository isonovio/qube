import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { StatusChoice } from "#src/app/presentation/filters/choices.ts";

export function statusGroup(selected: StatusChoice, counts: Readonly<Record<StatusChoice, number>>, loading: boolean, select: (status: StatusChoice) => void): ControlGroup {
    const labels: Record<StatusChoice, string> = { all: "All", unwatched: "Unwatched", watch_later: "Watch Later", watched: "Watched", ignored: "Ignored" };
    return {
        id: "watch-status",
        controls: [
            ...(["all", "unwatched", "watch_later", "watched", "ignored"] as const).map((choice) =>
                action(choice, `${labels[choice]} (${counts[choice]})`, () => select(choice), true, choice === selected),
            ),
            ...(loading ? [{ kind: "text" as const, id: "loading", text: "Loading…" }] : []),
        ],
    };
}
