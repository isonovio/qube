import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { AppItemRecord } from "../../../../src/data/models/item.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../models/video.ts";
import type { BilibiliSession } from "./session.ts";

export type VideoUpdate = AppItemRecord<BilibiliVideoMetadata, BilibiliVideoStatus>;

export interface HistoryAccess {
    loadAccountStatus(account: BilibiliSession): Promise<BilibiliAccountStatus | null>;
    applyUpdates(identity: AccountIdentity, status: BilibiliAccountStatus, updates: VideoUpdate[]): Promise<void>;
}
