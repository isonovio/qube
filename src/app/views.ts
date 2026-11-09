import type { Component, Snippet } from "svelte";
import type { AppItem, AppFeed, AppItemStatus } from "./integrations.ts";
import BilibiliVideoCard from "../../integrations/bilibili/components/BilibiliVideoCard.svelte";
import BilibiliUpCard from "../../integrations/bilibili/components/BilibiliUpCard.svelte";

export const itemViews = {
    bilibili_video: BilibiliVideoCard,
} satisfies {
    [Type in AppItem["type"]]: Component<{
        item: Extract<AppItem, { type: Type }>;
        status: Extract<AppItemStatus, { type: Type }>;
        renderFeed: Snippet<[AppFeed]>;
    }>;
};

export const feedViews = {
    bilibili_up: BilibiliUpCard,
} satisfies {
    [Type in AppFeed["type"]]: Component<{ feed: Extract<AppFeed, { type: Type }> }>;
};
