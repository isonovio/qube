import * as z from "zod/mini";

import { type Identity, identitySchema } from "./identity.ts";

export type AccountIdentity = Identity;

export function accountKey(identity: AccountIdentity): string {
    return JSON.stringify([identity.integration, identity.id]);
}

export const accountMetadataSchema = z.looseObject({ name: z.nullable(z.string()) });
export type AccountMetadata = z.infer<typeof accountMetadataSchema>;

export const accountStatusSchema = z.looseObject({});
export type AccountStatus = z.infer<typeof accountStatusSchema>;

export const accountRecordSchema = z.looseObject({ identity: identitySchema, metadata: accountMetadataSchema, status: accountStatusSchema });
export type AppAccountRecord<M = AccountMetadata, S extends AccountStatus = AccountStatus> = Pick<z.infer<typeof accountRecordSchema>, "identity"> & { metadata: M; status: S };
