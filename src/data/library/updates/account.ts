import { type AccountIdentity, accountKey, type AppAccountRecord } from "#src/data/models/account.ts";

import type { LibraryWriter } from "./records.ts";

export async function approveAccount(library: LibraryWriter, identity: AccountIdentity, name: string | null): Promise<AppAccountRecord> {
    if (!identity.integration.trim() || !identity.id.trim()) throw new Error("Invalid account identity.");
    return library.update((records) =>
        records.account(accountKey(identity), (previous) => ({
            identity,
            metadata: { ...previous?.metadata, name },
            status: previous?.status ?? {},
        })),
    );
}
