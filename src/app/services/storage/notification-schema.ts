import { itemRecordSchema } from "#src/data/models/item.ts";
import { feedRecordSchema } from "#src/data/models/feed.ts";
import { accountRecordSchema } from "#src/data/models/account.ts";
import { categorySchema } from "#src/data/models/feed-category.ts";
import * as z from "zod/mini";
import type { CommittedUpdate } from "#src/data/library/changes.ts";

function changes<T extends z.ZodMiniType>(record: T) {
    return z.looseObject({ upserts: z.array(record), deleted: z.array(z.string()) });
}

export const committedUpdateSchema = z.looseObject({
    revision: z.int().check(z.gte(1)),
    replacement: z.optional(z.literal(true)),
    items: changes(itemRecordSchema),
    feeds: changes(feedRecordSchema),
    accounts: changes(accountRecordSchema),
    categories: changes(categorySchema),
}) satisfies z.ZodMiniType<CommittedUpdate>;
