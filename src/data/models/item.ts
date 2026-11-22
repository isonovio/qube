import * as z from "zod/mini";

import { type Identity, identityKey, identitySchema } from "./identity.ts";

export type ItemIdentity = Identity;

export const itemKeySchema = z.string().check(z.minLength(1)).brand<"ItemKey">();
export type ItemKey = z.infer<typeof itemKeySchema>;

export function itemKey(identity: ItemIdentity): ItemKey {
    return identityKey(identity) as ItemKey;
}

export const itemStates = ["unwatched", "watched", "watch_later", "ignored"] as const;
export type ItemState = ItemStatus["state"];

export const itemStatusSchema = z.looseObject({ state: z.enum(itemStates) });
export type ItemStatus = z.infer<typeof itemStatusSchema>;

export const itemRecordSchema = z.looseObject({ identity: identitySchema, metadata: z.unknown(), status: itemStatusSchema });

export type AppItemRecord<M = unknown, S extends ItemStatus = ItemStatus> = Pick<z.infer<typeof itemRecordSchema>, "identity"> & { metadata: M; status: S };
