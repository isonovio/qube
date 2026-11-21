import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";

export interface DynamicsAccess {
    loadAccountStatus(identity: AccountIdentity): Promise<BilibiliAccountStatus | null>;
    applyUpdates(identity: AccountIdentity, status: BilibiliAccountStatus, videos: VideoSnapshot[]): Promise<void>;
}
