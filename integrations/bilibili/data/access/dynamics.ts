import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";
import type { BilibiliSession } from "./session.ts";

export interface DynamicsAccess {
    loadAccountStatus(account: BilibiliSession): Promise<BilibiliAccountStatus | null>;
    applyUpdates(identity: AccountIdentity, status: BilibiliAccountStatus, videos: VideoSnapshot[]): Promise<void>;
}
