import * as z from "zod/mini";

export const identitySchema = z.looseObject({ integration: z.string().check(z.minLength(1)), id: z.string().check(z.minLength(1)) });
export type Identity = z.infer<typeof identitySchema>;

export function identityKey(identity: Identity): string {
    return JSON.stringify([identity.integration, identity.id]);
}
