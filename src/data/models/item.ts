import * as z from "zod/mini";

import { type Identity, identitySchema } from "./identity.ts";

export type ItemIdentity = Identity;

export function itemKey(identity: ItemIdentity): string {
    return JSON.stringify([identity.integration, identity.id]);
}

export const itemStates = ["unwatched", "watched", "watch_later", "ignored"] as const;
export type ItemState = ItemStatus["state"];

export const itemStatusSchema = z.looseObject({ state: z.enum(itemStates) });
export type ItemStatus = z.infer<typeof itemStatusSchema>;

export const itemRecordSchema = z.looseObject({ identity: identitySchema, metadata: z.unknown(), status: itemStatusSchema });

export type AppItemRecord<M = unknown, S extends ItemStatus = ItemStatus> = Pick<z.infer<typeof itemRecordSchema>, "identity"> & { metadata: M; status: S };
