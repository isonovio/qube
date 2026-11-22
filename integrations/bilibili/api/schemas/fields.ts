import * as z from "zod/mini";

export const maxUnixSeconds = 8.64e12;

export const bvidSchema = z.string().check(z.regex(/^BV[0-9A-Za-z]+$/));
export const midSchema = z.int().check(z.gt(0));
export const nonBlankSchema = z.string().check(z.refine((value) => !!value.trim()));

export function isBvid(value: string): boolean {
    return bvidSchema.safeParse(value).success;
}

// Accepts absolute and protocol-relative image addresses and always returns https.
export function imageUrl(value: unknown): string | null {
    return typeof value === "string" && /^(https?:)?\/\//.test(value) ? value.replace(/^http:/, "https:").replace(/^\/\//, "https://") : null;
}

// Unix seconds, given as a number or a decimal string, to epoch milliseconds.
export function secondsToTime(value: unknown): number | null {
    const seconds = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
    return typeof seconds === "number" && Number.isSafeInteger(seconds) && seconds > 0 && seconds <= maxUnixSeconds ? seconds * 1000 : null;
}
