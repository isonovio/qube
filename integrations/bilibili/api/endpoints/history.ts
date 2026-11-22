import type * as z from "zod/mini";

import { imageUrl, secondsToTime } from "#integrations/bilibili/api/schemas/fields.ts";
import { historyCursorSchema, historyRowSchema } from "#integrations/bilibili/api/schemas/history.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { object, responseData, unexpectedCode } from "#integrations/bilibili/api/transport/response.ts";
import type { HistoryCursor } from "#integrations/bilibili/data/models/history-cursor.ts";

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

type HistoryRow = z.infer<typeof historyRowSchema>;

function describeFailure(code: unknown): string {
    return code === -101 ? "Sign in to Bilibili in this Brave profile, then try again. Your session was not accepted." : unexpectedCode(code);
}

function positive(value: number | null, valid: (value: number) => boolean = Number.isFinite): number | null {
    return value !== null && valid(value) && value > 0 ? value : null;
}

function elapsed(seconds: number | null): number | null {
    return seconds !== null && seconds >= 0 ? seconds : null;
}

function toRecord(row: HistoryRow): HistoryRecord {
    const authorId = positive(row.author_mid);
    const contentId = positive(row.history.cid, Number.isSafeInteger);
    return {
        identifier: row.history.bvid,
        title: row.title,
        thumbnailUrl: imageUrl(row.cover || row.covers[0]),
        author: row.author_name,
        authorId: authorId === null ? null : String(authorId),
        part: positive(row.history.page, Number.isInteger),
        contentId: contentId === null ? null : String(contentId),
        positionSeconds: elapsed(row.progress),
        durationSeconds: elapsed(row.duration),
        completionReported: row.progress === -1,
        viewedAt: secondsToTime(row.view_at),
    };
}

// Only ordinary videos are modelled. Other history kinds are counted, and a malformed row is skipped without rejecting the page.
function parseRow(item: unknown): HistoryRecord | "unsupported" | "invalid" {
    const business = object(object(item).history).business;
    if (typeof business !== "string") return "invalid";
    if (business !== "archive") return "unsupported";
    const row = historyRowSchema.safeParse(item);
    return row.success ? toRecord(row.data) : "invalid";
}

function parseCursor(value: unknown): HistoryCursor | null {
    const cursor = historyCursorSchema.safeParse(value);
    return cursor.success ? { max: cursor.data.max, viewAt: cursor.data.view_at, business: cursor.data.business } : null;
}

export function normalizeHistory(payload: unknown): HistoryPage {
    const data = object(responseData(payload, describeFailure));
    if (!Array.isArray(data.list)) throw new Error("Bilibili returned an invalid history list.");
    const rows = data.list.map(parseRow);
    return {
        records: rows.filter((row) => typeof row !== "string"),
        received: rows.length,
        unsupported: rows.filter((row) => row === "unsupported").length,
        invalid: rows.filter((row) => row === "invalid").length,
        nextCursor: rows.length ? parseCursor(data.cursor) : null,
    };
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
