import * as z from "zod/mini";
import { itemStates } from "../../../data/models/item.ts";
import type { CommittedUpdate } from "../../../data/library/changes.ts";

const identity = z.looseObject({ integration: z.string().check(z.minLength(1)), id: z.string().check(z.minLength(1)) });
const category = z.looseObject({ id: z.string().check(z.minLength(1)), name: z.string() });
function changes<T extends z.ZodMiniType>(record: T) {
    return z.looseObject({ upserts: z.array(record), deleted: z.array(z.string()) });
}

export const committedUpdateSchema = z.looseObject({
    revision: z.int().check(z.gte(1)),
    items: changes(z.looseObject({ identity, metadata: z.unknown(), status: z.looseObject({ state: z.enum(itemStates) }) })),
    feeds: changes(
        z.looseObject({
            identity,
            metadata: z.looseObject({ name: z.string(), url: z.string(), thumbnailUrl: z.nullable(z.string()) }),
            status: z.looseObject({
                followed: z.boolean(),
                metadataFetchedAt: z.nullable(z.number()),
                priority: z.nullable(z.number()),
                categoryId: z.nullable(z.string()),
            }),
        }),
    ),
    accounts: changes(z.looseObject({ identity, metadata: z.looseObject({ name: z.nullable(z.string()) }), status: z.looseObject({}) })),
    categories: changes(category),
}) satisfies z.ZodMiniType<CommittedUpdate>;
