import { object } from "./response.ts";
import { request } from "./request.ts";

export type Creator = {
    identifier: string;
    name: string;
    thumbnailUrl: string | null;
};

export type VideoPart = {
    identifier: string;
    page: number;
    title: string;
    durationSeconds: number | null;
};

export type VideoMetadata = {
    identifier: string;
    title: string;
    thumbnailUrl: string | null;
    publishedAt: number | null;
    creators: Creator[];
    parts: VideoPart[];
};

function positiveInteger(value: unknown): value is number {
    return (
        typeof value === "number" && Number.isSafeInteger(value) && value > 0
    );
}

function thumbnail(value: unknown): string | null {
    if (typeof value !== "string" || !value) return null;
    try {
        const url = new URL(value.startsWith("//") ? `https:${value}` : value);
        return url.protocol === "https:" || url.protocol === "http:"
            ? url.href
            : null;
    } catch {
        return null;
    }
}

function creatorFromRaw(value: unknown): Creator {
    const raw = object(value);
    if (
        !positiveInteger(raw.mid) ||
        typeof raw.name !== "string" ||
        !raw.name.trim()
    ) {
        throw new Error("Bilibili returned incomplete creator details.");
    }
    return {
        identifier: String(raw.mid),
        name: raw.name,
        thumbnailUrl: thumbnail(raw.face),
    };
}

function partFromRaw(value: unknown): VideoPart {
    const raw = object(value);
    if (
        !positiveInteger(raw.cid) ||
        !positiveInteger(raw.page) ||
        typeof raw.part !== "string"
    ) {
        throw new Error("Bilibili returned invalid part details.");
    }
    return {
        identifier: String(raw.cid),
        page: raw.page,
        title: raw.part,
        durationSeconds:
            typeof raw.duration === "number" &&
            Number.isFinite(raw.duration) &&
            raw.duration >= 0
                ? raw.duration
                : null,
    };
}

export function normalizeVideo(
    payload: unknown,
    identifier: string,
): VideoMetadata {
    const response = object(payload);
    if (response.code === -101)
        throw new Error(
            "Sign in to Bilibili in this Brave profile, then try again.",
        );
    if (response.code === -404 || response.code === 62002)
        throw new Error("This video is unavailable or private.");
    if (response.code !== 0) {
        throw new Error(
            typeof response.code === "number"
                ? `Bilibili returned error ${response.code}. Try again later.`
                : "Unexpected Bilibili response.",
        );
    }
    const raw = object(response.data);
    if (raw.bvid !== identifier)
        throw new Error("Bilibili returned details for a different video.");
    if (typeof raw.title !== "string" || !raw.title.trim())
        throw new Error("Bilibili returned an invalid video title.");

    const creators = new Map<string, Creator>();
    const owner = creatorFromRaw(raw.owner);
    creators.set(owner.identifier, owner);
    if (raw.staff !== undefined && !Array.isArray(raw.staff)) {
        throw new Error("Bilibili returned invalid collaboration details.");
    }
    const staff = Array.isArray(raw.staff) ? raw.staff : [];
    if (object(raw.rights).is_cooperation === 1 && staff.length === 0) {
        throw new Error(
            "Bilibili did not return the creators for this collaboration.",
        );
    }
    for (const entry of staff) {
        const creator = creatorFromRaw(entry);
        creators.set(creator.identifier, creator);
    }

    if (!Array.isArray(raw.pages) || raw.pages.length === 0) {
        throw new Error("Bilibili did not return the video's parts.");
    }
    const parts = raw.pages
        .map(partFromRaw)
        .toSorted((a, b) => a.page - b.page);
    if (
        !positiveInteger(raw.videos) ||
        raw.videos !== parts.length ||
        new Set(parts.map((part) => part.identifier)).size !== parts.length ||
        parts.some((part, index) => part.page !== index + 1)
    ) {
        throw new Error(
            "Bilibili returned an incomplete or inconsistent part list.",
        );
    }
    return {
        identifier,
        title: raw.title,
        thumbnailUrl: thumbnail(raw.pic),
        publishedAt:
            positiveInteger(raw.pubdate) && raw.pubdate <= 8.64e12
                ? raw.pubdate * 1000
                : null,
        creators: [...creators.values()],
        parts,
    };
}

export async function fetchVideo(identifier: string): Promise<VideoMetadata> {
    if (!/^BV[0-9A-Za-z]+$/.test(identifier))
        throw new Error("Invalid Bilibili video ID.");
    const payload = await request(
        `https://api.bilibili.com/x/web-interface/view?bvid=${identifier}`,
    );
    return normalizeVideo(payload, identifier);
}
