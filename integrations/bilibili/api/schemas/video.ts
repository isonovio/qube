import * as z from "zod/mini";

import { maxUnixSeconds } from "./fields.ts";

const creatorError = "Bilibili returned incomplete creator details.";
const partError = "Bilibili returned invalid part details.";
const inventoryError = "Bilibili returned an incomplete or inconsistent part list.";
const titleError = "Bilibili returned an invalid video title.";

const creator = z.object(
    {
        mid: z.int({ error: creatorError }).check(z.gt(0, { error: creatorError })),
        name: z.string({ error: creatorError }).check(z.refine((name) => !!name.trim(), creatorError)),
        face: z.catch(z.nullable(z.string()), null),
    },
    { error: creatorError },
);

const part = z.object(
    {
        cid: z.int({ error: partError }).check(z.gt(0, { error: partError })),
        page: z.int({ error: partError }).check(z.gt(0, { error: partError })),
        part: z.string({ error: partError }),
        duration: z.catch(z.nullable(z.number().check(z.gte(0))), null),
    },
    { error: partError },
);

export const videoDetailsSchema = z.object({
    bvid: z.string({ error: "Bilibili returned details for a different video." }),
    title: z.string({ error: titleError }).check(z.refine((title) => !!title.trim(), titleError)),
    pic: z.catch(z.nullable(z.string()), null),
    pubdate: z.catch(z.nullable(z.int().check(z.gt(0), z.lte(maxUnixSeconds))), null),
    owner: creator,
    staff: z.optional(z.array(creator, { error: "Bilibili returned invalid collaboration details." })),
    rights: z.catch(z.object({ is_cooperation: z.optional(z.unknown()) }), {}),
    videos: z.int({ error: inventoryError }).check(z.gt(0, { error: inventoryError })),
    pages: z.array(part, { error: "Bilibili did not return the video's parts." }).check(z.minLength(1, { error: "Bilibili did not return the video's parts." })),
});

export type VideoDetails = z.infer<typeof videoDetailsSchema>;
