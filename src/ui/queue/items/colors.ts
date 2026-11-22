import type { ItemCardViewModel } from "#src/app/presentation/queue/items/card.ts";

export const itemColors: Record<ItemCardViewModel["tone"], string> = {
    normal: "var(--color-black)",
    watched: "var(--color-blue-600)",
    later: "var(--color-green-600)",
    ignored: "var(--color-gray-500)",
};
