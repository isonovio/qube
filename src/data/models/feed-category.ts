import * as z from "zod/mini";

export const categorySchema = z.looseObject({ id: z.string().check(z.minLength(1)), name: z.string() });
export type FeedCategory = z.infer<typeof categorySchema>;
