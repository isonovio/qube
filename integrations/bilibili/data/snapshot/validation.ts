import type { RecordsByCollection } from "#src/data/library/collection-kinds.ts";
import { feedKey } from "#src/data/models/feed.ts";
import type { SnapshotValidator } from "#src/data/snapshot/library/restore.ts";
import { accountStatusSchema } from "#integrations/bilibili/data/models/account.ts";
import { bilibiliUpStatusSchema } from "#integrations/bilibili/data/models/feed.ts";
import { integrationId, isBilibili } from "#integrations/bilibili/data/models/integration.ts";
import { videoMetadataSchema, videoStatusSchema } from "#integrations/bilibili/data/models/video.ts";

export const bilibiliSnapshotValidator: SnapshotValidator = { integration: integrationId, validate: validateBilibiliSnapshot };

function unique(values: readonly string[], description: string): void {
    if (new Set(values).size !== values.length) throw new Error(`Duplicate Bilibili ${description}.`);
}

function validateBilibiliSnapshot(records: RecordsByCollection): void {
    const feeds = new Set(records.feeds.map((record) => feedKey(record.identity)));
    for (const record of records.items) {
        const metadata = videoMetadataSchema.safeParse(record.metadata);
        const status = videoStatusSchema.safeParse(record.status);
        if (!metadata.success || !status.success) throw new Error(`Unsupported Bilibili video record: ${record.identity.id}`);
        unique(
            metadata.data.parts.entries.map((part) => part.cid),
            "part IDs",
        );
        unique(status.data.knownPartIds, "known part IDs");
        unique(
            metadata.data.creators.map((creator) => feedKey(creator.identity)),
            "creators",
        );
        for (const creator of metadata.data.creators) {
            if (!isBilibili(creator.identity) || !feeds.has(feedKey(creator.identity))) throw new Error(`Missing Bilibili creator: ${creator.identity.id}`);
        }
        // Playback may reference parts absent from today's metadata; retain that historical evidence.
    }
    for (const record of records.feeds) {
        if (!bilibiliUpStatusSchema.safeParse(record.status).success) throw new Error(`Unsupported Bilibili feed status: ${record.identity.id}`);
    }
    for (const record of records.accounts) {
        const status = accountStatusSchema.safeParse(record.status);
        if (!status.success) throw new Error(`Unsupported Bilibili account status: ${record.identity.id}`);
        if (status.data.followings) {
            unique(status.data.followings.feedIds, "followed feeds");
            for (const id of status.data.followings.feedIds) if (!feeds.has(id)) throw new Error(`Missing Bilibili followed feed: ${id}`);
        }
        const coverage = status.data.dynamics?.coverage;
        if (coverage && coverage.startAt > coverage.endAt) throw new Error(`Invalid Bilibili dynamics coverage: ${record.identity.id}`);
    }
}
