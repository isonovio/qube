import { request } from "./request.ts";

export interface HistoryRecord {
    identifier: string;
    title: string;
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

export interface HistoryPage {
    records: HistoryRecord[];
    received: number;
    unsupported: number;
    invalid: number;
}

function object(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value)
        ? value as Record<string, unknown>
        : {};
}

function number(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function normalizeProgress(position: unknown, duration: unknown): number | null {
    if (position === -1) return 1;
    const seconds = number(position);
    const total = number(duration);
    if (seconds === null || seconds < 0 || total === null || total <= 0 || seconds > total) {
        return null;
    }
    return seconds / total;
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

    const page: HistoryPage = { records: [], received: list.length, unsupported: 0, invalid: 0 };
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
        if (typeof history.bvid !== "string" || !/^BV[0-9A-Za-z]+$/.test(history.bvid)
            || typeof row.title !== "string") {
            page.invalid++;
            continue;
        }
        const authorId = number(row.author_mid);
        const part = number(history.page);
        const contentId = number(history.cid);
        const position = number(row.progress);
        const duration = number(row.duration);
        const viewedAt = number(row.view_at);
        page.records.push({
            identifier: history.bvid,
            title: row.title,
            author: typeof row.author_name === "string" ? row.author_name : null,
            authorId: authorId !== null && authorId > 0 ? String(authorId) : null,
            part: part !== null && Number.isInteger(part) && part > 0 ? part : null,
            contentId: contentId !== null && Number.isSafeInteger(contentId) && contentId > 0 ? String(contentId) : null,
            positionSeconds: position !== null && position >= 0 ? position : null,
            durationSeconds: duration !== null && duration >= 0 ? duration : null,
            completionReported: position === -1,
            progress: normalizeProgress(row.progress, row.duration),
            viewedAt: viewedAt !== null && viewedAt > 0 && viewedAt <= 8.64e12 ? viewedAt * 1000 : null,
            publishedAt: null,
        });
    }
    return page;
}

export async function fetchHistoryPage(): Promise<HistoryPage> {
    return normalizeHistory(await request("https://api.bilibili.com/x/web-interface/history/cursor?max=0&view_at=0&type=all&ps=30"));
}
