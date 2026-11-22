import { fetchFollowings } from "#integrations/bilibili/api/endpoints/followings.ts";
import { imageUrl } from "#integrations/bilibili/api/schemas/fields.ts";
import type { FollowingsResponse } from "#integrations/bilibili/api/schemas/followings.ts";
import { type BilibiliCreator, bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";

export function followedFeedPage(page: FollowingsResponse): { feeds: BilibiliCreator[]; total: number } {
    return {
        total: page.total,
        feeds: page.list.map((creator) => {
            return bilibiliUp(String(creator.mid), creator.uname, imageUrl(creator.face));
        }),
    };
}

export async function fetchFollowedFeedPage(accountId: string, page: number): Promise<{ feeds: BilibiliCreator[]; total: number }> {
    return followedFeedPage(await fetchFollowings(accountId, page));
}
