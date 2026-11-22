import * as z from "zod/mini";

import { bvidSchema, imageUrl, midSchema, nonBlankSchema, secondsToTime } from "#integrations/bilibili/api/schemas/fields.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { object, responseData } from "#integrations/bilibili/api/transport/response.ts";

export type DynamicUpload = {
    bvid: string;
    title: string;
    thumbnailUrl: string | null;
    activityAt: number | null;
    creator: { mid: string; name: string; thumbnailUrl: string | null };
};

export type DynamicsPage = {
    ids: string[];
    videos: DynamicUpload[];
    nextOffset: string | null;
    latestActivityAt: number | null;
};

type DynamicRow = { id: string; activityAt: number | null; video: DynamicUpload | null };

const pageSchema = z.object({ items: z.array(z.unknown()), has_more: z.boolean(), offset: z.catch(z.string(), "") });
const rowSchema = z.object({ id_str: z.string().check(z.regex(/^\d+$/)), type: z.string() });
const archiveSchema = z.object({ bvid: bvidSchema, title: nonBlankSchema, cover: z.optional(z.unknown()) });
const authorSchema = z.object({ mid: midSchema, name: nonBlankSchema, face: z.optional(z.unknown()) });

function parsePage(data: unknown): z.infer<typeof pageSchema> {
    const page = pageSchema.safeParse(data);
    if (!page.success || (page.data.has_more && (!page.data.offset || page.data.items.length === 0))) throw new Error("Bilibili returned an incomplete dynamics page.");
    return page.data;
}

// A direct upload by the author. Reposts are other row types, and blocked or removed uploads carry no archive.
function parseUpload(modules: Record<string, unknown>, activityAt: number | null): DynamicUpload | null {
    const major = object(object(modules.module_dynamic).major);
    if (major.type === "MAJOR_TYPE_BLOCKED" || major.type === "MAJOR_TYPE_NONE") return null;
    const archive = archiveSchema.safeParse(major.archive);
    const author = authorSchema.safeParse(modules.module_author);
    if (!archive.success || !author.success) throw new Error("Bilibili returned incomplete dynamic video metadata.");
    return {
        bvid: archive.data.bvid,
        title: archive.data.title,
        thumbnailUrl: imageUrl(archive.data.cover),
        activityAt,
        creator: { mid: String(author.data.mid), name: author.data.name, thumbnailUrl: imageUrl(author.data.face) },
    };
}

function parseRow(value: unknown): DynamicRow {
    const row = rowSchema.safeParse(value);
    if (!row.success) throw new Error("Bilibili returned an invalid dynamic identity.");
    const modules = object(object(value).modules);
    const activityAt = secondsToTime(object(modules.module_author).pub_ts);
    return { id: row.data.id_str, activityAt, video: row.data.type === "DYNAMIC_TYPE_AV" ? parseUpload(modules, activityAt) : null };
}

function latestActivity(rows: DynamicRow[]): number | null {
    const times = rows.map((row) => row.activityAt);
    return times.length > 0 && times.every((time) => time !== null) ? Math.max(...times) : null;
}

export function normalizeDynamics(payload: unknown): DynamicsPage {
    const page = parsePage(responseData(payload, (code) => `Could not load Bilibili dynamics (code ${code ?? "unknown"}).`));
    const rows = page.items.map(parseRow);
    const ids = rows.map((row) => row.id);
    if (new Set(ids).size !== ids.length) throw new Error("Bilibili repeated a dynamic in the same page.");
    return {
        ids,
        videos: rows.flatMap((row) => (row.video ? [row.video] : [])),
        nextOffset: page.has_more ? page.offset : null,
        latestActivityAt: latestActivity(rows),
    };
}

export async function fetchDynamics(offset: string | null): Promise<DynamicsPage> {
    const url = new URL("https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/all");
    url.searchParams.set("type", "video");
    url.searchParams.set("platform", "web");
    if (offset) url.searchParams.set("offset", offset);
    return normalizeDynamics(await request(url.toString()));
}
