import { md5 } from "@noble/hashes/legacy.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { request } from "./request.ts";

const permutation = [
    46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
    33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
    61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
    36, 20, 34, 44, 52,
];

export function signWbi(
    parameters: Record<string, string>,
    keys: string,
    timestamp: number,
): string {
    if (!/^[a-f0-9]{64}$/i.test(keys))
        throw new Error("Invalid Bilibili signing keys.");
    const mixin = permutation
        .slice(0, 32)
        .map((index) => keys[index])
        .join("");
    const values = { ...parameters, wts: String(timestamp) };
    const query = Object.entries(values)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(
            ([key, value]) =>
                `${encodeURIComponent(key)}=${encodeURIComponent(value.replace(/[!'()*]/g, ""))}`,
        )
        .join("&");
    return `${query}&w_rid=${bytesToHex(md5(new TextEncoder().encode(query + mixin)))}`;
}

export async function fetchWbiKeys(): Promise<string> {
    const payload = (await request(
        "https://api.bilibili.com/x/web-interface/nav",
    )) as {
        data?: { wbi_img?: { img_url?: string; sub_url?: string } };
    } | null;
    const images = payload?.data?.wbi_img;
    const keys = [images?.img_url, images?.sub_url]
        .map((url) =>
            typeof url === "string"
                ? (/\/([a-f0-9]{32})\.[^/]+$/i.exec(url)?.[1] ?? "")
                : "",
        )
        .join("");
    if (keys.length !== 64)
        throw new Error("Bilibili did not return video-list signing keys.");
    return keys;
}
