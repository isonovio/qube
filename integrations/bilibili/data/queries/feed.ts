import type { Library } from "../../../../src/data/library/library.ts";
import { createUploadsStatus, type BilibiliFeedRecord, type BilibiliUpStatus } from "../models/feed.ts";

export function savedFeed(library: Library, id: string): BilibiliFeedRecord | null {
    const record = library.feed(id);
    if (!record || record.identity.integration !== "bilibili") return null;
    return { ...record, status: { ...record.status, uploads: (record.status as Partial<BilibiliUpStatus>).uploads ?? createUploadsStatus() } };
}
