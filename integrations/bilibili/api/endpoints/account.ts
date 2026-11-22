import * as z from "zod/mini";

import { midSchema } from "#integrations/bilibili/api/schemas/fields.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { object, responseData } from "#integrations/bilibili/api/transport/response.ts";

import type { BilibiliSession } from "./session.ts";

const signedOut = "Sign in to Bilibili in this browser profile, then try again.";
const accountSchema = z.object({ isLogin: z.literal(true), mid: midSchema, uname: z.catch(z.nullable(z.string()), null) });

export function normalizeAccount(payload: unknown): BilibiliSession {
    const data = responseData(payload, (code) => (code === -101 ? signedOut : "Could not verify the signed-in Bilibili account. Try again later."));
    if (object(data).isLogin === false) throw new Error(signedOut);
    const account = accountSchema.safeParse(data);
    if (!account.success) throw new Error("Bilibili returned an invalid account identity. History was not accepted.");
    return { id: String(account.data.mid), name: account.data.uname };
}

export async function fetchAccount(): Promise<BilibiliSession> {
    return normalizeAccount(await request("https://api.bilibili.com/x/web-interface/nav"));
}
