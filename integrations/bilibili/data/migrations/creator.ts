import type { BilibiliCreator } from "../models/feed.ts";
import { object } from "./object.ts";

export function migrateCreator(value: unknown): BilibiliCreator {
    const source = object(value);
    if (source.identity) {
        if (source.identity.integration !== "bilibili" || !source.identity.id) throw new Error("Invalid creator identity.");
        return source as BilibiliCreator;
    }
    const { id, mid, type, ...rest } = source;
    if (typeof mid !== "string" || !mid || id !== JSON.stringify(["bilibili", mid])) throw new Error("Invalid legacy creator identity.");
    return { ...rest, identity: { integration: "bilibili", id: mid }, metadata: source.metadata };
}
