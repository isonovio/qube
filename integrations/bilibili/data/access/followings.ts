import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliUp } from "../models/feed.ts";
import type { BilibiliSession } from "./session.ts";

export interface FollowingsAccess {
    loadAccountStatus(account: BilibiliSession): Promise<BilibiliAccountStatus | null>;
    applyUpdates(identity: AccountIdentity, status: BilibiliAccountStatus, feeds: BilibiliUp[], fetchedAt: number): Promise<void>;
}
