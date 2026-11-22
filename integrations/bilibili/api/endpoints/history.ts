import { historyCursorSchema, historyRowSchema } from "#integrations/bilibili/api/schemas/history.ts";
import type { HistoryCursor } from "#integrations/bilibili/data/models/history-cursor.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { object } from "#integrations/bilibili/api/transport/response.ts";

export interface HistoryRecord {
    identifier: string;
    title: string;
    thumbnailUrl?: string | null;
    author: string | null;
    authorId: string | null;
    part: number | null;
    contentId: string | null;
    positionSeconds: number | null;
    durationSeconds: number | null;
    completionReported: boolean;
    viewedAt: number | null;
}

export interface HistoryPage {
    nextCursor: HistoryCursor | null;
    records: HistoryRecord[];
    received: number;
    unsupported: number;
    invalid: number;
}

function number(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function normalizeHistory(payload: unknown): HistoryPage {
    const response = object(payload);
    if (response.code === -101) {
        throw new Error("Sign in to Bilibili in this Brave profile, then try again. Your session was not accepted.");
    }
    if (response.code !== 0) {
        const code = number(response.code);
        throw new Error(code === null ? "Unexpected Bilibili response." : `Bilibili returned error ${code}. Try again later.`);
    }
    const list = object(response.data).list;
    if (!Array.isArray(list)) throw new Error("Bilibili returned an invalid history list.");

    const cursor = historyCursorSchema.safeParse(object(response.data).cursor);
    const nextCursor = list.length && cursor.success ? { max: cursor.data.max, viewAt: cursor.data.view_at, business: cursor.data.business } : null;
    const page: HistoryPage = {
        records: [],
        received: list.length,
        unsupported: 0,
        invalid: 0,
        nextCursor,
    };
    for (const item of list) {
        const business = object(object(item).history).business;
        if (typeof business !== "string") {
            page.invalid++;
            continue;
        }
        if (business !== "archive") {
            page.unsupported++;
            continue;
        }
        const parsed = historyRowSchema.safeParse(item);
        if (!parsed.success) {
            page.invalid++;
            continue;
        }
        const row = parsed.data;
        const history = row.history;
        const authorId = row.author_mid;
        const part = history.page;
        const contentId = history.cid;
        const position = row.progress;
        const duration = row.duration;
        const viewedAt = row.view_at;
        const cover = row.cover || row.covers[0];
        const thumbnailUrl = typeof cover === "string" && /^(https?:)?\/\//.test(cover) ? cover.replace(/^http:/, "https:").replace(/^\/\//, "https://") : null;
        page.records.push({
            identifier: history.bvid,
            title: row.title,
            thumbnailUrl,
            author: row.author_name,
            authorId: authorId !== null && authorId > 0 ? String(authorId) : null,
            part: part !== null && Number.isInteger(part) && part > 0 ? part : null,
            contentId: contentId !== null && Number.isSafeInteger(contentId) && contentId > 0 ? String(contentId) : null,
            positionSeconds: position !== null && position >= 0 ? position : null,
            durationSeconds: duration !== null && duration >= 0 ? duration : null,
            completionReported: position === -1,
            viewedAt: viewedAt !== null && viewedAt > 0 && viewedAt <= 8.64e12 ? viewedAt * 1000 : null,
        });
    }
    return page;
}

export function historyCursorKey(cursor: HistoryCursor): string {
    return JSON.stringify([cursor.max, cursor.viewAt, cursor.business]);
}

export async function fetchHistoryPage(cursor: HistoryCursor | null = null): Promise<HistoryPage> {
    const url = new URL("https://api.bilibili.com/x/web-interface/history/cursor");
    url.searchParams.set("max", String(cursor?.max ?? 0));
    url.searchParams.set("view_at", String(cursor?.viewAt ?? 0));
    url.searchParams.set("type", "all");
    url.searchParams.set("ps", "30");
    if (cursor) url.searchParams.set("business", cursor.business);
    return normalizeHistory(await request(url.toString()));
}
