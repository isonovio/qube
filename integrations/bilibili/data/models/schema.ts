import * as z from "zod/mini";

export const count = z.int().check(z.gte(0));
export const positive = z.int().check(z.gte(1));
export const time = z.nullable(z.number().check(z.gte(0)));
export const id = z.string().check(z.minLength(1));
export const strings = z.array(id);
