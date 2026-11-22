import * as z from "zod/mini";
import type { CommittedUpdate } from "../../../data/library/changes.ts";
import { itemRecordSchema, feedRecordSchema, accountRecordSchema, categorySchema } from "../../../data/library/record-schema.ts";

function changes<T extends z.ZodMiniType>(record: T) {
    return z.looseObject({ upserts: z.array(record), deleted: z.array(z.string()) });
}

export const committedUpdateSchema = z.looseObject({
    revision: z.int().check(z.gte(1)),
    items: changes(itemRecordSchema),
    feeds: changes(feedRecordSchema),
    accounts: changes(accountRecordSchema),
    categories: changes(categorySchema),
}) satisfies z.ZodMiniType<CommittedUpdate>;
