import { object } from "./response.ts";
import { request } from "./request.ts";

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
    progress: number | null;
    viewedAt: number | null;
    publishedAt: null;
}

export type HistoryCursor = { max: number; viewAt: number; business: string };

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

export function normalizeProgress(
    position: unknown,
    duration: unknown,
): number | null {
    if (position === -1) return 1;
    const seconds = number(position);
    const total = number(duration);
    if (
        seconds === null ||
        seconds < 0 ||
        total === null ||
        total <= 0 ||
        seconds > total
    ) {
        return null;
    }
    return seconds / total;
}

export function normalizeHistory(payload: unknown): HistoryPage {
    const response = object(payload);
    if (response.code === -101) {
        throw new Error(
            "Sign in to Bilibili in this Brave profile, then try again. Your session was not accepted.",
        );
    }
    if (response.code !== 0) {
        const code = number(response.code);
        throw new Error(
            code === null
                ? "Unexpected Bilibili response."
                : `Bilibili returned error ${code}. Try again later.`,
        );
    }
    const list = object(response.data).list;
    if (!Array.isArray(list))
        throw new Error("Bilibili returned an invalid history list.");

    const cursor = object(object(response.data).cursor);
    const max = number(cursor.max);
    const viewAt = number(cursor.view_at);
    const nextCursor =
        list.length > 0 &&
        max !== null &&
        Number.isSafeInteger(max) &&
        max > 0 &&
        viewAt !== null &&
        Number.isSafeInteger(viewAt) &&
        viewAt > 0 &&
        typeof cursor.business === "string" &&
        cursor.business.length > 0
            ? { max, viewAt, business: cursor.business }
            : null;
    const page: HistoryPage = {
        records: [],
        received: list.length,
        unsupported: 0,
        invalid: 0,
        nextCursor,
    };
    for (const item of list) {
        const row = object(item);
        const history = object(row.history);
        if (typeof history.business !== "string") {
            page.invalid++;
            continue;
        }
        if (history.business !== "archive") {
            page.unsupported++;
            continue;
        }
        if (
            typeof history.bvid !== "string" ||
            !/^BV[0-9A-Za-z]+$/.test(history.bvid) ||
            typeof row.title !== "string"
        ) {
            page.invalid++;
            continue;
        }
        const authorId = number(row.author_mid);
        const part = number(history.page);
        const contentId = number(history.cid);
        const position = number(row.progress);
        const duration = number(row.duration);
        const viewedAt = number(row.view_at);
        const cover =
            typeof row.cover === "string" && row.cover
                ? row.cover
                : Array.isArray(row.covers)
                  ? row.covers[0]
                  : null;
        const thumbnailUrl =
            typeof cover === "string" && /^(https?:)?\/\//.test(cover)
                ? cover.replace(/^http:/, "https:").replace(/^\/\//, "https://")
                : null;
        page.records.push({
            identifier: history.bvid,
            title: row.title,
            thumbnailUrl,
            author:
                typeof row.author_name === "string" ? row.author_name : null,
            authorId:
                authorId !== null && authorId > 0 ? String(authorId) : null,
            part:
                part !== null && Number.isInteger(part) && part > 0
                    ? part
                    : null,
            contentId:
                contentId !== null &&
                Number.isSafeInteger(contentId) &&
                contentId > 0
                    ? String(contentId)
                    : null,
            positionSeconds:
                position !== null && position >= 0 ? position : null,
            durationSeconds:
                duration !== null && duration >= 0 ? duration : null,
            completionReported: position === -1,
            progress: normalizeProgress(row.progress, row.duration),
            viewedAt:
                viewedAt !== null && viewedAt > 0 && viewedAt <= 8.64e12
                    ? viewedAt * 1000
                    : null,
            publishedAt: null,
        });
    }
    return page;
}

export function historyCursorKey(cursor: HistoryCursor): string {
    return JSON.stringify([cursor.max, cursor.viewAt, cursor.business]);
}

export async function fetchHistoryPage(
    cursor: HistoryCursor | null = null,
): Promise<HistoryPage> {
    const url = new URL(
        "https://api.bilibili.com/x/web-interface/history/cursor",
    );
    url.searchParams.set("max", String(cursor?.max ?? 0));
    url.searchParams.set("view_at", String(cursor?.viewAt ?? 0));
    url.searchParams.set("type", "all");
    url.searchParams.set("ps", "30");
    if (cursor) url.searchParams.set("business", cursor.business);
    return normalizeHistory(await request(url.toString()));
}
