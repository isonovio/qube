import { type ControlGroup, text } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";

export function searchGroup(value: string, change: (value: string) => void): ControlGroup {
    return {
        id: "queue-search",
        controls: [
            text("label", "Search"),
            {
                kind: "input",
                id: "search",
                label: "Search video titles",
                inputType: "search",
                description: "Case-sensitive literal substring match",
                placeholder: "Exact substring in title",
                value,
                available: true,
                change,
            },
            ...(value ? [action("clear", "Clear", () => change(""))] : []),
        ],
    };
}
