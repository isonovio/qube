import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliUp } from "../models/feed.ts";

export interface FollowingsAccess {
    loadAccountStatus(identity: AccountIdentity): Promise<BilibiliAccountStatus | null>;
    applyUpdates(identity: AccountIdentity, status: BilibiliAccountStatus, feeds: BilibiliUp[], fetchedAt: number): Promise<void>;
}
