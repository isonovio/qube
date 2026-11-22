import { type ControlGroup, text } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { StatusChoice } from "#src/app/presentation/filters/choices.ts";
import { stateWording } from "#src/app/presentation/queue/items/states.ts";

const statusChoices = ["all", "unwatched", "watch_later", "watched", "ignored"] as const;

export function statusGroup(selected: StatusChoice, counts: Readonly<Record<StatusChoice, number>>, loading: boolean, select: (status: StatusChoice) => void): ControlGroup {
    return {
        id: "watch-status",
        controls: [
            ...statusChoices.map((choice) =>
                action(choice, `${choice === "all" ? "All" : stateWording[choice].name} (${counts[choice]})`, () => select(choice), { selected: choice === selected }),
            ),
            ...(loading ? [text("loading", "Loading…")] : []),
        ],
    };
}
