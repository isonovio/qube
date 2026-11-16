import { upFeed } from "../models/feed.ts";
import { bilibiliRecord } from "./provider.ts";
import { itemKey } from "../../../src/data/models/item.ts";
import type { Storage } from "../../../src/data/storage/access.ts";
import { writeAccountUpdates } from "../../../src/data/updates/account.ts";
import { saveFeedMetadata } from "../../../src/data/updates/feed.ts";
import { reconcileStatus } from "../models/video-status.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliVideoStatus } from "../models/video.ts";
import type { VideoUpdate, HistoryAccess } from "../adapters/history.ts";

export async function applyVideoUpdates(storage: Storage, status: BilibiliAccountStatus, updates: VideoUpdate[]): Promise<void> {
    await writeAccountUpdates(storage, status, async (access) => {
        const account = await access.loadAccountRecord(status);
        if (!account || account.status.revision + 1 !== status.revision) {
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
            account: account.account,
            status: {
                ...account.status,
                ...status,
                approvedAt: account.status.approvedAt,
            },
        });
    });
}

export async function loadBilibiliAccountStatus(storage: Storage, accountId: string): Promise<BilibiliAccountStatus | null> {
    const record = await storage.read((access) => access.loadAccountRecord({ integration: "bilibili", accountId }));
    if (!record) return null;
    return {
        historyCursor: null,
        historySeenCursors: [],
        historyStopReason: "",
        historyPages: 0,
        ...record.status,
        integration: "bilibili",
    } as BilibiliAccountStatus;
}

export function historyAccess(storage: Storage): HistoryAccess {
    return {
        loadAccountStatus: (session) => loadBilibiliAccountStatus(storage, session.id),
        applyUpdates: (status, updates) => applyVideoUpdates(storage, status, updates),
    };
}
