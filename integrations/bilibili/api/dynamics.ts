import { request } from "./request.ts";
import { bilibiliUp } from "../models/feed.ts";
import { videoId } from "../models/video.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";

export type DynamicsPage = { ids: string[]; videos: VideoSnapshot[]; nextOffset: string | null; latestActivityAt: number | null };

function object(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function thumbnail(value: unknown): string | null {
    return typeof value === "string" && /^(https?:)?\/\//.test(value)
        ? value.replace(/^http:/, "https:").replace(/^\/\//, "https://") : null;
}

export function normalizeDynamics(payload: unknown, fetchedAt: number): DynamicsPage {
    const response = object(payload);
    if (response.code !== 0) throw new Error(`Could not load Bilibili dynamics (code ${response.code ?? "unknown"}).`);
    const data = object(response.data);
    if (!Array.isArray(data.items) || typeof data.has_more !== "boolean"
        || (data.has_more && (typeof data.offset !== "string" || !data.offset || data.items.length === 0))) {
        throw new Error("Bilibili returned an incomplete dynamics page.");
    }
    const ids: string[] = [];
    const activityTimes: (number | null)[] = [];
    const videos = new Map<string, VideoSnapshot>();
    for (const value of data.items) {
        const row = object(value);
        if (typeof row.id_str !== "string" || !/^\d+$/.test(row.id_str) || typeof row.type !== "string") {
            throw new Error("Bilibili returned an invalid dynamic identity.");
        }
        ids.push(row.id_str);
        const modules = object(row.modules);
        const author = object(modules.module_author);
        const timestamp = typeof author.pub_ts === "string" && /^\d+$/.test(author.pub_ts) ? Number(author.pub_ts) : author.pub_ts;
        const activityAt = typeof timestamp === "number" && Number.isSafeInteger(timestamp)
            && timestamp > 0 && timestamp <= 8.64e12 ? timestamp * 1000 : null;
        activityTimes.push(activityAt);
        if (row.type !== "DYNAMIC_TYPE_AV") continue;
        const major = object(object(modules.module_dynamic).major);
        if (major.type === "MAJOR_TYPE_BLOCKED" || major.type === "MAJOR_TYPE_NONE") continue;
        const archive = object(major.archive);
        if (typeof archive.bvid !== "string" || !/^BV[0-9A-Za-z]+$/.test(archive.bvid)
            || typeof archive.title !== "string" || !archive.title.trim()
            || typeof author.mid !== "number" || !Number.isSafeInteger(author.mid) || author.mid <= 0
            || typeof author.name !== "string" || !author.name.trim()) {
            throw new Error("Bilibili returned incomplete dynamic video metadata.");
        }
        const id = videoId(archive.bvid);
        const creators = new Map((videos.get(id)?.creators ?? []).map((creator) => [creator.id, creator]));
        const creator = bilibiliUp(String(author.mid), author.name, thumbnail(author.face));
        creators.set(creator.id, creator);
        const latestActivityAt = Math.max(activityAt ?? 0, videos.get(id)?.activityAt ?? 0);
        videos.set(id, {
            id, type: "bilibili_video", bvid: archive.bvid, fetchedAt,
            ...(latestActivityAt > 0 ? { activityAt: latestActivityAt } : {}),
            metadata: { url: `https://www.bilibili.com/video/${archive.bvid}/`, title: archive.title,
                thumbnailUrl: thumbnail(archive.cover), publishedAt: null },
            creators: [...creators.values()],
            creatorsComplete: false, parts: [], partsComplete: false,
        });
    }
    if (new Set(ids).size !== ids.length) throw new Error("Bilibili repeated a dynamic in the same page.");
    return { ids, videos: [...videos.values()], nextOffset: data.has_more ? data.offset as string : null,
        latestActivityAt: activityTimes.length > 0 && activityTimes.every((time) => time !== null) ? Math.max(...activityTimes) : null };
}

export async function fetchDynamics(offset: string | null): Promise<DynamicsPage> {
    const url = new URL("https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/all");
    url.searchParams.set("type", "video");
    url.searchParams.set("platform", "web");
    if (offset) url.searchParams.set("offset", offset);
    const fetchedAt = Date.now();
    return normalizeDynamics(await request(url.toString()), fetchedAt);
}
