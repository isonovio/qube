import type { ItemRecord } from "../../../src/data/storage/access.ts";
import { bilibiliRecord } from "./provider.ts";

export function needsMetadata(
    record: ItemRecord,
    now: number = Date.now(),
): boolean {
    const { item } = bilibiliRecord(record);
    return (
        !item.metadata.thumbnailUrl ||
        item.metadata.publishedAt === null ||
        !item.partsComplete ||
        item.fullMetadataFetchedAt === undefined ||
        now - item.fullMetadataFetchedAt >= 24 * 3600000
    );
}
