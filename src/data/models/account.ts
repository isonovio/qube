import * as z from "zod/mini";

import { type Identity, identityKey, identitySchema } from "./identity.ts";

export type AccountIdentity = Identity;

export const accountKeySchema = z.string().check(z.minLength(1)).brand<"AccountKey">();
export type AccountKey = z.infer<typeof accountKeySchema>;

export function accountKey(identity: AccountIdentity): AccountKey {
    return identityKey(identity) as AccountKey;
}

export const accountMetadataSchema = z.looseObject({ name: z.nullable(z.string()) });
export type AccountMetadata = z.infer<typeof accountMetadataSchema>;

export const accountStatusSchema = z.looseObject({});
export type AccountStatus = z.infer<typeof accountStatusSchema>;

export const accountRecordSchema = z.looseObject({ identity: identitySchema, metadata: accountMetadataSchema, status: accountStatusSchema });
export type AppAccountRecord<M = AccountMetadata, S extends AccountStatus = AccountStatus> = Pick<z.infer<typeof accountRecordSchema>, "identity"> & { metadata: M; status: S };
