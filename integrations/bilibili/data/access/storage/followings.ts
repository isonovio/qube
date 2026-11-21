import type { Storage } from "../../../../../src/data/library/access.ts";
import { applyFollowedFeeds } from "../../updates/followings.ts";
import type { FollowingsAccess } from "../followings.ts";
import { loadBilibiliAccountStatus } from "./account.ts";

export function followingsAccess(storage: Storage): FollowingsAccess {
    return {
        loadAccountStatus: (identity) => loadBilibiliAccountStatus(storage, identity),
        applyUpdates: (identity, status, feeds, fetchedAt) => applyFollowedFeeds(storage, identity, status, feeds, fetchedAt),
    };
}
