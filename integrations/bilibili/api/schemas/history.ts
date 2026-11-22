import * as z from "zod/mini";

import { bvidSchema } from "./fields.ts";

const number = z.catch(z.nullable(z.number()), null);
const text = z.catch(z.nullable(z.string()), null);

export const historyCursorSchema = z.object({
    max: z.int().check(z.gt(0)),
    view_at: z.int().check(z.gt(0)),
    business: z.string().check(z.minLength(1)),
});

export const historyRowSchema = z.object({
    title: z.string(),
    history: z.object({
        bvid: bvidSchema,
        page: number,
        cid: number,
    }),
    author_mid: number,
    author_name: text,
    progress: number,
    duration: number,
    view_at: number,
    cover: text,
    covers: z.catch(z.array(z.unknown()), []),
});
