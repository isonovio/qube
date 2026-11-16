import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

function sortedJson(value: JsonValue): string {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(sortedJson).join(",") + "]";
    return (
        "{" +
        Object.keys(value)
            .sort()
            .map((key) => JSON.stringify(key) + ":" + sortedJson(value[key]!))
            .join(",") +
        "}"
    );
}

export function canonical(value: unknown): string {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new TypeError("Backup values must have a JSON representation.");
    return sortedJson(JSON.parse(serialized) as JsonValue);
}

export function checksum(value: unknown): string {
    return bytesToHex(sha256(new TextEncoder().encode(canonical(value))));
}
