import * as z from "zod/mini";

const listError = "Bilibili returned an incomplete follow list. Saved follows were not changed.";
const creatorError = "Bilibili returned an invalid followed creator.";

const following = z.object(
    {
        mid: z.int({ error: creatorError }).check(z.gt(0, { error: creatorError })),
        uname: z.string({ error: creatorError }).check(z.refine((name) => !!name.trim(), creatorError)),
        face: z.catch(z.nullable(z.string()), null),
    },
    { error: creatorError },
);

export const followingsSchema = z.object(
    {
        list: z.array(following, { error: listError }),
        total: z.int({ error: listError }).check(z.gte(0, { error: listError })),
    },
    { error: listError },
);

export type FollowingsResponse = z.infer<typeof followingsSchema>;
