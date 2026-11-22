import assert from "node:assert/strict";
import { test } from "node:test";
import type { RecordMigration } from "../../../../../src/data/library/record-migration.ts";
import { createSnapshot } from "../../../../../src/data/snapshot/arithmetic/snapshot.ts";
import { replayChain } from "../../../../../src/data/snapshot/arithmetic/replay.ts";
import { migrateSnapshot } from "../../../../../src/data/snapshot/library/migrate.ts";
const chain = "11111111-1111-4111-8111-111111111111";
const today = 1000;

test("registered migrations transform replayed aggregates after original checksum verification", async () => {
    const record = { identity: { integration: "example", id: "one" }, metadata: {}, status: { state: "unwatched" as const } };
    const file = createSnapshot([{ collection: "itemRecords", id: "one", value: record }], chain, 1, today).file;
    const original = structuredClone(file);
    const migrations: RecordMigration[] = [
        { integration: "example", version: 1, item: (value) => ({ ...value, metadata: { migrated: true } }), feed: (value) => value, account: (value) => value },
    ];
    const result = migrateSnapshot(replayChain([file]), migrations);
    assert.deepEqual(result[0]!.value, { ...record, metadata: { migrated: true } });
    assert.deepEqual(file, original);
    assert.deepEqual(replayChain([file])[0]!.value, record);
    assert.throws(() => migrateSnapshot(replayChain([{ ...file, checksum: "invalid" }]), migrations), /checksum/);
});
