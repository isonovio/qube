import { normalizeHistory, type HistoryRecord } from "./api/history.ts";

export type HistoryBackup = {
    records: HistoryRecord[];
    videos: number;
    unsupported: number;
    invalid: number;
    duplicates: number;
};

function object(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function parseHistoryBackup(text: string): HistoryBackup {
    let parsed: unknown;
    try { parsed = JSON.parse(text); }
    catch { throw new Error("This file is not valid JSON."); }
    const backup = object(parsed);
    if (backup.formatVersion !== 2 || !Array.isArray(backup.history) || !Array.isArray(backup.historyEvents)
        || !Array.isArray(backup.historyTombstones)) {
        throw new Error("Choose a format-version 2 Bilibili Infinite History backup.");
    }
    if (backup.historyTombstones.length) {
        throw new Error("This backup contains deletion markers, which Qube cannot import yet. No records were changed.");
    }
    const page = normalizeHistory({
        code: 0,
        data: {
            list: [...backup.historyEvents, ...backup.history].map((value) => {
                const row = object(value);
                return { ...row, history: { business: row.business, bvid: row.bvid, cid: row.cid } };
            }),
        },
    });
    const unique = new Map<string, HistoryRecord>();
    let invalid = page.invalid;
    let duplicates = 0;
    for (const record of page.records) {
        if (record.viewedAt === null || !Number.isSafeInteger(record.viewedAt)) { invalid++; continue; }
        const key = JSON.stringify([record.identifier, record.contentId, record.viewedAt]);
        if (unique.has(key)) { duplicates++; continue; }
        unique.set(key, record);
    }
    const records = [...unique.values()].toSorted((a, b) => b.viewedAt! - a.viewedAt!);
    return { records, videos: new Set(records.map((record) => record.identifier)).size, unsupported: page.unsupported, invalid, duplicates };
}
