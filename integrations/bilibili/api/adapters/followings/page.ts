import { bilibiliUp, type BilibiliCreator } from "#integrations/bilibili/data/models/feed.ts";
import { fetchFollowings } from "#integrations/bilibili/api/endpoints/followings.ts";
import type { FollowingsResponse } from "#integrations/bilibili/api/schemas/followings.ts";

export function followedFeedPage(page: FollowingsResponse): { feeds: BilibiliCreator[]; total: number } {
    return {
        total: page.total,
        feeds: page.list.map((creator) => {
            const thumbnail = creator.face !== null && /^(https?:)?\/\//.test(creator.face) ? creator.face.replace(/^http:/, "https:").replace(/^\/\//, "https://") : null;
            return bilibiliUp(String(creator.mid), creator.uname, thumbnail);
        }),
    };
}

export async function fetchFollowedFeedPage(accountId: string, page: number): Promise<{ feeds: BilibiliCreator[]; total: number }> {
    return followedFeedPage(await fetchFollowings(accountId, page));
}
