import { testLibrary } from "../../src/data/library/fixtures.ts";
export { testLibrary } from "../../src/data/library/fixtures.ts";
import "fake-indexeddb/auto";
import { after } from "node:test";
import { deleteDB } from "idb";
import type { Storage } from "../../../src/data/library/access.ts";
import type { Library } from "../../../src/data/library/library.ts";
import { openLibrary } from "../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../src/data/storage/indexeddb/storage.ts";
import { normalizeAccountStatus, type BilibiliAccountStatus } from "../../../integrations/bilibili/data/models/account.ts";
import { accountStatus } from "../../../integrations/bilibili/data/queries/account.ts";

export async function readAccountStatus(storage: Storage, identity: { integration: string; id: string }): Promise<BilibiliAccountStatus | null> {
    return accountStatus(await testLibrary(storage), identity);
}
export async function accountLibrary(fields: Partial<BilibiliAccountStatus> = {}, known = true) {
    const db = await openLibrary(`workflow-${crypto.randomUUID()}`);
    after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    const storage = createStorage(db);
    if (known)
        await storage.write((access) =>
            access.saveAccountRecord({ identity: { integration: "bilibili", id: "1" }, metadata: { name: "One" }, status: normalizeAccountStatus(fields) }),
        );
    const store = await testLibrary(storage);
    let writes = 0;
    storage.subscribe(() => {
        writes++;
    });
    return { store, current: () => accountStatus(store, { integration: "bilibili", id: "1" })!, writes: () => writes };
}

export async function seedAccount(library: Library, identity: { integration: string; id: string }, status: BilibiliAccountStatus, _updates: unknown[]): Promise<void> {
    await library.update(async (records) => {
        await records.account(identity, (record) => ({ ...record!, status }));
    });
}
