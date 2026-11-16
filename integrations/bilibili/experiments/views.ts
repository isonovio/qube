import type { Component } from "svelte";
import type { BilibiliUp } from "../models/feed.ts";
import BilibiliUpCard from "../components/BilibiliUpCard.svelte";

export const feedViews = {
    bilibili_up: BilibiliUpCard,
} satisfies {
    [Type in BilibiliUp["type"]]: Component<{
        feed: Extract<BilibiliUp, { type: Type }>;
    }>;
};
