import * as z from "zod/mini";

import { count } from "./schema.ts";

export const historyCursorSchema = z.looseObject({ max: count, viewAt: count, business: z.string() });
export type HistoryCursor = z.infer<typeof historyCursorSchema>;
