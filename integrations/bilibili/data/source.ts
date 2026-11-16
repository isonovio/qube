import type { AccountIdentity } from "../../../src/data/models/account.ts";
import { accountIdentity, accountStatus } from "../models/account.ts";
import { upFeed } from "../models/feed.ts";
import { bilibiliRecord } from "./record.ts";
import { itemKey } from "../../../src/data/models/item.ts";
import type { Storage } from "../../../src/data/library/access.ts";
import { writeAccountUpdates } from "../../../src/data/library/updates/account.ts";
import { saveFeedMetadata } from "../../../src/data/library/updates/feed.ts";
import { reconcileStatus } from "../models/video-status.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliVideoStatus } from "../models/video.ts";
import type { VideoUpdate, HistoryAccess } from "../adapters/history.ts";

export async function applyVideoUpdates(storage: Storage, identity: AccountIdentity, status: BilibiliAccountStatus, updates: VideoUpdate[]): Promise<void> {
    if (identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
    await writeAccountUpdates(storage, identity, async (access) => {
        const account = await access.loadAccountRecord(identity);
        if (!account || accountStatus(account.status).revision + 1 !== status.revision) {
            throw new Error("Account status was updated in another tab. Resume or load recent history again.");
        }
        for (const update of updates) {
            const stored = await access.loadItemRecord(itemKey(update.identity));
            const previousItem = stored ? bilibiliRecord(stored).metadata : undefined;
            const item = previousItem ? { ...previousItem, thumbnailUrl: previousItem.thumbnailUrl ?? update.metadata.thumbnailUrl } : update.metadata;
            const previous: BilibiliVideoStatus = stored
                ? (stored.status as BilibiliVideoStatus)
                : {
                      state: "unwatched",
                      parts: {},
                      knownPartIds: [],
                  };
            await access.saveItemRecord({
                identity: update.identity,
                metadata: item,
                status: reconcileStatus(previous, update.status, item),
            });
            if (!stored) {
                for (const feed of item.creators) {
                    if (!(await access.loadFeed(feed.id))) await saveFeedMetadata(access, upFeed(feed), item.metadataFetchedAt);
                }
                await access.replaceItemFeeds(
                    itemKey(update.identity),
                    item.creators.map((feed) => feed.id),
                );
            }
        }
        await access.saveAccountRecord({
            ...account,
            status: {
                ...account.status,
                ...status,
            },
        });
    });
}

export async function loadBilibiliAccountStatus(storage: Storage, accountId: string): Promise<BilibiliAccountStatus | null> {
    const record = await storage.read((access) => access.loadAccountRecord(accountIdentity(accountId)));
    if (!record) return null;
    return accountStatus(record.status);
}

export function historyAccess(storage: Storage): HistoryAccess {
    return {
        loadAccountStatus: (session) => loadBilibiliAccountStatus(storage, session.id),
        applyUpdates: (identity, status, updates) => applyVideoUpdates(storage, identity, status, updates),
    };
}
