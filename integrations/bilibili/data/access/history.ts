import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { HistoryVideoUpdate } from "../models/history-video-update.ts";

export interface HistoryAccess {
    loadAccountStatus(identity: AccountIdentity): Promise<BilibiliAccountStatus | null>;
    applyUpdates(identity: AccountIdentity, status: BilibiliAccountStatus, updates: HistoryVideoUpdate[]): Promise<void>;
}
